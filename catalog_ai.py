"""Convert an explicit user request into bounded catalog search terms."""

import http.client
import json
import logging
import math
import os
import re
import socket
from collections import deque
from collections.abc import Mapping, Sequence
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeout
from threading import BoundedSemaphore, Lock, Timer
from time import monotonic


class AIUnavailable(Exception):
    """The provider failed or did not return usable search terms."""


class AIRequestLimit(Exception):
    """The local demo reached its maximum number of requests per hour."""


def abort_socket(connection_socket: socket.socket) -> None:
    try:
        connection_socket.shutdown(socket.SHUT_RDWR)
    except OSError:
        pass


class CatalogAI:
    def __init__(self, api_key, model, input_rate, output_rate):
        self.api_key = api_key
        self.model = model
        self.input_rate = input_rate
        self.output_rate = output_rate
        self.requests = deque()
        self.lock = Lock()
        self.executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="catalog-ai")
        self.in_flight = BoundedSemaphore(1)

    @classmethod
    def from_environment(cls, model_variable):
        model = os.environ.get(model_variable, "").strip()
        if not model:
            return None
        api_key = os.environ.get("OPENAI_API_KEY", "").strip()
        if not api_key:
            logging.getLogger("catalog_app").warning("catalog_ai disabled: missing OPENAI_API_KEY")
            return None
        rates = []
        for variable in ("OPENAI_INPUT_USD_PER_MILLION", "OPENAI_OUTPUT_USD_PER_MILLION"):
            try:
                rate = float(os.environ[variable])
            except (KeyError, ValueError):
                logging.getLogger("catalog_app").warning("catalog_ai disabled: invalid %s", variable)
                return None
            if not math.isfinite(rate) or rate < 0:
                logging.getLogger("catalog_app").warning("catalog_ai disabled: invalid %s", variable)
                return None
            rates.append(rate)
        return cls(api_key, model, *rates)

    def read_response(self, payload: bytes, deadline: float) -> bytes:
        connection = http.client.HTTPSConnection("api.openai.com", timeout=8)
        timer = None
        try:
            connection.connect()
            remaining = deadline - monotonic()
            upstream_socket = connection.sock
            if remaining <= 0 or upstream_socket is None:
                raise TimeoutError("Provider deadline expired")
            timer = Timer(remaining, abort_socket, args=(upstream_socket,))
            timer.daemon = True
            timer.start()
            connection.request(
                "POST", "/v1/responses", body=payload,
                headers={"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"},
            )
            with connection.getresponse() as response:
                if response.status != 200:
                    raise ValueError(f"Unexpected provider HTTP status {response.status}")
                return response.read(65_537)
        finally:
            if timer:
                timer.cancel()
            connection.close()

    def request_response(self, payload: bytes, deadline: float) -> bytes:
        try:
            return self.read_response(payload, deadline)
        finally:
            self.in_flight.release()

    def search_terms(self, instructions: str, content: Sequence[Mapping[str, str]]) -> str:
        body = {
            "model": self.model,
            "instructions": instructions,
            "input": [{"role": "user", "content": content}],
            "max_output_tokens": 256,
            "store": False,
            "text": {
                "format": {
                    "type": "json_schema",
                    "name": "catalog_search",
                    "strict": True,
                    "schema": {
                        "type": "object",
                        "properties": {"query": {"type": "string"}},
                        "required": ["query"],
                        "additionalProperties": False,
                    },
                }
            },
        }
        payload = json.dumps(body).encode()
        logger = logging.getLogger("catalog_app")
        if not self.in_flight.acquire(blocking=False):
            raise AIRequestLimit
        start = monotonic()
        with self.lock:
            while self.requests and start - self.requests[0] >= 3600:
                self.requests.popleft()
            if len(self.requests) >= 12:
                self.in_flight.release()
                raise AIRequestLimit
            self.requests.append(start)
        try:
            pending = self.executor.submit(self.request_response, payload, start + 12)
        except RuntimeError:
            self.in_flight.release()
            raise AIUnavailable from None
        try:
            result_bytes = pending.result(timeout=12)
            if len(result_bytes) > 65_536:
                raise ValueError("Response exceeded size limit")
            result = json.loads(result_bytes)
            usage = result.get("usage") or {}
            input_tokens = self.token_count(usage.get("input_tokens"))
            output_tokens = self.token_count(usage.get("output_tokens"))
            cost = None
            if input_tokens is not None and output_tokens is not None:
                cost = (input_tokens * self.input_rate + output_tokens * self.output_rate) / 1_000_000
            logger.info(
                "catalog_ai model=%s milliseconds=%d input_tokens=%s output_tokens=%s estimated_cost_usd=%s",
                self.model, (monotonic() - start) * 1000, input_tokens, output_tokens, cost,
            )
            if result["status"] != "completed":
                raise ValueError("Response did not complete")
            output = [
                block["text"]
                for item in result["output"] if item["type"] == "message"
                for block in item["content"] if block["type"] == "output_text"
            ]
            if len(output) != 1:
                raise ValueError("Expected one text result")
            query = json.loads(output[0])["query"]
            if not re.fullmatch(r"[\w &'().-]{0,80}", query):
                raise ValueError("Invalid model search terms")
            return query.strip()
        except (FutureTimeout, OSError, http.client.HTTPException, ValueError, TypeError, KeyError, AttributeError, RecursionError) as exc:
            logger.warning("catalog_ai failed error_type=%s", type(exc).__name__)
            raise AIUnavailable from None

    @staticmethod
    def token_count(value: object) -> int | None:
        return value if type(value) is int and 0 <= value <= 10_000_000 else None

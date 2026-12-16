"""Fixtures: the FastAPI app and the legacy Flask app built over the same catalog."""
import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

REPO = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO))  # legacy modules live in the repository root


@pytest.fixture(scope="session")
def flask_client(tmp_path_factory):
    os.environ.update(
        AMOCART_DB=str(tmp_path_factory.mktemp("legacy") / "test.db"),
        AMOCART_ARCHIVE="", AMOCART_CATALOG=os.environ.get("PARITY_CATALOG", ""), AMOCART_OPENAI_MODEL="",
        AMOCART_FREE_ONLY="1",
    )
    from catalog_app import create_app

    client = create_app().test_client()
    client.get("/api/v1/library")  # establishes an anonymous workspace, as a browser would
    return client


@pytest.fixture(scope="session")
def api():
    os.environ["AMOCART_CATALOG"] = os.environ.get("PARITY_CATALOG", "")
    from amocart_api.main import create_app

    return TestClient(create_app())

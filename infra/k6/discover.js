// Targeted benchmark: k6 run -e BASE=http://127.0.0.1:8000 infra/k6/discover.js
import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  vus: 10, duration: "20s",
  thresholds: { http_req_failed: ["rate<0.01"], http_req_duration: ["p(95)<150"] },
};
const queries = ["", "headphones", "lamp under 2000", "usb cable", "beach bag"];

export default function () {
  const q = queries[Math.floor(Math.random() * queries.length)];
  const res = http.get(`${__ENV.BASE || "http://127.0.0.1:8000"}/api/v2/discover?q=${encodeURIComponent(q)}`);
  check(res, { "status 200": (r) => r.status === 200, "has items array": (r) => Array.isArray(r.json("items")) });
  sleep(0.1);
}

"""Exercise the offline workflow with network connections and DNS disabled."""

import os
from pathlib import Path
import socket
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "prototype"))


class OfflineDemoTest(unittest.TestCase):
    def test_complete_demo_without_connectivity(self):
        with (
            patch.dict(os.environ, {}, clear=True),
            patch.object(
                socket, "getaddrinfo", side_effect=AssertionError("DNS lookup")
            ),
            patch.object(
                socket.socket, "connect", side_effect=AssertionError("Network access")
            ),
        ):
            from app import app
            from store import client

            browser = app.test_client()
            self.assertEqual(browser.get("/api/mode").text, "offline")
            with self.assertRaisesRegex(RuntimeError, "disabled"):
                client()
            with browser.get("/") as response:
                self.assertIn("Workforce Graph", response.text)
                self.assertIn("Order to Cash", response.text)
            for path, label in (("/workforce.html", "Workforce Graph"), ("/orders.html", "Order to Cash")):
                with browser.get(path) as response:
                    self.assertIn(label, response.text)
            with browser.get("/static/orders/app.mjs") as response:
                self.assertEqual(response.status_code, 200)
                self.assertIn("javascript", response.mimetype)
            for asset in ("style.css", "ui.js", "vendor/viz.js"):
                with browser.get("/static/" + asset) as response:
                    self.assertEqual(response.status_code, 200)
            catalog = browser.get("/api/catalog?refresh=1").get_json()
            self.assertEqual(catalog["mode"], "offline")
            self.assertEqual(
                [
                    len(catalog[k])
                    for k in ("objects", "relationships", "employees", "metrics")
                ],
                [7, 7, 12, 4],
            )
            for employee in catalog["employees"]:
                graph = browser.get("/api/graph/" + employee["employee_id"]).get_json()
                self.assertIn(
                    "Employee:" + employee["employee_id"],
                    {n["id"] for n in graph["nodes"]},
                )
            replay = browser.get("/api/registration").get_json()
            self.assertEqual(replay["source"], "Saved Delta version capture")
            for key in ("objects", "relationships"):
                self.assertEqual(
                    [len(replay["evidence"][key][s]) for s in ("before", "after")],
                    [6, 7],
                )
            cleanup = browser.get("/api/analysis/cleanup").get_json()
            self.assertEqual(cleanup["rows"][0]["monthly_usd"], 60)
            self.assertNotIn("MEASURE(", cleanup["sql"])
            self.assertEqual(
                sum(
                    r["expense_usd"]
                    for r in browser.get("/api/analysis/expenses").get_json()["rows"]
                ),
                470,
            )
            for path in ("headcount", "fanout"):
                self.assertTrue(browser.get("/api/analysis/" + path).get_json()["rows"])
            mixed = browser.get(
                "/api/scenario?persona=Manager&question=mixed"
            ).get_json()
            self.assertEqual(mixed["outcome"], "partial")
            denial = browser.get(
                "/api/scenario?persona=Employee&question=pay"
            ).get_json()
            self.assertEqual(
                (denial["outcome"], denial["rows"], denial["sql"]), ("deny", [], None)
            )
            checks = browser.post("/api/evals").get_json()["results"]
            self.assertEqual(len(checks), 10)
            self.assertTrue(all(case["passed"] for case in checks))
            self.assertNotIn("databricks.sdk", sys.modules)


if __name__ == "__main__":
    unittest.main()

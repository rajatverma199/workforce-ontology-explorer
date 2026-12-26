import copy
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "prototype"))
from app import app
from contributions import EXAMPLE


class ContributionTest(unittest.TestCase):
    def setUp(self):
        self.browser = app.test_client()
        self.manifest = copy.deepcopy(EXAMPLE)

    def test_review_publish_reset_and_private_scope(self):
        b = self.browser
        path = "/api/contributions"
        review = b.post(path + "/validate", json=self.manifest)
        self.assertEqual(review.status_code, 200)
        self.assertEqual(len(review.json["checks"]), 3)
        self.assertIsNone(b.get("/api/catalog").json["contribution"])
        for _ in range(2):
            self.assertTrue(
                b.post(path + "/publish", json=self.manifest).json["published"]
            )
        catalog = b.get("/api/catalog?refresh=1").json
        self.assertEqual(len(catalog["objects"]), 8)
        self.assertEqual(len(catalog["relationships"]), 8)
        self.assertEqual(catalog["metrics"][-1]["title"], "Learning hours")
        graph = b.get("/api/graph/E001").json
        self.assertEqual(
            {
                e["target"]
                for e in graph["edges"]
                if e["predicate"] == "COMPLETED_TRAINING"
            },
            {"TrainingCompletion:TC01", "TrainingCompletion:TC02"},
        )
        rows = b.get(path + "/metric").json["rows"]
        self.assertEqual(
            {r["department"]: int(r["value"]) for r in rows},
            {"Engineering": 5, "People": 2, "Finance": 4},
        )
        other = app.test_client()
        self.assertEqual(len(other.get("/api/catalog").json["objects"]), 7)
        self.assertEqual(other.get(path + "/metric").status_code, 400)
        self.assertTrue(b.delete(path).json["cleared"])
        self.assertEqual(len(b.get("/api/catalog").json["objects"]), 7)

    def test_reject_invalid_definitions_before_publish(self):
        for override in [
            dict(primary_key="employee_id"),
            dict(object="Employee"),
            dict(source="payroll"),
            dict(join={**self.manifest["join"], "to": "completion_id"}),
            dict(metric={**self.manifest["metric"], "name": "Active headcount"}),
        ]:
            response = self.browser.post(
                "/api/contributions/publish", json={**self.manifest, **override}
            )
            self.assertEqual(response.status_code, 400)
        self.assertIsNone(self.browser.get("/api/catalog").json["contribution"])

    def test_metric_is_optional_and_aggregation_is_configurable(self):
        for measure in ("count", None):
            self.manifest["metric"] = (
                dict(name="Course completions", measure=measure, dimension="department")
                if measure
                else None
            )
            self.assertTrue(
                self.browser.post(
                    "/api/contributions/publish", json=self.manifest
                ).json["published"]
            )
            response = self.browser.get("/api/contributions/metric")
            if measure:
                self.assertEqual(sum(int(r["value"]) for r in response.json["rows"]), 4)
            else:
                self.assertEqual(response.status_code, 400)
            self.browser.delete("/api/contributions")

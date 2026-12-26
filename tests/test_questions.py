"""Verify free-text routing, answers, unsupported qualifiers and device gaps."""

import sqlite3
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "prototype"))
from questions import EXAMPLES, ask
from app import app


class QuestionTests(unittest.TestCase):
    def test_examples_and_scope(self):
        client = app.test_client()
        for intent, prompt in EXAMPLES.items():
            result = client.post("/api/ask", json={"question": prompt}).get_json()
            self.assertEqual(result["intent"], intent)
        self.assertIn("$60.00", ask(EXAMPLES["cleanup"])["answer"])
        self.assertIn("0 of 10", ask(EXAMPLES["devices"])["answer"])
        self.assertEqual(
            ask("How many active workers are in Finance?")["rows"][0][
                "active_headcount"
            ],
            2,
        )
        self.assertEqual(len(ask("What's our headcount by department?")["rows"]), 3)
        self.assertIn(
            "0 of 5",
            ask(EXAMPLES["devices"].rstrip("?") + " in Engineering?")["answer"],
        )
        self.assertEqual(ask("Show expenses for People")["rows"][0]["expense_usd"], 80)
        self.assertEqual(
            client.post("/api/ask", json={"question": "  "}).status_code, 400
        )

    def test_unknown_or_restricted_questions_do_not_query(self):
        query = Mock(side_effect=AssertionError("Unexpected query"))
        for text in (
            "Show salaries",
            "Which active employees have no devices assigned in Sales?",
            "How many active employees are in Engineering and what do they earn?",
            "Who was active last year?",
        ):
            self.assertFalse(ask(text, query)["supported"])
        query.assert_not_called()

    def test_device_gap_returns_only_active_unassigned_workers(self):
        with sqlite3.connect(":memory:") as db:
            with sqlite3.connect(
                f"file:{ROOT}/prototype/workforce.sqlite3?mode=ro", uri=True
            ) as src:
                src.backup(db)
            db.row_factory = sqlite3.Row
            db.execute(
                "UPDATE devices SET status='In stock', employee_id=NULL WHERE employee_id='E002'"
            )
            result = ask(
                EXAMPLES["devices"],
                lambda sql, params: [dict(r) for r in db.execute(sql, params)],
            )
            self.assertEqual([r["employee_id"] for r in result["rows"]], ["E002"])
            self.assertIn("1 of 10", result["answer"])


if __name__ == "__main__":
    unittest.main()

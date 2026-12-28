import os
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from main import app
from models import Advice

client = TestClient(app)
sql = "SELECT id FROM orders WHERE customer_id = 42 ORDER BY id"


class Validation(unittest.TestCase):
    def test_invalid(self):
        for query in [
            "DELETE FROM orders",
            "SELECT * FROM users",
            sql + "; SELECT * FROM orders",
            "SELECT pg_sleep(9) FROM orders",
            "SELECT 1 INTO my_table FROM orders",
            "SELECT * FROM orders FOR UPDATE",
        ]:
            self.assertEqual(
                client.post("/api/optimize", json={"sql": query}).status_code,
                422,
                query,
            )


@unittest.skipUnless(os.getenv("DATABASE_URL"), "Start the test database first")
class Integration(unittest.TestCase):
    def run_query(self, model=""):
        response = client.post(
            "/api/optimize", json={"sql": sql, "size": 10000, "model": model}
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def test_index(self):
        data = self.run_query()
        self.assertEqual(data["rows"], 5)
        self.assertEqual(len(data["trials"]), 3)
        self.assertTrue(all(t["matches"] for t in data["trials"]))

    @patch("main.models", return_value=["qwen-test"])
    @patch("workflow.ChatOllama")
    def test_retry(self, model, tags):
        model.return_value.with_structured_output.return_value.invoke.side_effect = [
            Advice(sql="SELECT id FROM orders WHERE id = 1", reason="Wrong result"),
            Advice(sql=sql, reason="Keep original"),
        ]
        data = self.run_query("qwen-test")
        self.assertIn("Ollama review 2", data["steps"])
        self.assertFalse(data["trials"][-1]["matches"])
        self.assertNotEqual(data["winner"], 3)

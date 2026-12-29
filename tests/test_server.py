"""本地冒烟测试：python3 -m unittest discover -s tests -v"""
import json
import os
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "app"))
os.environ["DATA_DIR"] = tempfile.mkdtemp(prefix="lingshu-ui-demo-test-")

import server  # noqa: E402


class DemoTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.port = cls.httpd.server_address[1]
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()

    def call(self, method, path, payload=None):
        req = urllib.request.Request(
            f"http://127.0.0.1:{self.port}{path}",
            method=method,
            data=json.dumps(payload).encode() if payload is not None else None,
            headers={"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=5) as res:
                return res.status, json.loads(res.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read())

    def test_health_and_state(self):
        status, body = self.call("GET", "/healthz")
        self.assertEqual(status, 200)
        self.assertTrue(body["ok"])
        status, body = self.call("GET", "/api/state")
        self.assertEqual(status, 200)
        self.assertIn("config", body)

    def test_mode_switch_keeps_data(self):
        self.call("POST", "/api/config", {"config": {"mode": "simple"}})
        status, body = self.call("POST", "/api/memories", {"title": "测试记忆", "body": "切换模式后还在"})
        self.assertEqual(status, 201)
        self.call("POST", "/api/config", {"config": {"mode": "geek"}})
        _, state = self.call("GET", "/api/state")
        self.assertEqual(state["config"]["mode"], "geek")
        self.assertTrue(any(m["title"] == "测试记忆" for m in state["memories"]))

    def test_danger_needs_confirm(self):
        status, body = self.call("POST", "/api/config", {"config": {"listen_port": 9999}})
        self.assertEqual(status, 409)
        self.assertIn("listen_port", body["danger_fields"])
        status, _ = self.call(
            "POST", "/api/config", {"config": {"listen_port": 9999}, "confirm_danger": True}
        )
        self.assertEqual(status, 200)

    def test_bad_config_rejected(self):
        status, body = self.call(
            "POST", "/api/config",
            {"config": {"library_path": "relative/path"}, "confirm_danger": True},
        )
        self.assertEqual(status, 400)
        self.assertTrue(body["details"])

    def test_pending_decide(self):
        _, state = self.call("GET", "/api/state")
        if state["pending"]:
            pid = state["pending"][0]["id"]
            status, body = self.call("POST", "/api/pending/decide", {"id": pid, "decision": "reject"})
            self.assertEqual(status, 200)
            self.assertFalse(any(p["id"] == pid for p in body["pending"]))

    def test_seed_data_is_fictional(self):
        """demo 要给别人看：种子与前端示例不得含真实人名/事项。"""
        app_dir = Path(__file__).resolve().parent.parent / "app"
        import os
        forbidden = [w for w in os.environ.get("DEMO_FORBIDDEN_WORDS", "").split(",") if w]
        for path in app_dir.rglob("*"):
            if path.is_file():
                text = path.read_text(encoding="utf-8", errors="ignore")
                for word in forbidden:
                    self.assertNotIn(word, text, f"{path} 含 {word}")

    def test_old_seed_migration_clears_demo_data(self):
        old = {
            "config": {**server.DEFAULT_CONFIG, "mode": "geek"},
            "memories": [{"id": "old", "title": "旧演示记忆"}],
            "pending": [{"id": "old-p", "title": "旧待确认"}],
            "audit": [{"at": "x", "action": "y", "detail": "z"}],
        }
        server.DATA_DIR.mkdir(parents=True, exist_ok=True)
        server.STATE_FILE.write_text(json.dumps(old, ensure_ascii=False), encoding="utf-8")
        state = server.load_state()
        self.assertEqual(state["seed_version"], server.SEED_VERSION)
        self.assertEqual(state["config"]["mode"], "geek")  # 配置保留
        self.assertFalse(any(m["id"] == "old" for m in state["memories"]))
        self.assertEqual(state["audit"], [])
        server.save_state(state)

    def test_static_traversal_blocked(self):
        status, _ = self.call("GET", "/../server.py")
        self.assertIn(status, (400, 404))


if __name__ == "__main__":
    unittest.main()

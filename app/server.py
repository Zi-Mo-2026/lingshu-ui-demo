#!/usr/bin/env python3
"""灵枢 UI demo 服务（纯标准库）。

边界先说清：这是界面演示，不是灵枢本体。它只保存演示数据和演示配置，
不读取、不写入任何真实灵枢资料库。接真实后端时，把 /api/* 换成灵枢
自己的接口即可，前端不用大改。

环境变量：
  HOST      监听地址，默认 0.0.0.0（容器内需要；对外暴露范围由 Docker 端口映射决定）
  PORT      监听端口，默认 8765
  DATA_DIR  演示数据目录，默认 /data（本地直接跑时可用 ./data）
"""

from __future__ import annotations

import json
import os
import re
import secrets
import tempfile
import threading
from copy import deepcopy
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

APP_DIR = Path(__file__).resolve().parent
STATIC_DIR = APP_DIR / "static"
DATA_DIR = Path(os.environ.get("DATA_DIR", "/data"))
STATE_FILE = DATA_DIR / "demo-state.json"
MAX_BODY = 64 * 1024
LOCK = threading.Lock()

# 危险参数：改错会让服务起不来或让资料库对不上。前端标 ⚠ 并二次确认，
# 服务端再校验一遍，前端绕过也写不进去（沿 livingmemory-mcp 双模式规则）。
DANGER_FIELDS = {"library_path", "listen_host", "listen_port", "access_scope"}

DEFAULT_CONFIG = {
    "mode": None,  # None = 首次打开，先选简易/极客
    "library_path": "/data/lingshu-library",
    "listen_host": "127.0.0.1",
    "listen_port": 8765,
    "access_scope": "local",
    "auto_record": True,
    "reminders": True,
    "recall_budget": 4000,
    "heat_half_life_days": 30,
    "evidence_level": "standard",
    "association_hops": 2,
}

# 种子数据全部为虚构示例（人物、事项均为编造），可直接给别人看。
# SEED_VERSION 升级时，旧数据卷里的演示记忆/待确认/审计会被清掉换成新种子，
# 只保留配置（含模式选择），避免旧演示内容残留。
SEED_VERSION = 2

SEED_MEMORIES = [
    {
        "id": "m1",
        "title": "周五和阿青对活动海报",
        "body": "阿青说海报初稿已经好了，下一步只看配色和字号，不用再改版式。",
        "when": "今天 09:43",
        "people": ["阿青"],
        "tags": ["活动", "设计"],
        "source": "对话原话（示例）",
        "trust": "已核对",
    },
    {
        "id": "m2",
        "title": "阳台番茄每周浇两次",
        "body": "天热时周三和周六上午浇，浇透；下雨那周跳过一次，免得烂根。",
        "when": "今天 08:15",
        "people": [],
        "tags": ["生活", "植物"],
        "source": "本人记录（示例）",
        "trust": "已核对",
    },
    {
        "id": "m3",
        "title": "读书会下周三选新书",
        "body": "小舟提议下本读短篇集，陈老师说先把候选名单发群里投票，周五截止。",
        "when": "昨天 21:30",
        "people": ["小舟", "陈老师"],
        "tags": ["读书会"],
        "source": "对话原话（示例）",
        "trust": "待复核",
    },
    {
        "id": "m4",
        "title": "旅行清单先列证件和充电器",
        "body": "出门前一晚核对：证件、充电器、雨伞、常用药。其他东西少带一件没关系。",
        "when": "上周日",
        "people": [],
        "tags": ["旅行", "清单"],
        "source": "本人记录（示例）",
        "trust": "已核对",
    },
]

SEED_PENDING = [
    {
        "id": "p1",
        "title": "把「番茄每周浇两次」记为长期习惯？",
        "body": "检测到这是重复出现的安排。记下后，聊到阳台植物会默认带上这条。",
        "evidence": "原话：「周三和周六上午浇，浇透」（示例）",
        "risk": "低",
    },
    {
        "id": "p2",
        "title": "读书会场地已经订好了？",
        "body": "只看到讨论，没有预订回执。确认后才会记成已订好，不确认就一直标待核。",
        "evidence": "只有讨论记录，没有预订证据（示例）",
        "risk": "中",
    },
]


def default_state() -> dict:
    return {
        "seed_version": SEED_VERSION,
        "config": deepcopy(DEFAULT_CONFIG),
        "memories": deepcopy(SEED_MEMORIES),
        "pending": deepcopy(SEED_PENDING),
        "audit": [],
    }


def load_state() -> dict:
    if not STATE_FILE.exists():
        return default_state()
    try:
        data = json.loads(STATE_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return default_state()
    state = default_state()
    if isinstance(data, dict):
        for key in state:
            if key in data:
                state[key] = data[key]
        # 旧种子升级：清掉旧演示记忆/待确认/审计，换虚构示例种子，保留配置
        if data.get("seed_version") != SEED_VERSION:
            state["seed_version"] = SEED_VERSION
            state["memories"] = deepcopy(SEED_MEMORIES)
            state["pending"] = deepcopy(SEED_PENDING)
            state["audit"] = []
    if isinstance(state["config"], dict):
        merged = deepcopy(DEFAULT_CONFIG)
        merged.update(state["config"])
        state["config"] = merged
    return state


def save_state(state: dict) -> None:
    """原子写 + 备份：先写临时文件再 rename，旧文件留 .bak。"""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if STATE_FILE.exists():
        backup = STATE_FILE.with_suffix(".json.bak")
        backup.write_bytes(STATE_FILE.read_bytes())
    fd, tmp = tempfile.mkstemp(dir=DATA_DIR, prefix=".demo-state-", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(state, fh, ensure_ascii=False, indent=2)
            fh.write("\n")
        os.replace(tmp, STATE_FILE)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def validate_config(new: dict, old: dict) -> list[str]:
    """返回中文错误列表；空列表 = 通过。"""
    errors: list[str] = []
    if new.get("mode") not in (None, "simple", "geek"):
        errors.append("模式只能是简易或极客。")
    path = new.get("library_path")
    if not isinstance(path, str) or not path.startswith("/") or ".." in path.split("/"):
        errors.append("资料库路径必须是容器内的绝对路径，且不能含 ..。改错会读到空库，看起来像记忆全丢了。")
    if new.get("listen_host") not in ("127.0.0.1", "0.0.0.0"):
        errors.append("监听地址只能选 127.0.0.1（只本机）或 0.0.0.0（局域网可达）。")
    port = new.get("listen_port")
    if not isinstance(port, int) or isinstance(port, bool) or not (1024 <= port <= 65535):
        errors.append("端口要在 1024–65535 之间。改完要同步改 Docker 端口映射，不然打不开页面。")
    if new.get("access_scope") not in ("local", "lan", "readonly"):
        errors.append("授权范围只能是仅本机、局域网、只读分享。")
    budget = new.get("recall_budget")
    if not isinstance(budget, int) or isinstance(budget, bool) or not (500 <= budget <= 32000):
        errors.append("召回预算要在 500–32000 字之间。太小会漏召回，太大每轮都烧上下文。")
    half = new.get("heat_half_life_days")
    if not isinstance(half, (int, float)) or isinstance(half, bool) or not (1 <= half <= 365):
        errors.append("热度半衰期要在 1–365 天之间。")
    if new.get("evidence_level") not in ("loose", "standard", "strict"):
        errors.append("证据核验级别只能是宽松、标准、严格。")
    hops = new.get("association_hops")
    if hops not in (0, 1, 2, 3):
        errors.append("主动联想跳数只能是 0–3。")
    for key in ("auto_record", "reminders"):
        if not isinstance(new.get(key), bool):
            errors.append(f"{key} 必须是开关值。")
    return errors


def danger_changes(new: dict, old: dict) -> list[str]:
    return sorted(k for k in DANGER_FIELDS if new.get(k) != old.get(k))


class Handler(BaseHTTPRequestHandler):
    server_version = "LingshuUIDemo/0.2.1"

    def log_message(self, fmt, *args):  # 保持日志干净，只留一行启动信息
        pass

    # ---------- helpers ----------
    def send_json(self, obj, status=HTTPStatus.OK):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > MAX_BODY:
            raise ValueError("请求体大小不合法")
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def audit(self, state, action, detail):
        state["audit"] = (state.get("audit") or [])[-99:] + [
            {
                "at": datetime.now(timezone.utc).astimezone().strftime("%m-%d %H:%M"),
                "action": action,
                "detail": detail,
            }
        ]

    # ---------- routes ----------
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/healthz":
            return self.send_json({"ok": True, "service": "lingshu-ui-demo", "version": "0.2.1"})
        if path == "/api/state":
            with LOCK:
                return self.send_json(load_state())
        if path.startswith("/api/"):
            return self.send_json({"error": "没有这个接口"}, HTTPStatus.NOT_FOUND)
        return self.serve_static(path)

    def do_POST(self):
        path = urlparse(self.path).path
        try:
            payload = self.read_json()
        except (ValueError, json.JSONDecodeError):
            return self.send_json({"error": "请求不是合法 JSON，或太大了"}, HTTPStatus.BAD_REQUEST)
        if not isinstance(payload, dict):
            return self.send_json({"error": "请求体必须是对象"}, HTTPStatus.BAD_REQUEST)

        with LOCK:
            state = load_state()
            if path == "/api/config":
                return self.post_config(state, payload)
            if path == "/api/memories":
                return self.post_memory(state, payload)
            if path == "/api/pending/decide":
                return self.post_pending(state, payload)
            if path == "/api/reset":
                if payload.get("confirm") != "RESET":
                    return self.send_json({"error": "清空演示数据要输入 RESET 确认"}, HTTPStatus.BAD_REQUEST)
                state = default_state()
                self.audit(state, "reset", "演示数据已重置")
                save_state(state)
                return self.send_json(state)
            return self.send_json({"error": "没有这个接口"}, HTTPStatus.NOT_FOUND)

    def post_config(self, state, payload):
        incoming = payload.get("config")
        if not isinstance(incoming, dict):
            return self.send_json({"error": "缺少 config"}, HTTPStatus.BAD_REQUEST)
        old = state["config"]
        new = deepcopy(old)
        for key in DEFAULT_CONFIG:
            if key in incoming:
                new[key] = incoming[key]
        errors = validate_config(new, old)
        if errors:
            return self.send_json({"error": "配置没保存", "details": errors}, HTTPStatus.BAD_REQUEST)
        changed_danger = danger_changes(new, old)
        if changed_danger and payload.get("confirm_danger") is not True:
            return self.send_json(
                {
                    "error": "危险参数变更需要二次确认",
                    "details": [f"将修改：{', '.join(changed_danger)}。确认你知道后果再保存。"],
                    "danger_fields": changed_danger,
                },
                HTTPStatus.CONFLICT,
            )
        state["config"] = new
        self.audit(state, "config", f"模式={new.get('mode')}，危险项变更={changed_danger or '无'}")
        save_state(state)
        return self.send_json({"ok": True, "config": new, "danger_changed": changed_danger})

    def post_memory(self, state, payload):
        title = str(payload.get("title") or "").strip()
        body = str(payload.get("body") or "").strip()
        if not title or not body:
            return self.send_json({"error": "标题和内容都要写"}, HTTPStatus.BAD_REQUEST)
        if len(title) > 80 or len(body) > 2000:
            return self.send_json({"error": "太长了：标题 ≤80 字，内容 ≤2000 字"}, HTTPStatus.BAD_REQUEST)
        people = payload.get("people") or []
        tags = payload.get("tags") or []
        if not isinstance(people, list) or not isinstance(tags, list):
            return self.send_json({"error": "人物和标签要是列表"}, HTTPStatus.BAD_REQUEST)
        memory = {
            "id": "m" + secrets.token_hex(4),
            "title": title,
            "body": body,
            "when": "刚刚",
            "people": [str(p)[:20] for p in people[:8]],
            "tags": [str(t)[:20] for t in tags[:8]],
            "source": "本人记录",
            "trust": "已核对",
        }
        state["memories"] = [memory] + list(state.get("memories") or [])
        self.audit(state, "memory.add", title)
        save_state(state)
        return self.send_json({"ok": True, "memory": memory}, HTTPStatus.CREATED)

    def post_pending(self, state, payload):
        pid = payload.get("id")
        decision = payload.get("decision")
        if decision not in ("approve", "reject"):
            return self.send_json({"error": "decision 只能是 approve 或 reject"}, HTTPStatus.BAD_REQUEST)
        pending = list(state.get("pending") or [])
        item = next((p for p in pending if p.get("id") == pid), None)
        if item is None:
            return self.send_json({"error": "这条待确认已经处理过了"}, HTTPStatus.NOT_FOUND)
        state["pending"] = [p for p in pending if p.get("id") != pid]
        if decision == "approve":
            state["memories"] = [
                {
                    "id": "m" + secrets.token_hex(4),
                    "title": re.sub(r"[？?]$", "", item["title"]),
                    "body": item["body"],
                    "when": "刚刚确认",
                    "people": [],
                    "tags": ["已确认"],
                    "source": item.get("evidence", "待确认队列"),
                    "trust": "已核对",
                }
            ] + list(state.get("memories") or [])
        self.audit(state, f"pending.{decision}", item["title"])
        save_state(state)
        return self.send_json({"ok": True, "pending": state["pending"], "memories": state["memories"]})

    def serve_static(self, path):
        if path in ("/", ""):
            path = "/index.html"
        # 只允许 static 目录内的文件，挡路径穿越
        candidate = (STATIC_DIR / path.lstrip("/")).resolve()
        if STATIC_DIR.resolve() not in candidate.parents and candidate != STATIC_DIR.resolve():
            return self.send_json({"error": "not found"}, HTTPStatus.NOT_FOUND)
        if not candidate.is_file():
            return self.send_json({"error": "not found"}, HTTPStatus.NOT_FOUND)
        types = {
            ".html": "text/html; charset=utf-8",
            ".css": "text/css; charset=utf-8",
            ".js": "text/javascript; charset=utf-8",
            ".svg": "image/svg+xml",
            ".json": "application/json; charset=utf-8",
        }
        body = candidate.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", types.get(candidate.suffix, "application/octet-stream"))
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'",
        )
        self.end_headers()
        self.wfile.write(body)


def main():
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", "8765"))
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer((host, port), Handler)
    print(f"灵枢 UI demo 已启动：http://{host}:{port}（数据目录 {DATA_DIR}）", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""无 Docker 时组装 arm64 Docker 镜像（docker load 格式）。

原理：从 Docker Hub 拉官方 python:3.12-alpine 的 linux/arm64 层，
原样保留，再叠一层本 demo 的 /app，最后写出经典 docker save 结构的
.tar.gz。在树莓派上 `docker load -i` 即可。结构与校验和在写出后自检。

有 Docker 的机器更推荐直接 `docker buildx build --platform linux/arm64 .`，
Dockerfile 与本脚本产出的镜像内容一致（基础镜像、用户、端口、命令相同）。
"""

from __future__ import annotations

import gzip
import hashlib
import io
import json
import tarfile
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT.parent / "lingshu-ui-demo-0.2.0-arm64.tar.gz"
BASE_REPO = "library/python"
BASE_TAG = "3.12-alpine"
IMAGE_TAGS = ["lingshu-ui-demo:0.2.0-arm64", "lingshu-ui-demo:latest"]
REGISTRY = "https://registry-1.docker.io/v2"


def fetch(url: str, token: str | None = None, accept: str | None = None) -> bytes:
    req = urllib.request.Request(url)
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    if accept:
        req.add_header("Accept", accept)
    with urllib.request.urlopen(req, timeout=120) as res:
        return res.read()


def get_token() -> str:
    url = f"https://auth.docker.io/token?service=registry.docker.io&scope=repository:{BASE_REPO}:pull"
    return json.loads(fetch(url))["token"]


def app_layer_tar() -> bytes:
    """把 app/ 打成镜像层：/app/* + 空的 /data，属主 10001。"""
    buf = io.BytesIO()
    mtime = int(time.time())
    with tarfile.open(fileobj=buf, mode="w", format=tarfile.PAX_FORMAT) as tar:
        def add_dir(name: str):
            info = tarfile.TarInfo(name)
            info.type = tarfile.DIRTYPE
            info.mode = 0o755
            info.mtime = mtime
            info.uid = info.gid = 10001
            info.uname = info.gname = "demo"
            tar.addfile(info)

        add_dir("app")
        add_dir("app/static")
        add_dir("data")
        for path in sorted((ROOT / "app").rglob("*")):
            if not path.is_file() or "__pycache__" in path.parts:
                continue
            arc = "app/" + path.relative_to(ROOT / "app").as_posix()
            data = path.read_bytes()
            info = tarfile.TarInfo(arc)
            info.size = len(data)
            info.mode = 0o755 if path.name == "server.py" else 0o644
            info.mtime = mtime
            info.uid = info.gid = 10001
            info.uname = info.gname = "demo"
            tar.addfile(info, io.BytesIO(data))
    return buf.getvalue()


def main() -> None:
    token = get_token()
    accept = ", ".join([
        "application/vnd.oci.image.index.v1+json",
        "application/vnd.docker.distribution.manifest.list.v2+json",
        "application/vnd.oci.image.manifest.v1+json",
        "application/vnd.docker.distribution.manifest.v2+json",
    ])
    index = json.loads(fetch(f"{REGISTRY}/{BASE_REPO}/manifests/{BASE_TAG}", token, accept))
    arm = next(
        m for m in index["manifests"]
        if m["platform"]["os"] == "linux" and m["platform"]["architecture"] == "arm64"
    )
    base_digest = arm["digest"]
    manifest = json.loads(fetch(f"{REGISTRY}/{BASE_REPO}/manifests/{base_digest}", token, accept))
    config = json.loads(fetch(f"{REGISTRY}/{BASE_REPO}/blobs/{manifest['config']['digest']}", token))
    assert config["architecture"] == "arm64", config["architecture"]

    layers: list[tuple[str, bytes]] = []  # (diff_id, uncompressed tar)
    for layer in manifest["layers"]:
        blob = fetch(f"{REGISTRY}/{BASE_REPO}/blobs/{layer['digest']}", token)
        raw = gzip.decompress(blob) if blob[:2] == b"\x1f\x8b" else blob
        diff_id = "sha256:" + hashlib.sha256(raw).hexdigest()
        layers.append((diff_id, raw))
    expected = config["rootfs"]["diff_ids"]
    assert [d for d, _ in layers] == expected, "基础层 diff_id 与配置对不上，停"

    app_raw = app_layer_tar()
    app_diff = "sha256:" + hashlib.sha256(app_raw).hexdigest()
    layers.append((app_diff, app_raw))

    cfg = config.setdefault("config", {})
    env = [e for e in cfg.get("Env", []) if not e.split("=")[0] in
           {"HOST", "PORT", "DATA_DIR", "PYTHONDONTWRITEBYTECODE", "PYTHONUNBUFFERED"}]
    cfg["Env"] = env + [
        "PYTHONDONTWRITEBYTECODE=1", "PYTHONUNBUFFERED=1",
        "HOST=0.0.0.0", "PORT=8765", "DATA_DIR=/data",
    ]
    cfg["Cmd"] = ["python", "/app/server.py"]
    cfg["WorkingDir"] = "/app"
    cfg["User"] = "10001:10001"
    cfg["ExposedPorts"] = {"8765/tcp": {}}
    cfg["Volumes"] = {"/data": {}}
    cfg["Labels"] = {
        "org.opencontainers.image.title": "lingshu-ui-demo",
        "org.opencontainers.image.version": "0.2.0",
        "org.opencontainers.image.description": "灵枢 UI demo（简易/极客双模式，合成数据）",
        "lingshu-ui-demo.base": f"python:{BASE_TAG}@{base_digest}",
    }
    cfg["Healthcheck"] = {
        "Test": ["CMD", "python", "-c",
                 "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8765/healthz', timeout=2)"],
        "Interval": 30_000_000_000, "Timeout": 3_000_000_000,
        "StartPeriod": 5_000_000_000, "Retries": 3,
    }
    config["rootfs"] = {"type": "layers", "diff_ids": [d for d, _ in layers]}
    config.setdefault("history", []).append({
        "created": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "created_by": "lingshu-ui-demo: COPY app/ /app/ (arm64 image assembled without docker daemon)",
        "comment": "UI demo layer",
    })
    config["created"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    config_bytes = json.dumps(config, ensure_ascii=False).encode()
    config_name = hashlib.sha256(config_bytes).hexdigest() + ".json"

    layer_paths = []
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w", format=tarfile.PAX_FORMAT) as tar:
        def add_bytes(name: str, data: bytes):
            info = tarfile.TarInfo(name)
            info.size = len(data)
            info.mode = 0o644
            info.mtime = int(time.time())
            tar.addfile(info, io.BytesIO(data))

        for diff_id, raw in layers:
            layer_id = diff_id.split(":", 1)[1]
            add_bytes(f"{layer_id}/layer.tar", raw)
            add_bytes(f"{layer_id}/VERSION", b"1.0")
            add_bytes(f"{layer_id}/json", json.dumps({"id": layer_id}).encode())
            layer_paths.append(f"{layer_id}/layer.tar")
        add_bytes(config_name, config_bytes)
        add_bytes("manifest.json", json.dumps([{
            "Config": config_name,
            "RepoTags": IMAGE_TAGS,
            "Layers": layer_paths,
        }]).encode())
        add_bytes("repositories", json.dumps({
            "lingshu-ui-demo": {"0.2.0-arm64": layers[-1][0].split(":")[1],
                                "latest": layers[-1][0].split(":")[1]}
        }).encode())

    OUT.write_bytes(gzip.compress(buf.getvalue(), compresslevel=6))
    info = {
        "image_tags": IMAGE_TAGS,
        "architecture": "arm64",
        "base": f"python:{BASE_TAG}",
        "base_manifest_digest": base_digest,
        "layers": len(layers),
        "file": OUT.name,
        "sha256": hashlib.sha256(OUT.read_bytes()).hexdigest(),
        "size_bytes": OUT.stat().st_size,
    }
    (ROOT.parent / "image-info.json").write_text(
        json.dumps(info, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(info, ensure_ascii=False, indent=2))
    verify()


def verify() -> None:
    """回读镜像包：manifest、配置、每层校验和都要对得上。"""
    raw = gzip.decompress(OUT.read_bytes())
    with tarfile.open(fileobj=io.BytesIO(raw)) as tar:
        names = tar.getnames()
        manifest = json.loads(tar.extractfile("manifest.json").read())[0]
        config = json.loads(tar.extractfile(manifest["Config"]).read())
        assert config["architecture"] == "arm64"
        assert config["config"]["Cmd"] == ["python", "/app/server.py"]
        assert manifest["RepoTags"] == IMAGE_TAGS
        for path, diff_id in zip(manifest["Layers"], config["rootfs"]["diff_ids"]):
            data = tar.extractfile(path).read()
            assert "sha256:" + hashlib.sha256(data).hexdigest() == diff_id, path
        app_tar = tar.extractfile(manifest["Layers"][-1]).read()
    with tarfile.open(fileobj=io.BytesIO(app_tar)) as tar:
        app_names = tar.getnames()
    for needed in ("app/server.py", "app/static/index.html", "app/static/app.js",
                   "app/static/styles.css", "data"):
        assert needed in app_names, needed
    print(f"verify OK: {len(names)} entries, app layer {app_names}")


if __name__ == "__main__":
    main()

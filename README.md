# 灵枢 UI demo v0.2（简易 / 极客双模式）

独立演示，未提交任何仓库，不接真实灵枢资料库。种子数据全部为虚构示例
（人物、事项均为编造），可直接给别人看。v0.2 用 ui-ux-pro-max 重构，
设计取舍见 DESIGN.md：深色模式、移动端底栏 ≤5 项、hash 路由、
表单错误摘要、触控目标 ≥44px、对比度 ≥4.5:1。

规则沿 livingmemory-mcp 双模式：首次先选模式；简易只露必须项、危险参数不出现；
极客全量页面与参数分组展示；危险参数标 ⚠、说清后果、二次确认，服务端再校验、
坏配置拦截、原子写带备份；模式随时切换不丢数据。

## 本地直接跑（不用 Docker）

```bash
DATA_DIR=./data python3 app/server.py
# 打开 http://127.0.0.1:8765
```

纯 Python 标准库 + 原生 HTML/CSS/JS，无第三方依赖、无构建步骤。
前端没用 React 组件库的理由：这是独立 demo 不是 React 项目，需求小，
原生实现更轻、树莓派上零构建；正式版若进 React 工程，再按组件清单选型
（toast 用 Sonner、⌘K 用 cmdk、浮层用 Radix 原语）。

## 测试

```bash
python3 -m unittest discover -s tests -v
node --check app/static/app.js
```

## Docker

部署见包根目录《部署说明.md》。简版：

```bash
docker load -i ../lingshu-ui-demo-0.2.2-arm64.tar.gz
docker compose up -d
curl http://127.0.0.1:8765/healthz
```

## 接口（接真实灵枢时替换这一层）

| 接口 | 用途 |
|---|---|
| `GET /healthz` | 健康检查 |
| `GET /api/state` | 配置 + 记忆 + 待确认 + 审计 |
| `POST /api/config` | 保存配置；危险项变更需 `confirm_danger: true`，否则 409 |
| `POST /api/memories` | 记一条 |
| `POST /api/pending/decide` | 待确认批准/拒绝 |
| `POST /api/reset` | 清空演示数据，需 `{"confirm": "RESET"}` |

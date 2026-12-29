# 灵枢 UI demo：纯标准库 Python，无第三方依赖，树莓派 arm64 / amd64 都能建。
FROM python:3.12-alpine

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOST=0.0.0.0 \
    PORT=8765 \
    DATA_DIR=/data

WORKDIR /app
COPY app/ /app/

RUN mkdir -p /data && adduser -D -u 10001 demo && chown -R demo:demo /app /data
USER demo

EXPOSE 8765
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8765/healthz', timeout=2)" || exit 1

CMD ["python", "/app/server.py"]

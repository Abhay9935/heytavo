# Test-only compiler image. The production gateway image contains no compiler.
FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends gcc g++ libc6-dev python3 && rm -rf /var/lib/apt/lists/*
COPY --chmod=0444 compiler_smoke.py /usr/local/lib/compiler_smoke.py
USER 65534:65534
ENTRYPOINT ["python3", "/usr/local/lib/compiler_smoke.py"]

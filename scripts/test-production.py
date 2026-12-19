"""Smoke-test production Compose and the TLS proxy with disposable data only."""
import base64
import http.client
import json
import os
from pathlib import Path
import secrets
import socket
import ssl
import subprocess
import tempfile
import time


ROOT = Path(__file__).resolve().parents[1]
HOST = "api.example.test"
WEB_HOST = "release-test.vercel.app"
PROJECT = "elakar-check-" + secrets.token_hex(6)


def docker(*args, capture=False):
    result = subprocess.run(["docker", *args], cwd=ROOT, text=True, check=True,
                            stdout=subprocess.PIPE if capture else None)
    if capture:
        return result.stdout.strip()


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def check_release(compose, folder, port, token):
    compose("up", "-d", "--build", "--wait", "--wait-timeout", "300")
    compose("exec", "-T", "api", "sh", "-ec",
            "test -w /data/books && test -w /app/wwwroot/uploads && test -w /app/wwwroot/course-assets")
    compose("exec", "-T", "api", "dotnet", "ElakarTechnician.Api.dll",
            "--create-admin", "fixture", "--credentials-file", "/data/admin/test.json")
    password = json.loads(compose("exec", "-T", "api", "cat", "/data/admin/test.json", capture=True))["password"]
    # Recreate against the same volumes to exercise migrations, grants and persisted accounts.
    compose("down")
    compose("up", "-d", "--wait", "--wait-timeout", "300")
    direct = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    direct.request("GET", "/api/config", headers={"Host": HOST})
    assert direct.getresponse().status == 400, "API accepted a missing HTTPS header"
    direct.close()

    # Stand in for the host nginx. Only the upstream address changes in this network.
    cert = folder / "test.crt"
    subprocess.run([os.environ.get("OPENSSL", "openssl"), "req", "-x509", "-newkey", "rsa:2048",
                    "-nodes", "-days", "1", "-subj", "/CN=127.0.0.1", "-addext", "subjectAltName=IP:127.0.0.1",
                    "-keyout", str(folder / "test.key"), "-out", str(cert)], check=True, stderr=subprocess.PIPE)
    snippet = (ROOT / "docker/host-nginx.conf").read_text().replace("127.0.0.1:18082", "api:5080")
    (folder / "edge.conf").write_text(
        "server { listen 443 ssl; ssl_certificate /test/test.crt; ssl_certificate_key /test/test.key;\n"
        + snippet + "\n}\n")
    image = "nginx:stable-alpine"
    edge = docker("run", "--rm", "-d", "--network", PROJECT + "_backend", "-p", "127.0.0.1::443",
                  "-v", f"{folder}:/test:ro", "--entrypoint", "sh", image, "-ec",
                  "cp /test/edge.conf /etc/nginx/conf.d/default.conf; nginx -t; exec nginx -g 'daemon off;'",
                  capture=True)
    try:
        tls_port = int(docker("port", edge, "443/tcp", capture=True).split(":")[-1])
        context = ssl.create_default_context(cafile=str(cert))
        for _ in range(30):
            try:
                client = http.client.HTTPSConnection("127.0.0.1", tls_port, context=context, timeout=5)
                client.connect()
                break
            except OSError:
                time.sleep(0.5)
        else:
            raise RuntimeError("TLS proxy did not start")

        headers = {"Host": HOST, "X-Forwarded-Proto": "http", "X-Elakar-Client": "web",
                   "Content-Type": "application/json", "Origin": "https://" + WEB_HOST}

        def request(path, status=200, body=None):
            client.request("POST" if body else "GET", path, body, headers)
            response = client.getresponse()
            data = response.read()
            assert response.status == status, (path, response.status, status)
            return data, response.headers

        request("/", 404)
        request("/admin", 404)
        request("/api/config", 403)
        headers["X-Elakar-Edge-Token"] = token
        request("/api/config", 403)
        headers["X-Elakar-Client-IP"] = "198.51.100.2"
        for path in ("/map.html", "/map.js", "/vendor/leaflet/leaflet.js"):
            request(path)
        assert json.loads(request("/api/health")[0])["demo"] is False
        config = json.loads(request("/api/config")[0])
        assert config["verificationMode"] == "sms" and config["badgePaymentMode"] == "manual"
        login = json.dumps({"username": "fixture", "password": password})
        session = request("/api/admin/login", body=login)[1]
        cookie = session["Set-Cookie"].lower()
        assert "secure" in cookie and "httponly" in cookie and "domain=" not in cookie
        assert "no-store" in session["Cache-Control"]
        headers["Origin"] = "https://other.example.test"
        request("/api/admin/login", 403, login)
        client.close()
        print("PASS backend restart, TLS, authenticated Vercel proxy, OTP mode, private cookies and origin enforcement")
    finally:
        docker("stop", edge)


def main():
    with tempfile.TemporaryDirectory(prefix=PROJECT) as temp:
        folder = Path(temp)
        port = free_port()
        env = folder / "test.env"
        values = {key: secrets.token_hex(32) for key in (
            "ELAKAR_DB_PASSWORD", "ELAKAR_MIGRATE_PASSWORD", "ELAKAR_API_PASSWORD",
            "ELAKAR_AI_PASSWORD", "ELAKAR_AI_TOKEN", "ELAKAR_EDGE_TOKEN", "SMS_API_KEY", "GEMINI_API_KEY")}
        values.update(ELAKAR_API_HOST=HOST, ELAKAR_WEB_HOST=WEB_HOST, ELAKAR_API_PORT=port,
                      SMS_VERIFICATION_KEY=base64.b64encode(secrets.token_bytes(32)).decode())
        env.write_text("".join(f"{key}={value}\n" for key, value in values.items()))
        for key in values:
            os.environ.pop(key, None)

        def compose(*args, **kwargs):
            return docker("compose", "-p", PROJECT, "--env-file", str(env),
                          "-f", "compose.production.yaml", *args, **kwargs)

        try:
            check_release(compose, folder, port, values["ELAKAR_EDGE_TOKEN"])
        finally:
            # The name is random and belongs exclusively to this test run.
            compose("down", "--volumes", "--rmi", "local")


if __name__ == "__main__":
    main()

import datetime
import json
import os
from pathlib import Path
from flask import Flask, Response, jsonify, request

app = Flask(__name__)

LOG_PATH = Path(os.getenv("HTTP_DECOY_LOG_PATH", "/var/log/http-decoy/requests.json"))

SQLI_MARKERS = ("' or ", "\" or ", "union select", "sleep(", "1=1", "-- ")
TRAVERSAL_MARKERS = ("../", "..\\", "/etc/passwd", "boot.ini")
XSS_MARKERS = ("<script", "onerror=", "onload=", "javascript:")
SENSITIVE_PATHS = ("/.env", "/.git/config", "/backup", "/server-status", "/config.bak")
AUTH_PATHS = ("/login", "/admin", "/wp-login.php", "/phpmyadmin")


def classify_http_request(method: str, path: str, user_agent: str, raw_body: str) -> str:
    combined = f"{path} {raw_body}".lower()
    if any(m in combined for m in SQLI_MARKERS + TRAVERSAL_MARKERS + XSS_MARKERS):
        return "exploit_attempt"
    if method == "POST" and any(path.startswith(p) for p in AUTH_PATHS):
        return "credential_probe"
    if any(path.startswith(p) for p in SENSITIVE_PATHS):
        return "sensitive_file"
    if "nmap" in user_agent.lower() or "nikto" in user_agent.lower() or "gobuster" in user_agent.lower():
        return "recon_scan"
    if path.startswith("/api/"):
        return "api_probe"
    return "http_request"


def write_log(entry: dict) -> None:
    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    with LOG_PATH.open("a", encoding="utf-8") as f:
        f.write(json.dumps(entry) + "\n")


@app.after_request
def add_decoy_headers(resp: Response) -> Response:
    resp.headers["Server"] = "Apache/2.4.57 (Ubuntu)"
    resp.headers["X-Powered-By"] = "PHP/8.2.10"
    return resp


@app.route("/", defaults={"path": ""}, methods=["GET", "POST", "PUT", "DELETE", "HEAD", "OPTIONS"])
@app.route("/<path:path>", methods=["GET", "POST", "PUT", "DELETE", "HEAD", "OPTIONS"])
def catch_all(path: str):
    full_path = "/" + path
    if request.query_string:
        full_path_with_qs = f"{full_path}?{request.query_string.decode('utf-8', errors='replace')}"
    else:
        full_path_with_qs = full_path

    raw_body = request.get_data(as_text=True)[:512]
    user_agent = request.headers.get("User-Agent", "")
    event_type = classify_http_request(request.method, full_path_with_qs, user_agent, raw_body)

    username = request.form.get("username") or request.form.get("user")
    if not username and request.is_json:
        json_body = request.get_json(silent=True) or {}
        if isinstance(json_body, dict):
            username = json_body.get("username") or json_body.get("user")

    status_code = 200
    body_resp: Response | tuple[str, int] | tuple[Response, int]

    if full_path == "/robots.txt":
        body_resp = Response(
            "User-agent: *\nDisallow: /admin\nDisallow: /backup\nDisallow: /api/v1/tokens\nDisallow: /.env\n",
            status=200,
            mimetype="text/plain",
        )
    elif full_path in ("/.env", "/.git/config"):
        status_code = 200
        content = (
            "APP_ENV=production\nDB_HOST=10.20.4.18\nDB_USER=corp_svc\nAPI_SECRET=decoy_9f8e7d6c5b4a\n"
            if full_path == "/.env"
            else "[core]\n\trepositoryformatversion = 0\n[remote \"origin\"]\n\turl = ssh://git@git.internal.corp/portal.git\n"
        )
        body_resp = Response(content, status=200, mimetype="text/plain")
    elif full_path in ("/api/v1/tokens", "/api/v1/users"):
        status_code = 401
        body_resp = (
            jsonify({
                "error": "bearer_token_expired",
                "hint": "Authenticate via /login or internal SSO gateway",
            }),
            401,
        )
    elif any(full_path.startswith(p) for p in AUTH_PATHS):
        if request.method == "POST":
            status_code = 401
            body_resp = (
                "<html><body><h1>401 Unauthorized</h1><p>Invalid credentials recorded.</p></body></html>",
                401,
            )
        else:
            status_code = 200
            body_resp = (
                """
                <html>
                    <head><title>Corporate Admin Portal</title></head>
                    <body>
                        <h1>Corporate Portal Sign-In</h1>
                        <form method="POST" action="/login">
                            <input name="username" type="text" placeholder="Username" />
                            <input name="password" type="password" placeholder="Password" />
                            <button type="submit">Sign In</button>
                        </form>
                    </body>
                </html>
                """,
                200,
            )
    elif full_path in ("/backup", "/server-status"):
        status_code = 403
        body_resp = ("<html><h1>403 Forbidden</h1><p>Internal subnet required.</p></html>", 403)
    else:
        status_code = 200 if full_path == "/" else 404
        body_resp = (
            """
            <html>
                <head><title>Corporate Portal</title></head>
                <body>
                    <h1>Corporate Portal</h1>
                    <p>Authorized personnel only.</p>
                </body>
            </html>
            """,
            status_code,
        )

    log_entry = {
        "timestamp": datetime.datetime.now(datetime.UTC).isoformat(),
        "src_ip": request.remote_addr,
        "method": request.method,
        "path": full_path_with_qs,
        "status": status_code,
        "event_type": event_type,
        "username": username,
        "headers": dict(request.headers),
    }
    write_log(log_entry)
    return body_resp


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=80)

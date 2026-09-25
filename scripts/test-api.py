"""Integration tests against a fresh disposable PostGIS database; never uses demo records."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import urllib.request
import urllib.error
import uuid
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

root = Path(__file__).resolve().parents[1]
api_dir = root / "backend/ElakarTechnician.Api"
pgbin = root / ".local/pgsql/bin"
password = (root / ".local/db-password.txt").read_text().strip()
database = "elakar_test_" + uuid.uuid4().hex[:12]
content = root / ".local" / (database + ".json")
log_path = root / ".local/api-test.log"
base = "http://127.0.0.1:5099/api"
env = {**os.environ, "PGPASSWORD": password}
server = None
log = None
checks = 0
suggestion_calls = []

class SuggestionFixture(BaseHTTPRequestHandler):
    def log_message(self, *args): pass
    def do_GET(self):
        query = parse_qs(urlparse(self.path).query)
        suggestion_calls.append(query)
        if query.get("q") == ["failure"]:
            self.send_response(503); self.end_headers(); return
        if query.get("q") == ["malformed"]:
            body = b'{bad json'
        else:
            body = json.dumps({"type": "FeatureCollection", "features": [
                {"type": "Feature", "geometry": {"type": "Point", "coordinates": [90.4125, 23.8103]},
                 "properties": {"name": "Dhaka", "city": "Dhaka", "country": "Bangladesh"}},
                {"type": "Feature", "geometry": {"type": "Point", "coordinates": [200, 100]}, "properties": {"name": "Invalid"}}
            ]}).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(body)

suggestion_server = ThreadingHTTPServer(("127.0.0.1", 0), SuggestionFixture)
threading.Thread(target=suggestion_server.serve_forever, daemon=True).start()

def sql(query, db=database):
    result = subprocess.run([str(pgbin / "psql.exe"), "-h", "127.0.0.1", "-p", "55432", "-U", "elakar",
        "-d", db, "-v", "ON_ERROR_STOP=1", "-Atc", query], env=env, capture_output=True, text=True, check=True)
    return result.stdout.strip()

def check(condition, label):
    global checks
    if not condition: raise AssertionError(label)
    checks += 1
    print("PASS " + label, flush=True)

def request(path, method="GET", data=None, token=None, status=200, headers=None):
    h = {"Content-Type": "application/json", "X-Elakar-Client": "native"}
    if token: h["Authorization"] = "Bearer " + token
    if headers: h.update(headers)
    req = urllib.request.Request(base + path, data=None if data is None else json.dumps(data).encode(), method=method, headers=h)
    try:
        response = urllib.request.urlopen(req, timeout=25)
    except urllib.error.HTTPError as error:
        response = error
    body = response.read()
    value = json.loads(body) if body else None
    if response.status != status:
        raise AssertionError(f"{method} {path}: expected {status}, got {response.status}: {value}")
    return value, response.headers

def get(path, token=None, status=200):
    return request(path, token=token, status=status)[0]

def post(path, data, token=None, status=200):
    return request(path, "POST", data, token, status)[0]

def start():
    global server, log
    log = log_path.open("a")
    server_env = {**env, "ConnectionStrings__Database": f"Host=127.0.0.1;Port=55432;Database={database};Username=elakar;Password={password}",
        "ContentPath": str(content), "Urls": "http://127.0.0.1:5099", "Geocoding__Enabled": "false",
        "PlaceSuggestions__Enabled": "true", "PlaceSuggestions__BaseUrl": f"http://127.0.0.1:{suggestion_server.server_port}/"}
    server = subprocess.Popen(["dotnet", os.environ.get("ELAKAR_TEST_API_DLL", str(api_dir / "bin/Debug/net10.0/ElakarTechnician.Api.dll"))],
        cwd=api_dir, env=server_env, stdout=log, stderr=log, creationflags=subprocess.CREATE_NO_WINDOW)
    for _ in range(100):
        if server.poll() is not None: raise RuntimeError("Test API stopped. Read .local/api-test.log")
        try:
            if get("/health")["status"] == "ok": return
        except (urllib.error.URLError, ConnectionError): pass
        time.sleep(0.1)
    raise TimeoutError("Test API did not start.")

def stop():
    global server, log
    if server:
        server.terminate()
        server.wait(timeout=10)
        server = None
    if log: log.close(); log = None

def register(number, distance, service="Electrician", verified=True):
    point = json.loads(sql("SELECT json_build_object('latitude',ST_Y(p::geometry),'longitude',ST_X(p::geometry)) FROM (SELECT ST_Project(ST_SetSRID(ST_MakePoint(90.4125,23.8103),4326)::geography," + str(distance) + ",0.0) p) s"))
    body = {"name": "Test provider " + str(number), "phone": "017000000" + str(number).zfill(2),
        "password": "Test-only-password!234", "service": service, "area": "Integration fixture", **point}
    account = post("/auth/register", body, status=201)
    if verified: post("/me/verify-demo", {"confirmSimulation": True}, account["token"])
    return account, body

def search(extra=""):
    return get("/providers?service=Electrician&latitude=23.8103&longitude=90.4125" + extra)["items"]

def review(token, badge="fundamental"):
    course = get("/courses/" + badge, token)
    for index in range(course["lessonCount"]):
        post("/courses/" + badge + "/lessons/" + str(index), {}, token)

def pass_and_pay(token, badge="fundamental"):
    review(token, badge)
    attempt = post("/courses/" + badge + "/quiz", {"answers": [0]*8 + [1]*2}, token)
    check(attempt["score"] == 8 and attempt["passed"], "8/10 passes " + badge)
    post("/attempts/" + attempt["id"] + "/pay-demo", {"confirmSimulation": True}, token)
    return attempt

try:
    sql('CREATE DATABASE "' + database + '"', "postgres")
    content.write_text("[]")
    start()
    check(get("/health")["courseCount"] == 0, "empty production-style course catalog")
    check(get("/places/suggest?q=ab") == [] and not suggestion_calls, "short queries do not contact the suggestions provider")
    places = get("/places/suggest?q=Dhaka&language=en")
    check(places == [{"name": "Dhaka, Bangladesh", "latitude": 23.8103, "longitude": 90.4125}], "Photon coordinates and labels mapped; invalid coordinates excluded")
    check(suggestion_calls[-1].get("lang") == ["en"] and suggestion_calls[-1].get("limit") == ["5"], "English suggestions request supported language and bounded results")
    check(get("/places/suggest?q=%20Dhaka%20&language=en") == places and len(suggestion_calls) == 1, "trimmed repeat queries use the suggestion cache")
    get("/places/suggest?q=Dhaka&language=bn")
    check(len(suggestion_calls) == 2 and "lang" not in suggestion_calls[-1], "Bengali uses local names without requesting an unsupported Photon language")
    get("/places/suggest?q=" + "x" * 161, status=400)
    check(get("/places/suggest?q=failure", status=503)["code"] == "geocoding_unavailable", "upstream failure returns usable search error")
    check(get("/places/suggest?q=malformed", status=503)["code"] == "geocoding_unavailable", "malformed upstream JSON returns usable search error")
    request("/me", status=401)
    check(True, "private profile requires authentication")
    sql("CREATE EXTENSION IF NOT EXISTS postgis")
    near, near_body = register(1, 20)
    far, _ = register(2, 300)
    inside, _ = register(3, 499.9)
    outside, _ = register(4, 500.1)
    hidden, hidden_body = register(5, 10, verified=False)
    other, _ = register(6, 10, service="AC Mechanic")
    names = [p["id"] for p in search("&radiusMeters=5000")]
    check(names == [near["profile"]["id"], far["profile"]["id"], inside["profile"]["id"]], "fixed 500 m boundary, verification, category, and distance ordering")
    fields = set(search()[0])
    check(fields == {"id", "name", "service", "phone", "area", "photoUrl", "badges"}, "public API excludes exact location and private account data")
    request("/providers?service=Electrician&latitude=999&longitude=0", status=400)
    request("/providers?service=Unknown&latitude=0&longitude=0", status=400)
    check(True, "invalid search inputs rejected")
    post("/auth/register", near_body, status=409)
    post("/auth/login", {"phone": near_body["phone"], "password": "incorrect-password"}, status=401)
    check(True, "duplicate phones and incorrect passwords rejected")
    hash_value = sql("SELECT password_hash FROM providers WHERE id='" + near["profile"]["id"] + "'")
    check(hash_value != near_body["password"] and len(hash_value) > 50, "password stored as a hash")
    post("/me/verify-demo", {"confirmSimulation": False}, hidden["token"], status=400)
    check(hidden["profile"]["id"] not in [p["id"] for p in search()], "verification requires explicit simulation confirmation")
    request("/me", "PUT", {**hidden_body, "id": near["profile"]["id"], "name": "Updated hidden provider"}, hidden["token"])
    check(get("/me", near["token"])["name"] == near["profile"]["name"], "profile writes belong to the authenticated provider")
    post("/me/photo", {"base64": "aW52YWxpZA=="}, near["token"], status=400)
    check(True, "invalid photo bytes rejected")
    get("/courses/fundamental", near["token"], status=404)
    check(True, "empty catalog cannot start a quiz")
    web, headers = request("/auth/login", "POST", {"phone": near_body["phone"], "password": near_body["password"]},
        headers={"X-Elakar-Client": "web", "Origin": "http://localhost:8081"})
    cookie = headers["Set-Cookie"]
    check(web["token"] is None and "httponly" in cookie.lower() and "samesite=lax" in cookie.lower(), "web uses an HttpOnly session cookie")
    request("/me/verify-demo", "POST", {"confirmSimulation": True}, status=403,
        headers={"X-Elakar-Client": "web", "Origin": "https://untrusted.example", "Cookie": cookie.split(";")[0]})
    check(True, "unapproved browser origin rejected")
    stop()
    start()
    check(get("/me", near["token"])["id"] == near["profile"]["id"] and len(search()) == 3, "accounts, sessions and saved search locations survive API restart")
    stop()
    lesson = {"title": "Test fixture", "titleBn": "পরীক্ষার উপকরণ", "body": "Only for integration testing.", "bodyBn": "শুধু সফটওয়্যার পরীক্ষার জন্য।"}
    question = {"questionText": "Fixture: choose zero", "questionBn": "পরীক্ষা: শূন্য বাছুন", "options": ["0", "1", "2", "3"], "optionsBn": ["০", "১", "২", "৩"], "answer": 0}
    content.write_text(json.dumps([{"badge": badge, "service": "all", "title": "Test fixture only", "titleBn": "শুধু পরীক্ষার উপকরণ",
        "lessons": [lesson, lesson], "questions": [question.copy() for _ in range(10)]} for badge in ("fundamental", "safety")]), encoding="utf-8")
    start()
    course = get("/courses/fundamental", far["token"])
    check(all("answer" not in q for q in course["questions"]), "quiz answers are not sent to clients")
    post("/courses/fundamental/quiz", {"answers": [0]*10}, far["token"], status=409)
    post("/courses/fundamental/lessons/1", {}, far["token"], status=409)
    check(True, "quiz and lesson skipping require sequential review")
    review(far["token"])
    fail = post("/courses/fundamental/quiz", {"answers": [0]*7+[1]*3, "score": 10}, far["token"])
    check(fail["score"] == 7 and not fail["passed"], "server ignores forged score and rejects 7/10")
    post("/attempts/" + fail["id"] + "/pay-demo", {"confirmSimulation": True}, far["token"], status=409)
    post("/courses/fundamental/quiz", {"answers": [0]*10}, far["token"], status=409)
    check(True, "failed attempt cannot pay and retry requires lesson review")
    review(far["token"])
    passed = post("/courses/fundamental/quiz", {"answers": [0]*8+[1]*2}, far["token"])
    check(passed["score"] == 8 and passed["passed"], "8/10 passes")
    check(get("/me", far["token"])["badges"] == [], "pass alone does not award a badge")
    pending = get("/me/pending-badges", far["token"])
    check(pending[0]["id"] == passed["id"], "unfinished simulated payment can be resumed")
    get("/attempts/" + passed["id"], near["token"], status=404)
    post("/attempts/" + passed["id"] + "/pay-demo", {"confirmSimulation": True}, near["token"], status=404)
    check(True, "attempt and payment ownership enforced")
    post("/attempts/" + passed["id"] + "/pay-demo", {"confirmSimulation": False}, far["token"], status=400)
    for _ in range(2): post("/attempts/" + passed["id"] + "/pay-demo", {"confirmSimulation": True}, far["token"])
    check(get("/me", far["token"])["badges"] == ["fundamental"], "payment confirmation awards exactly one badge across retries")
    check(search()[0]["id"] == far["profile"]["id"], "more badges outrank shorter distance")
    pass_and_pay(near["token"])
    check(search()[0]["id"] == near["profile"]["id"], "equal badge counts use nearest first")
    pass_and_pay(far["token"], "safety")
    check(search()[0]["id"] == far["profile"]["id"], "two distinct badges outrank one")
    stop(); start()
    check(len(get("/me", far["token"])["badges"]) == 2, "badge awards survive API restart")
    post("/auth/logout", {}, near["token"], status=204)
    get("/me", near["token"], status=401)
    check(near["profile"]["id"] in [p["id"] for p in search()], "sign-out revokes the session but provider remains discoverable")
    check(json.loads((api_dir / "Content/courses.json").read_text()) == [], "shipping course and quiz data remain empty")
    if '--browser' in sys.argv:
        subprocess.run(['node', str(root / 'scripts/test-learning-web.cjs')], cwd=root, check=True)
    print(f"\n{checks} integration checks passed against PostgreSQL/PostGIS.", flush=True)
finally:
    stop()
    suggestion_server.shutdown()
    suggestion_server.server_close()
    sql("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='" + database + "'", "postgres")
    sql('DROP DATABASE IF EXISTS "' + database + '"', "postgres")
    content.unlink(missing_ok=True)

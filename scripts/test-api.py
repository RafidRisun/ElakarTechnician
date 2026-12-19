"""Integration tests against a fresh disposable PostGIS database; never uses demo records."""
import base64
import json
import hashlib
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import urllib.request
import urllib.error
import uuid
import threading
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse
sys.dont_write_bytecode = True
from safety_pilot_fixture import pilot_checks

# Compose supplies the PostGIS service and the published API. Each run creates a
# disposable database and starts its own API inside the test container.
root = Path(__file__).resolve().parents[1]
api_dir = root / "backend/ElakarTechnician.Api"
database_host = os.environ["PGHOST"]
database = "elakar_test_" + uuid.uuid4().hex[:12]
content = root / ".local" / (database + ".json")
web_root = tempfile.TemporaryDirectory(prefix=database + "_", dir=root / ".local")
pilot_only = "--safety-pilot" in sys.argv
log_path = root / ".local" / ("pilot-api-test.log" if pilot_only else "api-test.log")
base = "http://127.0.0.1:5108/api" if pilot_only else "http://127.0.0.1:5099/api"
server = None
log = None
checks = 0
suggestion_calls = []
private_fields = ("presentAddress", "permanentAddress", "workshopAddress", "gender", "dateOfBirth")
private_details = {"presentAddress": "  12 Present Road  ", "permanentAddress": "  34 Permanent Road  ",
    "workshopAddress": "  56 Workshop Road  ", "gender": "other", "dateOfBirth": "2000-02-29"}

# A loopback substitute for the external suggestions provider makes language/cache/failure
# behavior deterministic while still exercising the API's real upstream HTTP integration.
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

# Pass the local database password through the child environment, without logging its value.
def sql(query, db=database):
    result = subprocess.run(["psql", "-X", "-U", "elakar", "-d", db, "-v", "ON_ERROR_STOP=1",
        "-Atc", query], capture_output=True, text=True, check=True)
    return result.stdout.strip()

def check(condition, label):
    global checks
    if not condition: raise AssertionError(label)
    checks += 1
    print("PASS " + label, flush=True)

# Treat expected HTTP failures as responses so status and public error-body contracts are tested.
def request(path, method="GET", data=None, token=None, status=200, headers=None, raw_data=None):
    h = {"Content-Type": "application/json", "X-Elakar-Client": "native"}
    if token: h["Authorization"] = "Bearer " + token
    if headers: h.update(headers)
    body = raw_data if raw_data is not None else (json.dumps(data).encode() if data is not None else None)
    req = urllib.request.Request(base + path, data=body, method=method, headers=h)
    try:
        response = urllib.request.urlopen(req, timeout=25)
    except urllib.error.HTTPError as error:
        response = error
    body = response.read()
    value = json.loads(body) if body else None
    if response.status not in (status if isinstance(status, tuple) else (status,)):
        raise AssertionError(f"{method} {path}: expected {status}, got {response.status}: {value}")
    return value, response.headers

def get(path, token=None, status=200):
    return request(path, token=token, status=status)[0]

def post(path, data, token=None, status=200):
    return request(path, "POST", data, token, status)[0]

# Start only the fixture API and poll health, failing early if its owned process exits.
# Repeated start/stop cycles retain the same disposable database for persistence assertions.
def start(payment_mode="demo", bundled_catalog=False, settings=None):
    global server, log
    log = log_path.open("a")
    server_env = {**os.environ, "ConnectionStrings__Database": f"Host={database_host};Database={database};Username=elakar",
        "ContentPath": str(api_dir / "Content/courses.json" if bundled_catalog else content),
        "ASPNETCORE_WEBROOT": web_root.name,
        "Database__MigrateOnStartup": "true",
        "Urls": base.removesuffix("/api"), "Geocoding__Enabled": "false", "Badges__PaymentMode": payment_mode,
        "Sms__Enabled": "false", "Demo__Enabled": "true",
        "PlaceSuggestions__Enabled": "true", "PlaceSuggestions__BaseUrl": f"http://127.0.0.1:{suggestion_server.server_port}/",
        **(settings or {})}
    server = subprocess.Popen(["dotnet", os.environ.get("ELAKAR_TEST_API_DLL", str(api_dir / "bin/Debug/net10.0/ElakarTechnician.Api.dll"))],
        cwd=api_dir, env=server_env, stdout=log, stderr=log)
    for _ in range(100):
        if server.poll() is not None: raise RuntimeError("Test API stopped. Read .local/api-test.log")
        try:
            if get("/health")["status"] == "ok": return
        except (urllib.error.URLError, ConnectionError): pass
        time.sleep(0.1)
    raise TimeoutError("Test API did not start.")

# The recorded process handle/log belong to this fixture; no port-wide process cleanup occurs.
def stop():
    global server, log
    if server:
        server.terminate()
        server.wait(timeout=10)
        server = None
    if log: log.close(); log = None

# Use PostGIS to place providers at exact metre offsets around one search point, including
# just-inside/outside boundary cases. Verification remains the explicit demo simulation.
def register(number, distance, service="Electrician", verified=True):
    point = json.loads(sql("SELECT json_build_object('latitude',ST_Y(p::geometry),'longitude',ST_X(p::geometry)) FROM (SELECT ST_Project(ST_SetSRID(ST_MakePoint(90.4125,23.8103),4326)::geography," + str(distance) + ",0.0) p) s"))
    body = {"name": "Test provider " + str(number), "phone": "017000000" + str(number).zfill(2),
        "password": "Test-only-password!234", "service": service, "area": "Integration fixture", **point, **private_details}
    account = post("/auth/register", body, status=201)
    if verified: post("/me/verify-demo", {"confirmSimulation": True}, account["token"])
    return account, body

def search(extra=""):
    return get("/providers?service=Electrician&latitude=23.8103&longitude=90.4125" + extra)["items"]

def review(token, badge="fundamental"):
    course = get("/courses/" + badge, token)
    for index in range(course["lessonCount"]):
        post("/courses/" + badge + "/lessons/" + str(index), {}, token)

# Legacy fixture questions intentionally answer zero; payment only exercises the simulation.
def pass_and_pay(token, badge="fundamental"):
    review(token, badge)
    attempt = post("/courses/" + badge + "/quiz", {"answers": [0]*8 + [1]*2}, token)
    check(attempt["score"] == 8 and attempt["passed"], "8/10 passes " + badge)
    post("/attempts/" + attempt["id"] + "/pay-demo", {"confirmSimulation": True}, token)
    return attempt

try:
    sql('CREATE DATABASE "' + database + '"', "postgres")
    if pilot_only:
        pilot_checks(start, stop, get, post, register, sql, check, base, browser="--browser" in sys.argv)
        print(f"{checks} safety pilot integration checks passed", flush=True)
        sys.exit(0)
    # Exercise the additive migration against a real pre-details provider/session.
    sql((api_dir / "Sql/001_initial.sql").read_text())
    sql("CREATE TABLE schema_migrations(name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now()); "
        "INSERT INTO schema_migrations(name) VALUES('001_initial.sql')")
    legacy_id = str(uuid.uuid4())
    legacy_token = "legacy-integration-session"
    sql("INSERT INTO providers(id,phone,password_hash,name,service,area,location) VALUES('" + legacy_id +
        "','01700000999','legacy-placeholder','Legacy provider','TV Mechanic','Legacy area',"
        "ST_SetSRID(ST_MakePoint(90.4125,23.8103),4326)::geography); "
        "INSERT INTO sessions(token_hash,provider_id,expires_at) VALUES('" + hashlib.sha256(legacy_token.encode()).hexdigest().upper() +
        "','" + legacy_id + "',now()+interval '1 day')")
    # Start with no course content to check health/error/privacy/location independently of learning.
    content.write_text("[]")
    start()
    check(get("/health")["courseCount"] == 0, "empty production-style course catalog")
    _, health_headers = request("/health", headers={"X-Request-ID": "untrusted-client-value"})
    failure, failure_headers = request("/me", status=401)
    request_id = failure_headers.get("X-Request-ID")
    check(bool(request_id) and bool(health_headers.get("X-Request-ID"))
          and request_id != health_headers["X-Request-ID"]
          and health_headers["X-Request-ID"] != "untrusted-client-value",
          "success and error responses carry distinct server-generated correlation IDs")
    check(failure == {"code": "session_expired"}, "diagnostics preserve the exact public error body")
    check(request_id in log_path.read_text() and "session_expired" in log_path.read_text(),
          "failed workflow diagnostics include the response correlation ID and error code")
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
    # Missing validation, relaxed bounds, or date coercion must fail on both write paths.
    missing = object()
    invalid_details = []
    for field in ("presentAddress", "permanentAddress"):
        invalid_details.extend((field, value, "invalid_" + ("present_address" if field == "presentAddress" else "permanent_address"))
            for value in (missing, None, "", "   ", "x", "x" * 501))
    invalid_details.extend(("workshopAddress", value, "invalid_workshop_address") for value in ("x", "x" * 501))
    invalid_details.extend(("gender", value, "invalid_gender") for value in (missing, None, "", "unknown", "Male", " male "))
    tomorrow = (datetime.now(timezone.utc).date() + timedelta(days=1)).isoformat()
    invalid_details.extend(("dateOfBirth", value, "invalid_date_of_birth") for value in
        (missing, None, "", "2001-02-29", "2000-02-30", "2000-13-01", "2000-00-10", "2000-2-01", "29/02/2000",
         "2000-02-29T00:00:00Z", " 2000-02-29 ", tomorrow))
    for index, (field, value, code) in enumerate(invalid_details):
        if index and index % 20 == 0:
            stop(); start()  # Keep the production auth limiter enabled while testing many rejected registrations.
        body = {**near_body, "phone": "01700000888"}
        if value is missing: body.pop(field)
        else: body[field] = value
        label = "missing" if value is missing else repr(value)[:35]
        for path, method, token in (("/auth/register", "POST", None), ("/me", "PUT", near["token"])):
            error, _ = request(path, method, body, token, status=400)
            check(error["code"] == code, method + " rejects " + field + "=" + label)
    check(sql("SELECT count(*) FROM providers WHERE phone='01700000888'") == "0", "invalid details never create accounts")
    expected_details = {"presentAddress": "12 Present Road", "permanentAddress": "34 Permanent Road",
        "workshopAddress": "56 Workshop Road", "gender": "other", "dateOfBirth": "2000-02-29"}
    check({key: near["profile"].get(key) for key in private_fields} == expected_details,
        "registration returns normalized private details and leap-day DOB")
    check(set(near) == {"token", "profile"} and set(near["profile"]) == {
        "id", "name", "phone", "service", "area", "latitude", "longitude", "photoUrl", "demoVerified", "badges",
        "phoneVerified", "verificationMode", *private_fields},
        "named session and private profile contracts retain their exact JSON fields")
    check({key: get("/me", near["token"])[key] for key in private_fields} == expected_details,
        "authenticated profile reads persisted private details")
    legacy_profile = get("/me", legacy_token)
    check(legacy_profile["id"] == legacy_id and all(key in legacy_profile and legacy_profile[key] is None for key in private_fields),
        "additive migration retains legacy providers and returns null for uncollected details")
    check(sql("SELECT count(*) FROM schema_migrations WHERE name='002_provider_details.sql'") == "1",
        "private-details migration is applied exactly once across restarts")
    for index, workshop in enumerate((missing, None, "", "   ")):
        optional_body = {**near_body, "phone": "017000007" + str(index).zfill(2), "workshopAddress": workshop}
        if workshop is missing: optional_body.pop("workshopAddress")
        account = post("/auth/register", optional_body, status=201)
        check(account["profile"]["workshopAddress"] is None and get("/me", account["token"])["workshopAddress"] is None,
            "optional workshop normalizes to null: " + str(index))
    updated_body = {**near_body, "presentAddress": "  " + "p" * 500 + "  ", "permanentAddress": "PP",
        "workshopAddress": "  " + "w" * 500 + "  ", "gender": "female", "dateOfBirth": datetime.now(timezone.utc).date().isoformat()}
    updated, _ = request("/me", "PUT", updated_body, near["token"])
    check(updated["presentAddress"] == "p" * 500 and updated["permanentAddress"] == "PP" and updated["workshopAddress"] == "w" * 500
        and updated["gender"] == "female" and updated["dateOfBirth"] == updated_body["dateOfBirth"],
        "profile updates accept inclusive address bounds and UTC today without an age gate")
    for workshop in ("   ", None):
        updated_body["workshopAddress"] = workshop
        updated, _ = request("/me", "PUT", updated_body, near["token"])
        check(updated["workshopAddress"] is None and get("/me", near["token"])["workshopAddress"] is None,
            "editing clears workshop to a persisted null")
    updated_body["gender"] = "male"
    updated_body["dateOfBirth"] = "0001-01-01"
    request("/me", "PUT", updated_body, near["token"])
    check(get("/me", near["token"])["dateOfBirth"] == "0001-01-01", "date-only storage preserves the lower ISO boundary without an age gate")
    check(sql("SELECT date_of_birth::text FROM providers WHERE id='" + near["profile"]["id"] + "'") == "0001-01-01",
        "the earliest valid DOB is stored as a finite PostgreSQL calendar date")
    malformed, _ = request("/me", "PUT", token=near["token"], status=400, raw_data=b'{"name":')
    incomplete = {key: value for key, value in updated_body.items() if key != "latitude"}
    missing_coordinate, _ = request("/me", "PUT", incomplete, near["token"], status=400)
    check(malformed is None and missing_coordinate is None
        and get("/me", near["token"])["dateOfBirth"] == "0001-01-01",
        "malformed JSON and missing coordinates keep the bad-request response and leave Profile intact")
    # A caller-supplied larger radius cannot widen the product's fixed 500-metre discovery rule.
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
    request("/me", "PUT", {**hidden_body, "id": near["profile"]["id"], "name": "Updated hidden provider",
        "presentAddress": "Hidden address", "dateOfBirth": "1995-01-02"}, hidden["token"])
    check(get("/me", near["token"])["name"] == near["profile"]["name"] and
        get("/me", near["token"])["presentAddress"] == "p" * 500 and
        get("/me", hidden["token"])["presentAddress"] == "Hidden address", "private profile writes belong to the authenticated provider")
    post("/me/photo", {"base64": "aW52YWxpZA=="}, near["token"], status=400)
    check(True, "invalid photo bytes rejected")
    png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1iQAAAAASUVORK5CYII="
    saved_photo = post("/me/photo", {"base64": png}, near["token"])
    photo_url = saved_photo["photoUrl"]
    check(photo_url.startswith("/uploads/") and get("/me", near["token"])["photoUrl"] == photo_url
        and get("/me", hidden["token"])["photoUrl"] is None, "photo upload persists only for the authenticated provider")
    with urllib.request.urlopen(base.removesuffix("/api") + photo_url, timeout=5) as response:
        check(response.read() == base64.b64decode(png), "the public photo URL serves the uploaded bytes")
    get("/courses/fundamental", near["token"], status=404)
    check(True, "empty catalog cannot start a quiz")
    # Native bearer sessions and browser HttpOnly cookies share authorization rules but differ
    # in transport; browser writes additionally enforce allowed origins.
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
    persisted = get("/me", near["token"])
    check(persisted["presentAddress"] == "p" * 500 and persisted["permanentAddress"] == "PP" and persisted["workshopAddress"] is None
        and persisted["gender"] == "male" and persisted["dateOfBirth"] == "0001-01-01", "all edited private details survive API restart")
    stop()
    if "--legacy-catalog" not in sys.argv:
        start(bundled_catalog=True)
        check(get("/health")["courseCount"] == 0, "startup does not seed the retired bundled catalog")
        check(get("/courses/safety", near["token"], status=404)["code"] == "content_not_ready",
              "safety waits for an approved PDF publication")
        get("/safety-pilot", near["token"], status=410)
        post("/auth/logout", {}, near["token"], status=204)
        get("/me", near["token"], status=401)
        check(near["profile"]["id"] in [p["id"] for p in search()],
              "sign-out revokes the session and preserves public discovery")
        print(f"{checks} integration checks passed against PostgreSQL/PostGIS.", flush=True)
        sys.exit(0)
    # Historical regression for a pre-AI binary supplied through ELAKAR_TEST_API_DLL.
    # Replace the empty fixture with tiny legacy courses to verify ordered review, server
    # scoring, retry reset, attempt ownership, idempotent awards and badge-based discovery.
    lesson = {"title": "Test fixture", "titleBn": "পরীক্ষার উপকরণ", "body": "Only for integration testing.", "bodyBn": "শুধু সফটওয়্যার পরীক্ষার জন্য।"}
    question = {"questionText": "Fixture: choose zero", "questionBn": "পরীক্ষা: শূন্য বাছুন", "options": ["0", "1", "2", "3"], "optionsBn": ["০", "১", "২", "৩"], "answer": 0}
    content.write_text(json.dumps([{"badge": badge, "service": "all", "title": "Test fixture only", "titleBn": "শুধু পরীক্ষার উপকরণ",
        "lessons": [lesson, lesson], "questions": [question.copy() for _ in range(10)]} for badge in ("fundamental", "safety")]), encoding="utf-8")
    # Only this disposable DB changes bootstrap catalogs mid-test. Normal restarts
    # never reread JSON after the database's one-time import marker is recorded.
    sql("TRUNCATE courses CASCADE; DELETE FROM course_catalog_imports")
    start()
    course = get("/courses/fundamental", far["token"])
    check(set(course) == {"id", "revision", "schemaVersion", "badge", "title", "titleBn", "lessons", "questions", "quizzes",
        "passedQuizIds", "completed", "lessonCount", "questionCount", "passPercent", "passScore", "priceBdt"}
        and set(course["lessons"][0]) == {"id", "title", "titleBn", "body", "bodyBn", "blocks"}
        and set(course["questions"][0]) == {"questionText", "questionBn", "options", "optionsBn"},
        "named legacy learner contracts preserve exact fields and public answer allowlist")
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
    check(set(passed) == {"id", "badge", "score", "passed", "paid", "priceBdt", "total", "quizId", "qualifiesBadge"},
        "named attempt contract retains its exact JSON fields")
    check(get("/me", far["token"])["badges"] == [], "pass alone does not award a badge")
    pending = get("/me/pending-badges", far["token"])
    check(pending[0]["id"] == passed["id"], "unfinished simulated payment can be resumed")
    invoice_path = "/attempts/" + passed["id"] + "/invoice"
    post(invoice_path, {}, far["token"], status=403)
    stop(); start("manual")
    with ThreadPoolExecutor(max_workers=2) as pool:
        invoices = list(pool.map(lambda _: post(invoice_path, {}, far["token"]), range(2)))
    invoice = invoices[0]
    check(invoice == invoices[1] and invoice["reference"] and invoice["amountBdt"] == 200
          and invoice["recipient"] == invoice["supportPhone"] == "01671048227"
          and invoice["badge"] == "fundamental" and invoice["courseRevision"] == course["revision"],
          "concurrent Pay requests return the same invoice for the completed revision")
    invoice_read = "/me/invoices/" + invoice["reference"]
    check(get(invoice_read, far["token"]) == invoice and get("/me", far["token"])["badges"] == [],
          "the owner can reopen the invoice without receiving a badge")
    get(invoice_read, near["token"], status=404)
    get(invoice_read, status=401)
    post(invoice_path, {}, near["token"], status=404)
    post("/attempts/" + fail["id"] + "/invoice", {}, far["token"], status=409)
    stop(); start()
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
    review(inside["token"])
    pass_before_republication = post("/courses/fundamental/quiz", {"answers": [0]*10}, inside["token"])["id"]
    check(search()[0]["id"] == far["profile"]["id"], "two distinct badges outrank one")
    stop(); start()
    check(len(get("/me", far["token"])["badges"]) == 2, "badge awards survive API restart")
    post("/auth/logout", {}, near["token"], status=204)
    get("/me", near["token"], status=401)
    check(near["profile"]["id"] in [p["id"] for p in search()], "sign-out revokes the session but provider remains discoverable")

    if '--browser' in sys.argv:
        subprocess.run(['node', str(root / 'scripts/test-learning-web.cjs')], cwd=root, check=True)
    stop()
    # Finally import the shipped source into this same disposable database as a publication check.
    shipping = json.loads((api_dir / "Content/courses.json").read_text(encoding="utf-8-sig"))
    content.write_text(json.dumps(shipping, ensure_ascii=False), encoding="utf-8")
    sql("TRUNCATE courses CASCADE; DELETE FROM course_catalog_imports")
    start()
    check(get("/health")["courseCount"] == len(shipping), "published shipping catalog validates and loads its actual course count")
    stop(); start("manual")
    check(get("/config")["badgePaymentMode"] == "manual", "client config selects the manual invoice experience")
    check(get("/me", far["token"])["badges"] == [] and all(not p["badges"] for p in search()),
          "demo awards are excluded from manual profiles and discovery")
    check(not get("/attempts/" + passed["id"], far["token"])["paid"]
          and [p["badge"] for p in get("/me/pending-badges", far["token"])] == ["safety"],
          "a historical demo payment leaves live learning qualification available")
    post("/attempts/" + passed["id"] + "/pay-demo", {"confirmSimulation":True}, far["token"], status=403)
    check(get("/me/invoices", far["token"]) == [invoice] and not invoice["enabled"], "owner can reopen the pending invoice from profile")
    check(post(invoice_path, {}, far["token"]) == invoice and get(invoice_read, far["token"]) == invoice,
          "the original invoice and qualification survive restart and a changed course")
    check(post("/attempts/" + pass_before_republication + "/invoice", {}, inside["token"])["courseRevision"] == course["revision"],
          "a first invoice can be requested using a pass earned before republication")
    stop()
    for shipped_course in shipping:
        for group in shipped_course["quizzes"]:
            group["questions"] = group["questions"][:group.pop("attemptSize")]
    content.write_text(json.dumps(shipping, ensure_ascii=False), encoding="utf-8")
    sql("TRUNCATE courses CASCADE; DELETE FROM course_catalog_imports")
    start("manual")
    old_revision = get("/courses/safety", far["token"])["revision"]
    sql("UPDATE courses SET title='A private editor draft',version=version+1 WHERE id='fundamental-ac'")
    stop(); start("manual", bundled_catalog=True)
    upgraded = get("/courses/safety", far["token"])
    check(upgraded["revision"] != old_revision and upgraded["quizzes"][0]["attemptSize"] == 5,
          "an existing original publication upgrades to the expanded bank")
    check(sql("SELECT title FROM courses WHERE id='fundamental-ac'") == "A private editor draft"
          and sql("SELECT count(*) FROM course_publications WHERE course_id='fundamental-ac'") == "1",
          "a locally edited draft is preserved during the bundled question-bank upgrade")
    stop(); start("manual", bundled_catalog=True)
    check(get("/courses/safety", far["token"])["revision"] == upgraded["revision"]
          and sql("SELECT count(*) FROM course_publications WHERE course_id='common-safety'") == "2",
          "restarting preserves both old and new publications without reapplying the upgrade")
    stop()
    pilot_checks(start, stop, get, post, register, sql, check, base)
    print(f"\n{checks} integration checks passed against PostgreSQL/PostGIS.", flush=True)
# Stop fixture services before disconnecting/dropping their database and removing the temp catalog.
finally:
    stop()
    suggestion_server.shutdown()
    suggestion_server.server_close()
    sql("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='" + database + "'", "postgres")
    sql('DROP DATABASE IF EXISTS "' + database + '"', "postgres")
    content.unlink(missing_ok=True)
    web_root.cleanup()

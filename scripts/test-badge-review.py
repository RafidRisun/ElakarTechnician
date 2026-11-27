"""Manual badge review, including separate administrators and the live discovery ranking."""
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from importlib import import_module
from urllib.parse import quote
import hashlib
import json
import os
import secrets
import subprocess
import sys
import threading
import uuid

sys.dont_write_bytecode = True
h = import_module("test-course-admin")
port = int(os.environ.get("ELAKAR_REVIEW_API_PORT", "5114"))


def admin(username):
    actor, token = str(uuid.uuid4()), secrets.token_hex(32)
    digest = hashlib.sha256(token.encode()).hexdigest().upper()
    h.sql(f"INSERT INTO admin_users(id,username,password_hash,must_change_password) "
          f"VALUES('{actor}','{username}','unused',false); "
          f"INSERT INTO admin_sessions(token_hash,admin_id,expires_at) VALUES('{digest}','{actor}',now()+interval '1 hour')")
    return actor, token


def browser_check(owner, reference, token, other_token):
    env = {**os.environ, "ELAKAR_REVIEW_API": h.base, "ELAKAR_REVIEW_TOKEN": token,
           "ELAKAR_REVIEW_OTHER_TOKEN": other_token, "ELAKAR_REVIEW_PROVIDER": owner, "ELAKAR_REVIEW_REFERENCE": reference}
    cmd = [os.environ.get("ELAKAR_NODE", "node"), str(h.root / "scripts/test-badge-review-web.cjs")]
    export = os.environ.get("ELAKAR_REVIEW_WEB_EXPORT")
    if not export:
        subprocess.run(cmd, cwd=h.root, env=env, check=True)
        return
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=export)) as preview:
        threading.Thread(target=preview.serve_forever, daemon=True).start()
        try:
            env["ELAKAR_WEB_URL"] = f"http://127.0.0.1:{preview.server_port}"
            subprocess.run(cmd, cwd=h.root, env=env, check=True)
        finally:
            preview.shutdown()


def run():
    h.sql(f'CREATE DATABASE "{h.database}"', 'postgres')
    try:
        # Small fixed quizzes isolate review from changes to the delivered curriculum.
        catalog = [course for course in h.catalog if course["id"] in ("fundamental-electrician", "common-safety")]
        for course in catalog:
            for group in course["quizzes"]:
                size = group.pop("attemptSize", len(group["questions"]))
                group["questions"] = group["questions"][:size]
        h.test_source.write_text(json.dumps(catalog, ensure_ascii=False), encoding="utf-8")
        h.env["Badges__PaymentMode"] = "manual"
        h.start(h.new_dll, port)
        owner = h.register("Electrician", 1)
        other = h.register("Electrician", 2)
        oid, oid2 = owner["profile"]["id"], other["profile"]["id"]
        path = "/admin/providers/" + oid
        phone = owner["profile"]["phone"]
        actor1, a = admin("reviewer-one")
        actor2, b = admin("reviewer-two")
        h.get("/admin/providers", status=401)
        h.get(path, owner["token"], status=401)
        h.sql(f"UPDATE admin_users SET must_change_password=true WHERE id='{actor2}'")
        h.request(path + "/badges/safety", "PUT", {"reference": "100001", "enabled": True, "version": 0}, b, 403)
        h.sql(f"UPDATE admin_users SET must_change_password=false WHERE id='{actor2}'")
        h.check(True, "provider sessions cannot view payment review and bootstrap credentials cannot write")

        first = h.get("/admin/providers?limit=1", a)
        second = h.get("/admin/providers?limit=1&after=" + first["next"], a)
        h.check({first["items"][0]["id"], second["items"][0]["id"]} == {oid, oid2} and
                second["next"] is None and first["items"][0]["latestInvoice"] is None, "pagination includes accounts without invoices")
        h.check(h.get("/admin/providers?q=" + quote("+88" + phone), a)["items"][0]["id"] == oid,
                "a formatted full phone number selects the intended account")

        def detail():
            return {item["badge"]: item for item in h.get(path, a)["badges"]}

        def update(badge, reference, enabled, version, token=a, status=200, provider=oid):
            return h.request(f"/admin/providers/{provider}/badges/{badge}", "PUT",
                             {"reference": reference, "enabled": enabled, "version": version}, token, status)[0]

        def create_invoice(attempt):
            return h.post("/attempts/" + attempt["id"] + "/invoice", {}, owner["token"])

        fundamental = next(c for c in catalog if c["badge"] == "fundamental")
        safety = next(c for c in catalog if c["badge"] == "safety")
        h.pass_group(fundamental, fundamental["quizzes"][0], owner["token"])
        incomplete = detail()["fundamental"]
        h.check(incomplete["current"]["groupsPassed"] == 1 and not incomplete["current"]["completed"]
                and incomplete["invoice"] is None, "saved partial progress is visible before an invoice")
        update("fundamental", "100001", True, 0, status=404)
        for group in fundamental["quizzes"][1:]:
            final = h.pass_group(fundamental, group, owner["token"])
        h.check(detail()["fundamental"]["current"]["completed"], "a completed module is visible before payment")
        fundamental_ref = create_invoice(final)["reference"]
        for group in safety["quizzes"]:
            qualified = h.pass_group(safety, group, owner["token"])
        invoice = create_invoice(qualified)
        ref = invoice["reference"]
        result = h.get("/admin/providers?q=" + ref, a)["items"]
        h.check(len(result) == 1 and result[0]["latestInvoice"] == {
            "reference": ref, "badge": "safety", "createdAt": invoice["createdAt"]}, "latest-reference lookup identifies badge and issue time")
        h.check(h.get("/admin/providers?q=" + fundamental_ref, a)["items"] == result,
                "searching an older invoice still finds the provider and displays their latest reference")
        h.check(detail()["safety"]["invoice"] == invoice, "review shows the complete issued invoice snapshot")
        saved = h.get("/admin/courses/" + safety["id"], a)
        saved["course"]["title"] += " revised"
        saved = h.request("/admin/courses/" + safety["id"], "PUT", {"version": saved["version"], "course": saved["course"]}, a)[0]
        h.post("/admin/courses/" + safety["id"] + "/publish", {"version": saved["version"]}, a)
        revised = detail()["safety"]
        h.check(not revised["current"]["completed"] and revised["current"]["groupsPassed"] == 0 and
                revised["earlierPass"]["attemptId"] == qualified["id"] and revised["earlierPass"]["revision"] == invoice["courseRevision"],
                "publication separates current progress from the historical qualifying pass")
        update("fundamental", ref, True, 0, status=404)
        update("safety", ref, True, 0, provider=oid2, status=404)
        update("safety", ref, True, 0, token=owner["token"], status=401)
        h.check(detail()["safety"]["invoice"]["version"] == 0, "wrong badge, wrong provider and provider token cannot approve")
        h.sql(f"UPDATE providers SET demo_verified=true; UPDATE providers SET location=ST_Project(location,100,0) WHERE id='{oid}'")
        def ranking():
            return h.get("/providers?service=Electrician&latitude=23.81&longitude=90.41")["items"]
        h.check(ranking()[0]["id"] == oid2, "nearer provider ranks first before approval")
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda token: update("safety", ref, True, 0, token), (a, b)))
        h.check(results == [{"enabled": True, "version": 1}] * 2, "concurrent approval/retry returns one transition")
        h.check(ranking()[0]["id"] == oid and ranking()[0]["badges"] == ["safety"] and
                h.get("/me", owner["token"])["badges"] == ["safety"], "enabled badge appears on profile and changes public ranking")
        conflict = update("safety", ref, False, 0, b, 409)
        h.check(conflict["code"] == "badge_conflict", "stale conflicting change requires a refresh")
        h.check(update("safety", ref, False, 1, b) == {"enabled": False, "version": 2}
                and ranking()[0]["id"] == oid2 and h.get("/me", owner["token"])["badges"] == [], "disabling removes the badge and its ranking benefit")
        h.check(update("safety", ref, False, 1, b)["version"] == 2 and
                detail()["safety"]["earlierPass"] == revised["earlierPass"], "repeated disable preserves the learning record")
        rows = json.loads(h.sql(f"SELECT json_agg(row_to_json(h) ORDER BY version) FROM manual_badge_history h WHERE provider_id='{oid}'"))
        h.check(len(rows) == 2 and [r["previous_enabled"] for r in rows] == [False, True] and
                [r["enabled"] for r in rows] == [True, False] and [r["version"] for r in rows] == [1, 2] and
                rows[0]["admin_id"] in (actor1, actor2) and rows[1]["admin_id"] == actor2 and
                all(str(r["invoice_reference"]) == ref and r["badge"] == "safety" and r["changed_at"] for r in rows),
                "audit retains each actual transition, actor, invoice, version and time")
        update("fundamental", fundamental_ref, True, 0)
        h.stop()
        h.start(h.new_dll, port)
        h.check(h.get("/me", owner["token"])["badges"] == ["fundamental"] and detail()["safety"]["invoice"]["version"] == 2,
                "independent badge states and versions persist after restart")
        if "--browser" in sys.argv:
            browser_check(oid, ref, a, b)
        h.stop()
        h.env["Badges__PaymentMode"] = "demo"
        h.start(h.new_dll, port)
        h.check(not h.get(path, a)["manualReview"] and update("safety", ref, True, 2, status=403)["code"] == "manual_review_disabled",
                "demo mode blocks manual activation")
        h.check(h.get("/me", owner["token"])["badges"] == [], "demo mode exposes only its own awards")
        h.post("/admin/logout", {}, a, status=204)
        update("safety", ref, True, 2, token=a, status=401)
        h.check(True, "expired administrator credentials cannot change a badge")
        print(f"{h.checks} manual badge review checks passed")
    finally:
        h.stop()
        h.sql(f'DROP DATABASE IF EXISTS "{h.database}" WITH (FORCE)', "postgres")
        h.test_source.unlink(missing_ok=True)


if __name__ == "__main__":
    run()

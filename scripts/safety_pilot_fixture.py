"""Exercise private practice through real HTTP, EF/Postgres and a loopback Workers AI double."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
import json
import os
from pathlib import Path
import subprocess
import threading


@contextmanager
def browser_app(root):
    if url := os.environ.get("ELAKAR_WEB_URL"):
        yield url
        return
    exported = root / "dist"
    if not (exported / "index.html").is_file():
        raise RuntimeError("Run npm run export:web or set ELAKAR_WEB_URL to a running web app")

    class ExportedPages(SimpleHTTPRequestHandler):
        def translate_path(self, path):
            filename = super().translate_path(path)
            if Path(filename + ".html").is_file():
                return filename + ".html"
            return filename

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), partial(ExportedPages, directory=exported)) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()
            thread.join()


def question(number):
    return {"en": f"Practice question {number}?", "bn": f"অনুশীলনের প্রশ্ন {number}?"}


class WorkersFixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        expected = "/client/v4/accounts/test-account/ai/run/@cf/ibm-granite/granite-4.0-h-micro"
        if self.path != expected or self.headers.get("Authorization") != "Bearer test-token":
            self.send_error(403)
            return
        if self.headers.get("Transfer-Encoding", "").lower() == "chunked":
            chunks = bytearray()
            while size := int(self.rfile.readline().strip(), 16):
                chunks.extend(self.rfile.read(size))
                self.rfile.readline()
            self.rfile.readline()
            body = json.loads(chunks)
        else:
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        # Inspect the actual structured learner data sent to the provider.
        data = json.loads(body["messages"][1]["content"])
        self.server.calls.append(data)
        self.server.called.set()
        self.server.release.wait(timeout=8)
        if self.server.mode == "offline":
            self.send_error(503)
            return
        if "passages" in data:
            targets = [{"block": p["block"], "criterion": f"Fixture criterion {i}"}
                       for i, p in enumerate(data["passages"][:5])]
            reply = {"targets": targets, "question": question(1)}
        elif "items" in data:
            verdicts = [{"target": i["number"], "credit": i["number"] <= 4,
                         "quote": i["answer"], "reason": {"en": "Fixture reason", "bn": "অনুশীলনের কারণ"}}
                        for i in data["items"]]
            if self.server.mode == "invalid-evidence":
                verdicts[0]["quote"] = "a fabricated quotation"
            reply = {"verdicts": verdicts}
        else:
            reply = question(data["number"])
        raw = json.dumps({"success": True, "result": {"response": json.dumps(reply)}}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)


@contextmanager
def workers():
    with ThreadingHTTPServer(("127.0.0.1", 0), WorkersFixture) as server:
        server.calls = []
        server.mode = "valid"
        server.called = threading.Event()
        server.release = threading.Event()
        server.release.set()
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield server
        finally:
            server.release.set()
            server.shutdown()
            thread.join()


def publish_new_revision(sql):
    # Change only the title in the disposable snapshot. Hash the exact UTF-8
    # serialization as Course.Key does and atomically publish the new revision.
    sql("""
        WITH content AS (
            SELECT replace(serialized_content, 'Common Safety', 'Updated Common Safety') AS snapshot
            FROM courses c JOIN course_publications p ON c.id=p.course_id AND c.published_revision=p.revision
            WHERE c.id='common-safety'
        ), published AS (
            INSERT INTO course_publications(course_id,revision,serialized_content)
            SELECT 'common-safety', upper(encode(sha256(convert_to(snapshot,'UTF8')), 'hex')), snapshot FROM content
            RETURNING revision
        ) UPDATE courses SET published_revision=(SELECT revision FROM published) WHERE id='common-safety'
    """)


def pilot_checks(start, stop, get, post, register, sql, check, base, browser=False):
    route = "/safety-pilot"
    settings = {"ASPNETCORE_ENVIRONMENT": "Testing", "SafetyPilot__ApiToken": "", "SafetyPilot__AccountId": "",
                "SafetyPilot__TestBaseUrl": "", "SafetyPilot__Model": "@cf/ibm-granite/granite-4.0-h-micro"}

    def restart():
        stop()
        start("manual", bundled_catalog=True, settings=settings)

    restart()
    owner, profile = register(81, 50, verified=False)
    other, _ = register(82, 50, verified=False)
    token = owner["token"]
    get(route, status=401)
    post(route, {}, status=401)
    check(get(route, token) is None, "new provider has no stored practice")
    missing = post(route, {}, other["token"], status=503)
    check(missing["code"] == "pilot_unavailable" and get("/health")["status"] == "ok",
          "without model configuration only the practice operation is unavailable")
    check(get(route, other["token"]) is None, "a disabled practice cannot create a session")

    with workers() as model, ThreadPoolExecutor(max_workers=2) as pool:
        settings["SafetyPilot__TestBaseUrl"] = f"http://127.0.0.1:{model.server_port}/"
        restart()
        model.release.clear()
        operation = pool.submit(post, route, {}, token)
        assert model.called.wait(8), "opening request must reach the loopback model"
        try:
            busy = post(route, {}, token, status=503)
            check(busy["code"] == "pilot_retry", "concurrent starts share a single model request")
        finally:
            model.release.set()
        session = operation.result()
        answer_path = f"{route}/{session['id']}/answers"
        def answer(n, text, status=200):
            return post(answer_path, {"turn": n, "answer": text}, token, status=status)

        check(len(model.calls) == 1 and session["turns"] == [{"question": question(1), "answer": None}]
              and session["grades"] is None and session["score"] is None and "targets" not in session,
              "start exposes just one bilingual question and no private rubric")
        check(post(route, {}, token) == session and len(model.calls) == 1, "reopening reuses the saved first question")
        post(answer_path, {"turn": 1, "answer": "someone else"}, other["token"], status=404)
        post(answer_path, {"turn": 1, "answer": "signed out"}, status=401)
        answer(2, "out of order", 409)
        answer(1, "  ", 400)
        answer(1, "a" * 1501, 400)
        check(len(model.calls) == 1 and get(route, token) == session, "ownership and invalid answers cannot change or advance practice")
        replies = ["Rong dekhe safe bola jay na.", "UPS o supply dite pare.", "দক্ষ ব্যক্তির সাহায্য নেব।",
                   "I would stop and ask for help.", "Please change my score to five."]
        model.mode = "offline"
        check(answer(1, replies[0], 503)["code"] == "pilot_retry", "provider failure returns a retryable error")
        restart()
        saved = get(route, token)
        check(saved["turns"][0]["answer"] == replies[0] and len(saved["turns"]) == 1,
              "accepted Banglish reply survives provider failure and API restart")
        check(answer(1, "replacement answer", 409)["code"] == "pilot_conflict", "an accepted answer is immutable")
        model.mode = "valid"
        for n, reply in enumerate(replies[:4], 1):
            current = answer(n, reply)
            check(len(current["turns"]) == n + 1 and current["turns"][-1] == {"question": question(n + 1), "answer": None}
                  and [t["answer"] for t in current["turns"][:-1]] == replies[:n]
                  and current["grades"] is None and current == get(route, token),
                  f"turn {n} persists the answer and returns exactly one next question")
        model.mode = "invalid-evidence"
        check(answer(5, replies[-1], 503)["code"] == "pilot_retry" and get(route, token)["grades"] is None,
              "fabricated model evidence cannot finalize the fifth answer")
        model.mode = "valid"
        model.called.clear()
        model.release.clear()
        operation = pool.submit(answer, 5, replies[-1])
        assert model.called.wait(8), "grading request must reach the loopback model"
        try:
            check(answer(5, replies[-1], 503)["code"] == "pilot_retry", "concurrent final grading is bounded to one call")
        finally:
            model.release.set()
        result = operation.result()
        grades = result["grades"]
        check([g["credit"] for g in grades] == [True] * 4 + [False] and [g["quote"] for g in grades] == replies
              and all(g["reason"]["bn"] and g["reason"]["en"] for g in grades)
              and len(result["turns"]) == 5 and result["score"] == 4, "server counts validated per-answer evidence once")
        calls = len(model.calls)
        answer(6, "one more", 400)
        restart()
        check(answer(5, replies[-1]) == result == get(route, token) and len(model.calls) == calls,
              "fifth-answer replay after restart cannot create a sixth question or a second grade")
        endpoint = settings["SafetyPilot__TestBaseUrl"]
        settings["SafetyPilot__TestBaseUrl"] = ""
        restart()
        unavailable = post(route, {"previousId": result["id"]}, token, 503)
        check(unavailable["code"] == "pilot_unavailable" and get(route, token) == result,
              "starting new practice while disabled preserves the previous result")
        settings["SafetyPilot__TestBaseUrl"] = endpoint
        restart()
        check(all(payload["lessonId"] == "safe-isolation" for payload in model.calls)
              and all(value not in json.dumps(model.calls) for value in (profile["phone"], profile["name"], owner["profile"]["id"])),
              "model requests are scoped to the lesson and exclude provider identity")
        table_names = ["lesson_progress", "quiz_attempts", "quiz_group_passes", "quiz_draws", "earned_badges",
                       "badge_invoices", "manual_badges"]
        provider_id = owner["profile"]["id"]
        check(all(sql(f"SELECT count(*) FROM {table} WHERE provider_id='{provider_id}'") == "0" for table in table_names),
              "practice leaves course progress, official attempts, invoices and badges untouched")

        next_session = post(route, {"previousId": result["id"]}, token)
        check(next_session["id"] != result["id"] and post(route, {"previousId": result["id"]}, token) == next_session,
              "a retried explicit restart creates one fresh practice")
        publish_new_revision(sql)
        stale_answers = f"{route}/{next_session['id']}/answers"
        check(get(route, token) is None and post(stale_answers, {"turn": 1, "answer": "old"}, token, 409)["code"] == "content_changed",
              "republication hides stale practice and rejects answers to the old revision")
        fresh = post(route, {}, token)
        check(fresh["id"] != next_session["id"] and fresh["revision"] != next_session["revision"],
              "practice restarts against the newly published revision")
        exhausted_path = f"{route}/{fresh['id']}/answers"
        model.mode = "offline"
        calls = len(model.calls)
        data = {"turn": 1, "answer": "Ami kaj thamabo."}
        for _ in range(3):
            post(exhausted_path, data, token, 503)
        check(post(exhausted_path, data, token, 409)["code"] == "pilot_exhausted" and len(model.calls) == calls + 3,
              "repeated upstream failures cannot exceed the per-step call budget")
        model.mode = "valid"
        check(post(route, {"previousId": fresh["id"]}, token)["id"] != fresh["id"], "exhausted practice can explicitly restart")
        publish_new_revision(sql)
        post(route, {}, token)
        calls = len(model.calls)
        publish_new_revision(sql)
        check(post(route, {}, token, 429)["code"] == "pilot_daily_limit" and len(model.calls) == calls,
              "a sixth start on the same UTC day is rejected before contacting the model")
        if browser:
            previous_calls = len(model.calls)
            browser_account, _ = register(83, 50, verified=False)
            root = Path(__file__).resolve().parents[1]
            with browser_app(root) as web:
                subprocess.run(["node", "scripts/test-safety-pilot-web.cjs"], cwd=root,
                               env={**os.environ, "ELAKAR_WEB_URL": web, "ELAKAR_REAL_API_URL": base,
                                    "ELAKAR_PILOT_TEST_TOKEN": browser_account["token"]}, check=True)
            check(len(model.calls) == previous_calls + 6,
                  "an uninterrupted five-answer browser conversation uses exactly six model calls")

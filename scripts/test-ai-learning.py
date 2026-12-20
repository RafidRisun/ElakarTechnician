"""Disposable PostGIS integration for Course Studio PDF and AI quiz qualification."""
import io
import hashlib
import base64
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from functools import partial
from types import SimpleNamespace
from unittest.mock import patch
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

import httpx
import psycopg
from psycopg import sql
from PIL import Image
from pypdf import PdfReader, PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject, NumberObject
from uvicorn import Config, Server

root = Path(__file__).resolve().parents[1]
api = root / "backend/ElakarTechnician.Api"
api_dll = Path(os.environ.get("ELAKAR_TEST_API_DLL", api / "bin/Debug/net10.0/ElakarTechnician.Api.dll"))
sys.path.insert(0, str(root / "backend/ai-learning"))
from elakar_learning.api.app import create_app
from elakar_learning.application.retrieval import LessonRetrieval
from elakar_learning.bootstrap import build_service
from elakar_learning.config import Settings
from elakar_learning.domain import schemas
from elakar_learning.domain.operations import Busy, IndexPending, LeaseLost
from elakar_learning.infrastructure import pdf as sources
from elakar_learning.infrastructure.postgres.database import Database
from elakar_learning.infrastructure.postgres.vectors import VectorRepository
from elakar_learning.worker import run_worker


def check(condition, label):
    if not condition:
        raise AssertionError(label)
    print(f"PASS {label}", flush=True)


def port():
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        return listener.getsockname()[1]


def pdf(variant):
    writer = PdfWriter()
    page = writer.add_blank_page(600, 800)
    stream = DecodedStreamObject()
    text = f"{variant} training sample with five foundation topics and examples from the source."
    stream.set_data(b"BT /F1 11 Tf 30 760 Td " +
                    " ".join(f"({text} {number}) Tj 0 -16 Td" for number in range(10)).encode() + b" ET")
    page[NameObject("/Contents")] = writer._add_object(stream)
    page[NameObject("/Resources")] = DictionaryObject({
        NameObject("/Font"): DictionaryObject({NameObject("/F1"): DictionaryObject({
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        })})
    })
    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()


def large_book(variant, page_count, *, scan_size=0, scan_only=False):
    writer = PdfWriter()
    font = DictionaryObject({
        NameObject("/Type"): NameObject("/Font"), NameObject("/Subtype"): NameObject("/Type1"),
        NameObject("/BaseFont"): NameObject("/Helvetica"),
    })
    if scan_size:
        image = DecodedStreamObject()
        width = 4000
        height = (scan_size + width * 3 - 1) // (width * 3)
        image.update({
            NameObject("/Type"): NameObject("/XObject"), NameObject("/Subtype"): NameObject("/Image"),
            NameObject("/ColorSpace"): NameObject("/DeviceRGB"), NameObject("/BitsPerComponent"): NumberObject(8),
            NameObject("/Width"): NumberObject(width), NameObject("/Height"): NumberObject(height),
        })
        image.set_data(bytes(width * height * 3))
        picture = writer._add_object(image)
    phrase = f"{variant} describes a qualitative operating concept and how to identify the equipment. "
    for index in range(page_count):
        height = 2200 if index == 2 and not scan_only and scan_size else 800
        page = writer.add_blank_page(600, height)
        stream = DecodedStreamObject()
        resources = DictionaryObject({NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})})
        raw = b""
        if scan_size and (scan_only or index == 0):
            resources[NameObject("/XObject")] = DictionaryObject({NameObject("/SourceImage"): picture})
            raw = b"q 560 0 0 600 20 20 cm /SourceImage Do Q "
        if not scan_only:
            lines = [f"{phrase} Page {index + 1} example {line}." for line in range(18)]
            if index == 0 and scan_size:
                lines[0] = "Figure label for a conceptual comparison."
            if index == 1 and scan_size:
                lines = ["V = I x R"]
            if index == 2 and scan_size:
                lines = [f"{phrase} Long worksheet line {row}." for row in range(245)]
            raw += (f"BT /F1 8 Tf 20 {height - 40} Td "
                    + " ".join(f"({line}) Tj 0 -7 Td" for line in lines) + " ET").encode()
        stream.set_data(raw)
        page[NameObject("/Contents")] = writer._add_object(stream)
        page[NameObject("/Resources")] = resources
    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()


class FakeGemini:
    chat_name = "fixture-model"
    embed_name = "synthetic-integration"

    def __init__(self):
        self.calls = {"Draft": 0, "Questions": 0, "Grades": 0, "EvidenceNotes": 0}
        self.visual_calls = []
        self.quota_once = False
        self.fail_next_grade = False

    def embeddings(self, texts):
        return [[1.0] + [0.0] * 767 for _ in texts]

    def visual(self, _schema, _instructions, path, data):
        part = (len(PdfReader(path).pages), path.stat().st_size, data["originalPage"], data["region"])
        if self.quota_once and self.visual_calls:
            self.quota_once = False
            raise Busy(2)
        self.visual_calls.append(part)
        return {"concepts": "A qualitative diagram label.", "uncertain": False, "conflict": True, "mathematicalOnly": False}

    def structured(self, schema, _instructions, payload):
        self.calls[schema.__name__] += 1
        if schema is schemas.EvidenceNotes:
            choices = [source for evidence in payload for source in evidence.get("sources", [evidence])]
            source = max(choices, key=lambda item: item["page"])
            citation = {key: source[key] for key in ("documentId", "page")}
            return {"notes": [
                {"text": "A conceptual operating principle from the synthetic evidence. " * 6,
                 "sources": [citation]},
                {"text": "An essential purpose and identification detail from the selected passages. " * 6,
                 "sources": [citation]},
            ]}
        if schema is schemas.Draft:
            choices = [source for page in payload["pages"] for source in page.get("sources", [page])]
            source = max(choices, key=lambda item: item["page"])
            return {"sufficient": True, "notes": {"en": "Fixture review", "bn": "পরীক্ষার জন্য যাচাই"},
                    "lessons": [{"title": f"Foundation {number}", "titleBn": f"ভিত্তি {number}", "blocks": [{
                        "type": "paragraph", "text": "Read the source example.", "textBn": "উৎসের উদাহরণ পড়ুন।",
                        "sources": [{"documentId": source["documentId"], "page": source["page"]}],
                    }, *([{
                        "type": "table", "headers": ["Equipment", "Purpose"],
                        "headersBn": ["যন্ত্র", "কাজ"], "rows": [["Meter", "Identify a condition"]],
                        "rowsBn": [["মিটার", "অবস্থা শনাক্ত করা"]],
                        "sources": [{"documentId": source["documentId"], "page": source["page"]}],
                    }] if number == 2 else [])]} for number in range(1, 6)]}
        if schema is schemas.Questions:
            assert 1 <= len(payload["evidence"]) <= 2
            return {"questions": [{"text": {"en": f"Question {number}", "bn": f"প্রশ্ন {number}"},
                                    "objective": f"Objective {number}", "rubric": "Private fixture rubric", "evidence": [0]}
                                  for number in range(1, 6)]}
        if self.fail_next_grade:
            self.fail_next_grade = False
            raise TimeoutError
        return {"grades": [{"credit": not reply.startswith(("Contradiction", "Unrelated")),
                            "reason": {"en": "Fixture explanation", "bn": "পরীক্ষার ব্যাখ্যা"}, "block": 0}
                           for reply in payload["replies"]]}


def run(client, admin, env, data_dir, storage, model, web_port):
    def call(method, path, sender=client, status=200, **kwargs):
        response = sender.request(method, path, **kwargs)
        if response.status_code == 429 and status != 429 and not response.content:
            # The API IP window is shared by the synthetic admin and learner.
            time.sleep(61)
            response = sender.request(method, path, **kwargs)
        if response.status_code != status:
            raise AssertionError(f"{method} {path} expected {status}, got {response.status_code}: {response.text[:700]}")
        return response.json() if response.content else None

    admin_password = "Fixture-new-only!45"
    credentials = data_dir / "admin.json"
    command = ["dotnet", str(api_dll)]
    subprocess.run(command + ["--create-admin", "ai-fixture", "--credentials-file", str(credentials)],
                   cwd=api, env=env, capture_output=True, check=True)
    initial = json.loads(credentials.read_text())["password"]
    call("POST", "/admin/login", admin, json={"username": "ai-fixture", "password": initial})
    call("POST", "/admin/password", admin, json={"currentPassword": initial, "newPassword": admin_password})
    check(call("GET", "/admin/courses", admin) == [], "clean startup leaves the catalog empty")

    provider = {"name": "Synthetic Technician", "phone": "01700000024", "password": "Fixture-only!Technology234",
                "service": "Electrician", "area": "Dhaka", "latitude": 23.81, "longitude": 90.41,
                "presentAddress": "Fixture", "permanentAddress": "Fixture", "workshopAddress": "Fixture",
                "gender": "other", "dateOfBirth": "2000-02-29"}
    account = call("POST", "/auth/register", status=201, json=provider)
    client.headers["Authorization"] = "Bearer " + account["token"]
    call("GET", "/courses/safety", status=404)
    call("GET", "/safety-pilot", status=404)
    call("GET", "/admin/courses", status=401)
    check(True, "unpublished badges, retired practice and admin separation")

    badges = [("safety", "all"), *[("fundamental", trade) for trade in
                                   ("Electrician", "Fridge Mechanic", "AC Mechanic", "TV Mechanic")]]
    browser_only = "--browser-only" in sys.argv
    for badge, trade in (badges[:2] if browser_only else badges):
        id = f"{badge}-{trade.lower().replace(' ', '-')}"
        draft = call("POST", "/admin/courses", admin, status=201, json={"course": {
            "id": id, "badge": badge, "service": trade, "schemaVersion": 3, "title": trade,
            "titleBn": "পরীক্ষার ব্যাজ", "lessons": [], "quizzes": [],
        }})
        operation = str(uuid.uuid4())
        path = f"/admin/courses/{id}/pdf-imports"
        is_large = "--large-books" in sys.argv and badge == "safety"
        if is_large:
            files = [("whole-large.pdf", large_book("Large", 301, scan_size=50_100_000)),
                     ("whole-scanned.pdf", large_book("Scan", 298, scan_size=48_600_000, scan_only=True))]
            files.extend((f"Source-{i}.pdf", pdf(f"Source {i}")) for i in range(4))
            assert len(files[0][1]) > 50_000_000 and 48_600_000 < len(files[1][1]) < 50_000_000
            model.quota_once = True
        else:
            files = [(f"{label}.pdf", pdf(label)) for label in ("One", "Two")]
        upload_path = f"/admin/courses/{id}/pdf-uploads"
        approved = []
        for name, data in files:
            upload = str(uuid.uuid4())
            metadata = {"id": upload, "version": draft["version"], "name": name,
                        "edition": "Fixture edition", "permission": "Synthetic test only",
                        "size": len(data), "checksum": hashlib.sha256(data).hexdigest()}
            if not approved and badge == "safety":
                private = Path(env["AiLearning__SourceDirectory"])
                private.write_bytes(b"Simulated unavailable storage")
                call("POST", upload_path, admin, status=507, json=metadata)
                private.unlink()
            call("POST", upload_path, admin, json=metadata)
            call("POST", f"{upload_path}/{upload}/complete", admin, status=409)
            piece = f"{upload_path}/{upload}?offset=0"
            cursor = 0
            if not approved:
                call("PUT", piece, status=401, content=data[:12])
                call("PUT", piece, admin, content=data[:12])
                call("PUT", piece, admin, content=data[:12])
                rows = call("GET", upload_path, admin, params={"version": draft["version"]})
                assert next(row for row in rows if row["id"] == upload)["received"] == 12
                cursor = 12
            while cursor < len(data):
                reply = call("PUT", f"{upload_path}/{upload}?offset={cursor}", admin, content=data[cursor:cursor+1048576])
                cursor = reply["received"]
            completed = call("POST", f"{upload_path}/{upload}/complete", admin)
            assert completed["completed"] and completed["checksum"] == metadata["checksum"].upper()
            approved.append(upload)
        file_fields = {"operation": operation, "version": draft["version"], "uploads": approved}
        call("POST", path, admin, json=file_fields)
        call("POST", path, admin, json=file_fields)
        waited = False
        progress_mark = 0
        for _ in range(360 if is_large else 35):
            imported = call("GET", f"{path}/{operation}", admin)
            if imported["state"] == "ready":
                break
            if imported["state"] == "failed":
                raise AssertionError(f"PDF job failed: {imported['result']}")
            if is_large:
                processed = sum(item["processed"] for item in (imported.get("result") or {}).get("documents", []))
                if processed // 100 > progress_mark:
                    progress_mark = processed // 100
                    print(f"Large-book worker checkpointed {processed} pages", flush=True)
                with storage.connection() as db:
                    state = db.execute("SELECT result->>'stage' AS stage FROM ai.operations WHERE id=%s", (operation,)).fetchone()
                waited |= bool(state and state["stage"] == "quota_wait")
            time.sleep(1.5 if is_large else 1)
        else:
            raise AssertionError("PDF worker did not finish")
        documents = imported["result"]["documents"]
        source_id = documents[0]["id"]
        page_review = call("GET", f"{path}/{operation}/documents/{source_id}/pages", admin)
        assert page_review["pages"][0]["page"] == 1
        check(len(documents) == len(files) and len(imported["result"]["lessons"]) == 5,
              f"one five-lesson draft across {len(files)} PDFs for {badge}/{trade}")
        if is_large:
            assert all(doc["processed"] == doc["pageCount"] for doc in documents)
            assert sum(doc["pageCount"] for doc in documents) > 500
            assert documents[0]["pageCount"] == 301 and documents[1]["pageCount"] == 298
            assert page_review["pages"][1]["state"] == "excluded" and page_review["pages"][0]["warning"] == "vision_conflict"
            assert page_review["nextAfter"] == 20
            by_end = call("GET", f"{path}/{operation}/documents/{source_id}/pages", admin, params={"after": 300})
            assert by_end["pages"][0]["page"] == 301 and by_end["nextAfter"] is None
            assert imported["result"]["lessons"][0]["blocks"][0]["sources"][0]["page"] == 301
            with storage.connection() as db:
                local = db.execute("""
                    SELECT length(data->>'text') AS length FROM ai.book_pages WHERE checksum=%s AND page=3
                    """, (documents[0]["checksum"],)).fetchone()
                full_length = db.execute("""
                    SELECT sum(length(data->>'text')) AS length FROM ai.book_pages WHERE checksum=ANY(%s)
                    """, ([doc["checksum"] for doc in documents],)).fetchone()["length"]
            check(local["length"] > 20_000 and full_length > 500_000,
                  f"raw extraction keeps {local['length']} characters on one page and {full_length} across the import")
            assert model.calls["EvidenceNotes"] > 1 and waited
            assert len(model.visual_calls) == 4
            assert all(pages == 1 and size < 50_000_000 and page == 1 and region
                       for pages, size, page, region in model.visual_calls)
            check(True, "large books keep all pages, resume a quota-blocked region and cite original page 301")
        else:
            assert page_review["nextAfter"] is None
        call("POST", f"{path}/{operation}/apply", admin, status=409, json={"version": draft["version"] + 1})
        applied = call("POST", f"{path}/{operation}/apply", admin, json={"version": draft["version"]})
        check(all(quiz["questions"] == [] for quiz in applied["course"]["quizzes"]) and
              len(applied["course"]["quizzes"]) == 5, f"one generated quiz definition per lesson for {trade}")
        if badge == "safety":
            buffer = io.BytesIO()
            Image.new("RGB", (12, 12), "white").save(buffer, "PNG")
            image = call("POST", "/admin/images", admin, json={"base64": base64.b64encode(buffer.getvalue()).decode()})
            asset_path = image["src"]
            asset = client.base_url.copy_with(path=asset_path)
            assert client.get(asset).status_code == 404
            assert admin.get("/admin/images/" + asset_path.rsplit("/", 1)[1]).status_code == 200
            content = applied["course"]
            blocks = content["lessons"][4]["blocks"]
            blocks.append({**image, "type": "image", "alt": "Synthetic figure", "altBn": "পরীক্ষার চিত্র",
                           "sources": blocks[0]["sources"]})
            blocks[0]["textBn"] = "মান নির্ণয় করুন: ২ + ৩"
            call("PUT", f"/admin/courses/{id}", admin, status=400, json={"version": applied["version"], "course": content})
            blocks[0]["textBn"] = "উৎসের উদাহরণ পড়ুন।"
            sources_value = blocks[0]["sources"]
            blocks[0]["sources"] = [{**sources_value[0], "page": 999_999}]
            call("PUT", f"/admin/courses/{id}", admin, status=400, json={"version": applied["version"], "course": content})
            blocks[0]["sources"] = sources_value
            unreviewed = call("PUT", f"/admin/courses/{id}", admin, json={"version": applied["version"], "course": content})
            call("POST", f"/admin/courses/{id}/publish", admin, status=400, json={"version": unreviewed["version"]})
            blocks[-1]["conceptReviewed"] = True
            applied = call("PUT", f"/admin/courses/{id}", admin, json={"version": unreviewed["version"], "course": content})
        call("POST", f"/admin/courses/{id}/publish", admin, json={"version": applied["version"]})
        if badge == "safety":
            check(client.get(asset).status_code == 200, "uploaded media is private in draft and available in publication")

    with storage.connection() as db:
        matches = db.execute("""
            SELECT count(*) AS total FROM current_lesson_indexes i
            JOIN ai_learning_work w ON w.course_id=i.course_id AND w.kind='index' AND w.payload=i.payload
            """).fetchone()
        check(matches["total"] == (2 if browser_only else 5),
              "backfill uses the same approved lesson payload as publication")

    course = call("GET", "/courses/safety")
    rev = course["revision"]
    check(course["schemaVersion"] == 3 and course["questionCount"] == 25 and course["passScore"] == 4 and
          call("GET", "/courses/fundamental")["id"] == "fundamental-electrician",
          "provider sees shared safety and their trade with the fixed thresholds")
    check(model.calls["Draft"] == (2 if browser_only else 5), "repeated imports reuse durable operation IDs")
    if browser_only:
        run_browser(client, call, provider, rev, admin_password, data_dir, web_port)
        return
    start = {"revision": rev, "requestId": str(uuid.uuid4())}
    path = "/courses/safety/quizzes/lesson-1-quiz/conversation"
    call("POST", path, status=409, json=start)
    call("POST", "/courses/safety/lessons/1", params={"revision": rev}, status=409)
    call("POST", "/courses/safety/lessons/0", params={"revision": rev})
    call("POST", "/courses/safety/quizzes/lesson-1-quiz", status=409, json={"revision": rev, "answers": [0] * 5})

    def attempt(index, replies, fail_once=False, race=False):
        path = f"/courses/safety/quizzes/lesson-{index + 1}-quiz/conversation"
        call("POST", f"/courses/safety/lessons/{index}", params={"revision": rev})
        request = {"revision": rev, "requestId": str(uuid.uuid4())}
        before = model.calls.copy()
        if race:
            with ThreadPoolExecutor(max_workers=2) as pool:
                responses = list(pool.map(lambda _: client.post(path, json=request), range(2)))
            check(all(item.status_code in (200, 409) for item in responses), "two devices race safely on the same start")
        opened = call("POST", path, json=request)
        check(len(opened["turns"]) == 1 and "rubric" not in json.dumps(opened) and opened["grades"] is None,
              "only the current question and no rubric are returned")
        session = opened["id"]
        if index == 0:
            invalid = {"revision": rev, "requestId": str(uuid.uuid4()), "position": 0, "reply": "contact: 01700000012"}
            call("POST", f"{path}/{session}/reply", status=400, json=invalid)
        for position, reply in enumerate(replies):
            answer = {"revision": rev, "requestId": str(uuid.uuid4()), "position": position, "reply": reply}
            if fail_once and position == 4:
                model.fail_next_grade = True
                call("POST", f"{path}/{session}/reply", status=503, json=answer)
                snapshot = call("GET", path, params={"revision": rev})["session"]
                check(snapshot["stage"] == "grading" and snapshot["turns"][-1]["answer"] == reply,
                      "failed grading leaves the fifth answer saved and recoverable")
                result = call("POST", f"{path}/{session}/resume", json=request)
            else:
                result = call("POST", f"{path}/{session}/reply", json=answer)
            replay = call("POST", f"{path}/{session}/reply", json=answer)
            assert replay == result
            assert len(result["turns"]) == min(position + 2, 5)
        check(model.calls["Questions"] - before["Questions"] == 1 and
              model.calls["Grades"] - before["Grades"] == (2 if fail_once else 1),
              "one generation and one grading invocation in the normal path")
        return result["attempt"]

    good = ["Correct answer", "Thanda kom beshi kore", "প্রাসঙ্গিক উত্তর", "Close enough", "Contradiction: no"]
    bad = ["Correct answer", "Thanda kom beshi kore", "প্রাসঙ্গিক উত্তর", "Unrelated", "Contradiction: no"]
    failure = attempt(0, bad, race=True)
    check(failure["score"] == 3 and not failure["passed"] and call("GET", "/courses/safety")["completed"] == 0,
          "3/5 requires rereading only the current lesson")
    passed = attempt(0, good, fail_once=True)
    check(passed["score"] == 4 and passed["passed"] and not passed["qualifiesBadge"], "4/5 passes despite one contradiction")
    call("POST", f"/attempts/{passed['id']}/invoice", status=409)
    for index in range(1, 5):
        passed = attempt(index, good)
        assert passed["qualifiesBadge"] == (index == 4)
    invoice = call("POST", f"/attempts/{passed['id']}/invoice")
    check(invoice["amountBdt"] == 200 and not invoice["enabled"] and
          call("POST", f"/attempts/{passed['id']}/invoice")["reference"] == invoice["reference"],
          "the fifth separate pass enables one non-expiring BDT 200 invoice")
    enabled = call("PUT", f"/admin/providers/{account['profile']['id']}/badges/safety", admin,
                   json={"reference": invoice["reference"], "enabled": True, "version": invoice["version"]})
    check(enabled["enabled"] and "safety" in call("GET", "/me")["badges"], "manual admin review activates the earned badge")
    if "--browser" in sys.argv:
        run_browser(client, call, provider, rev, admin_password, data_dir, web_port)


def run_browser(client, call, provider, rev, admin_password, data_dir, web_port):
    browser_account = call("POST", "/auth/register", status=201, json={**provider, "phone": "01700000025"})
    client.headers["Authorization"] = "Bearer " + browser_account["token"]
    call("POST", "/courses/safety/lessons/0", params={"revision": rev})
    native_admin = call("POST", "/admin/login", json={"username": "ai-fixture", "password": admin_password})
    browser_check(client.base_url, native_admin["token"], browser_account["token"], data_dir, web_port)


class ExportHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path, _, query = self.path.partition("?")
        self.path = path
        if path.startswith("/admin/courses/"):
            self.path = "/admin/courses/[id].html"
        elif "." not in path.rsplit("/", 1)[-1] and (Path(self.directory) / (path.lstrip("/") + ".html")).is_file():
            self.path = path + ".html"
        if query:
            self.path += "?" + query
        return super().do_GET()

    def log_message(self, *_args):
        pass


def browser_check(api_url, admin, provider, data_dir, web_port):
    export = Path(os.environ.get("ELAKAR_AI_WEB_EXPORT", root / ".local/ai-learning-web"))
    if not (export / "quiz.html").is_file():
        raise RuntimeError("Export the Expo web app before the browser test")
    source = data_dir / "synthetic.pdf"
    source.write_bytes(pdf("Browser"))
    with ThreadingHTTPServer(("127.0.0.1", web_port),
                             partial(ExportHandler, directory=export)) as web:
        threading.Thread(target=web.serve_forever, daemon=True).start()
        try:
            subprocess.run(["node", str(root / "scripts/test-ai-learning-web.cjs")], cwd=root, check=True,
                           env={**os.environ, "ELAKAR_AI_WEB": f"http://127.0.0.1:{web.server_port}",
                                "ELAKAR_AI_API": str(api_url).rstrip("/").removesuffix("/api"),
                                "ELAKAR_AI_ADMIN": admin, "ELAKAR_AI_PROVIDER": provider,
                                "ELAKAR_AI_FIXTURE_PDF": str(source)})
        finally:
            web.shutdown()


def vector_check(operations, storage):
    """Exercise both translations, the lesson boundary and the 24-block search."""
    model = SimpleNamespace(embed_name="offline-768", embeddings=lambda texts: [
        [1.0, 10.0 if "unrelated" in text else 0.0] + [0.0] * 766 for text in texts])
    blocks = [{"text": "unrelated" if i == 0 else "label", "textBn": "unrelated" if i == 0 else "বাংলা",
               "sources": [{"documentId": "offline", "page": 1}]} for i in range(25)]
    scope = {"badge": "offline", "revision": "v1"}
    retrieval = LessonRetrieval(model, VectorRepository(storage), operations, enabled=True)
    operation_id = uuid.uuid4()
    operations.register(operation_id, "index", {**scope, "lessons": [
        {"id": "a", "blocks": blocks}, {"id": "b", "blocks": [blocks[1]]}]})
    job = operations.claim()
    assert job["id"] == operation_id
    try:
        result = retrieval.index(job)
        assert result["chunks"] == 52
        evidence = [{"index": i, "block": block} for i, block in enumerate(blocks)]
        payload = {**scope, "lesson": "a", "title": "label", "titleBn": "বাংলা", "evidence": evidence}
        assert retrieval.retrieve(payload) == evidence[1:]
        # The index must also rank short lessons and never fall back to raw
        # evidence on a revision mismatch, stale block or failed reindex.
        for change in ({"revision": "v2"}, {"lesson": "other"}, {"badge": "other"},
                       {"evidence": [{"index": i, "block": {}} for i in range(25)]}):
            try:
                retrieval.retrieve({**payload, **change})
            except IndexPending:
                continue
            raise AssertionError("unexpected evidence fallback")
        with patch.object(model, "embeddings", return_value=[[float("nan")] * 768]):
            try:
                retrieval.index(job)
            except ValueError:
                pass
            else:
                raise AssertionError("invalid embeddings accepted")
        assert retrieval.retrieve(payload) == evidence[1:]
        check(True, "pgvector ranks short bilingual lessons, rejects stale evidence and survives failed reindexing")
    finally:
        operations.finish(job, "ready", {"status": "indexed"})


def main():
    (root / ".local").mkdir(exist_ok=True)
    password = os.environ.get("ELAKAR_TEST_DB_PASSWORD") or (root / ".local/db-password.txt").read_text().strip()
    pg_port = int(os.environ.get("ELAKAR_TEST_DB_PORT", 55432))
    database = f"elakar_ai_{uuid.uuid4().hex[:12]}"
    conn = {"host": "127.0.0.1", "port": pg_port, "user": "elakar", "password": password}
    with psycopg.connect(**conn, dbname="postgres", autocommit=True) as admin_db:
        admin_db.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(database)))
        private_port, api_port, web_port = port(), port(), port()
        worker = None
        process = None
        server = None
        try:
            with tempfile.TemporaryDirectory(dir=root / ".local", prefix="ai-learning-") as temporary:
                sources_dir = Path(temporary) / "private-sources"
                web_root = Path(temporary) / "web"
                web_root.mkdir()
                settings = Settings(
                    database_url=psycopg.conninfo.make_conninfo(dbname=database, **conn),
                    service_token=uuid.uuid4().hex, source_directory=sources_dir,
                    daily_limit=120, minute_limit=120, assessments=True)
                storage = Database(settings.database_url)
                model = FakeGemini()
                service = build_service(settings, model=model)
                app = create_app(service, settings.service_token)
                origin = f"http://127.0.0.1:{api_port}"
                env = {**os.environ, "ConnectionStrings__Database":
                       f"Host=127.0.0.1;Port={pg_port};Database={database};Username=elakar;Password={password}",
                       "Urls": origin, "AspNetCore__Environment": "Production", "ASPNETCORE_WEBROOT": str(web_root), "AiLearning__SourceDirectory": str(sources_dir),
                       "Database__MigrateOnStartup": "true", "Sms__Enabled": "false", "Badges__PaymentMode": "manual",
                       "Cors__Origins__0": origin, "Cors__Origins__1": f"http://127.0.0.1:{web_port}",
                       "AiLearning__AssessmentsEnabled": "true",
                       "AiLearning__Url": f"http://127.0.0.1:{private_port}",
                       "AiLearning__ServiceToken": settings.service_token}
                server = Server(Config(app, host="127.0.0.1", port=private_port, access_log=False, log_level="warning"))
                threading.Thread(target=server.run, daemon=True).start()
                stop = threading.Event()

                worker = threading.Thread(target=run_worker, args=(service,),
                                          kwargs={"stop": stop, "interval": .5}, daemon=True)
                flavor = "large" if "--large-books" in sys.argv else "web" if "--browser" in sys.argv or "--browser-only" in sys.argv else "api"
                log_path = root / f".local/ai-learning-{flavor}.log"
                with log_path.open("w", encoding="utf8") as log:
                    process = subprocess.Popen(["dotnet", str(api_dll)],
                                               env=env, cwd=api, stdout=log, stderr=log)
                    with httpx.Client(base_url=origin + "/api", headers={"X-Elakar-Client": "native"}, timeout=35) as client, \
                            httpx.Client(base_url=origin + "/api", headers={"X-Elakar-Client": "web", "Origin": origin}, timeout=35) as admin:
                        for _ in range(200):
                            if process.poll() is not None:
                                raise RuntimeError(f"The API exited. Inspect {log_path}")
                            try:
                                if client.get("/health").status_code == 200:
                                    break
                            except httpx.TransportError:
                                pass
                            time.sleep(.1)
                        else:
                            raise TimeoutError("Waiting for local API")
                        assert not service.health()["worker"]
                        vector_check(service.operations, storage)
                        worker.start()
                        try:
                            if "--large-books" in sys.argv:
                                mock = ("বাংলা পরীক্ষার পাঠ। এখানে যন্ত্রের পরিচয় ও কাজ নিয়ে আলোচনা আছে। " * 4, 85)
                                read_page = sources.read_page
                                visits = {}
                                interrupted = False

                                def interrupt_one_page(reader, render, index, executable):
                                    nonlocal interrupted
                                    key = (str(reader.stream.name), index)
                                    visits[key] = visits.get(key, 0) + 1
                                    if index == 3 and not interrupted:
                                        interrupted = True
                                        with storage.connection() as db:
                                            db.execute("""
                                                UPDATE ai.operations SET lease_until=now()-interval '1 minute',
                                                    created_at=now()-interval '45 minutes' WHERE kind='import' AND state='working'
                                                """)
                                        raise LeaseLost
                                    return read_page(reader, render, index, executable)

                                validate = sources.valid_part

                                def simulate_oversized_page(path, budget):
                                    # Force a split even when rendering removes the oversized hidden resources.
                                    return path.name != "region-1.pdf" and validate(path, budget)

                                with (patch.object(sources, "valid_part", simulate_oversized_page),
                                      patch.object(sources, "ocr_page", return_value=mock),
                                      patch.object(sources, "read_page", side_effect=interrupt_one_page)):
                                    run(client, admin, env, Path(temporary), storage, model, web_port)
                                check(interrupted and sorted(visits.values()).count(2) == 1 and max(visits.values()) == 2,
                                      "an expired lease resumes the pending page without repeating completed local OCR")
                            else:
                                run(client, admin, env, Path(temporary), storage, model, web_port)
                        finally:
                            stop.set()
                            worker.join(timeout=20)
        finally:
            if worker and worker.is_alive():
                stop.set()
                worker.join(timeout=5)
            if server:
                server.should_exit = True
            if process:
                process.terminate()
                process.wait(10)
            admin_db.execute(sql.SQL("DROP DATABASE {} WITH (FORCE)").format(sql.Identifier(database)))


if __name__ == "__main__":
    main()

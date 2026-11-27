"""Disposable real API/database for the modular learning browser journey."""
import json
import os
import shutil
from pathlib import Path
import subprocess
import sys
import time
import urllib.request
import uuid

# Bridge an already running web app to a disposable real API/database. Requires local
# PostgreSQL/PostGIS, a built API, Node/Playwright and the chosen browser to be installed.
root = Path(__file__).resolve().parents[1]
api_dir = root / 'backend/ElakarTechnician.Api'
pgbin = root / '.local/pgsql/bin'
database = 'elakar_learning_browser_' + uuid.uuid4().hex[:10]
content = root / '.local' / (database + '.json')
password = (root / '.local/db-password.txt').read_text().strip()
database_port = os.environ.get('ELAKAR_TEST_DB_PORT', '55432')
env = {**os.environ, 'PGPASSWORD': password}
dll = os.environ.get('ELAKAR_TEST_API_DLL', str(api_dir / 'bin/Debug/net10.0/ElakarTechnician.Api.dll'))
node = os.environ.get('ELAKAR_NODE') or shutil.which('node')
if not node:
    raise RuntimeError('Node is unavailable. Put a supported Node runtime on PATH or set ELAKAR_NODE.')
# Tiny bilingual courses make ordered/combined-quiz assertions independent of shipping lessons.
question = {'questionText': 'Choose a fixture option', 'questionBn': 'পরীক্ষার একটি উত্তর বাছুন',
            'options': ['0', '1', '2', '3'], 'optionsBn': ['০', '১', '২', '৩'], 'answer': 0}
course = {'schemaVersion': 2, 'id': 'browser-fixture', 'badge': 'fundamental', 'service': 'Electrician',
          'title': 'Disposable course fixture', 'titleBn': 'অস্থায়ী পরীক্ষার পাঠ',
          'lessons': [{'id': f'lesson-{i}', 'title': f'Lesson {i}', 'titleBn': f'পাঠ {i}',
                       'blocks': [{'type': 'paragraph', 'text': 'Read the test lesson.', 'textBn': 'পরীক্ষার পাঠটি পড়ুন।'}]} for i in range(1, 5)],
          'quizzes': []}
for name, ids, bank_size, draw_size in [('first', ['lesson-1'], 30, 5),
                                        ('combined', ['lesson-2', 'lesson-3'], 11, 7),
                                        ('last', ['lesson-4'], 5, None)]:
    group = {'id': name, 'title': name, 'titleBn': 'পরীক্ষার কুইজ', 'lessonIds': ids,
             'questions': [{**question, 'questionText': f'Fixture question {i + 1}',
                            'questionBn': f'পরীক্ষার প্রশ্ন {i + 1}'} for i in range(bank_size)]}
    if draw_size is not None:
        group['attemptSize'] = draw_size
    course['quizzes'].append(group)
# Legacy mode uses the older whole-course quiz browser journey on its separate API port.
legacy = '--legacy' in sys.argv
port = 5099 if legacy else 5101
if legacy:
    course = {'badge': 'fundamental', 'service': 'Electrician', 'title': 'Legacy fixture', 'titleBn': 'আগের পরীক্ষার পাঠ',
              'lessons': [{'title': 'Legacy lesson', 'titleBn': 'আগের পাঠ', 'body': 'Read this lesson.', 'bodyBn': 'এই পাঠটি পড়ুন।'} for _ in range(2)],
              'questions': [question for _ in range(10)]}


# Credentials stay in the child environment; SQL targets only explicitly named fixture databases.
def sql(query, db='postgres'):
    subprocess.run([str(pgbin / 'psql.exe'), '-h', '127.0.0.1', '-p', database_port, '-U', 'elakar', '-d', db,
                    '-v', 'ON_ERROR_STOP=1', '-Atc', query], env=env, capture_output=True, check=True)


server = None
created = False
try:
    sql('CREATE DATABASE "' + database + '"')
    created = True
    content.write_text(json.dumps([course], ensure_ascii=False), encoding='utf-8')
    log_path = root / '.local/course-implementation/browser-api.log'
    log_path.parent.mkdir(parents=True, exist_ok=True)
    with log_path.open('w') as log:
        server = subprocess.Popen(['dotnet', str(dll)], cwd=api_dir, env={**env,
            'Database__MigrateOnStartup': 'true',
            'ConnectionStrings__Database': f'Host=127.0.0.1;Port={database_port};Database={database};Username=elakar;Password={password}',
            'Badges__PaymentMode': 'demo',
            'Cors__Origins__0': os.environ.get('ELAKAR_WEB_URL', 'http://localhost:8082'),
            'ContentPath': str(content), 'Urls': f'http://127.0.0.1:{port}', 'Geocoding__Enabled': 'false'},
            stdout=log, stderr=log, creationflags=subprocess.CREATE_NO_WINDOW)
        # Do not launch the browser test until this owned API has actually become healthy.
        for _ in range(150):
            if server.poll() is not None:
                raise RuntimeError('Fixture API stopped; see browser-api.log')
            try:
                with urllib.request.urlopen(f'http://127.0.0.1:{port}/api/health', timeout=2):
                    break
            except (OSError, TimeoutError):
                time.sleep(.1)
        else:
            raise TimeoutError('Fixture API startup')
        # Forward the fixture address; the browser helper redirects app API requests there.
        subprocess.run([str(node), 'scripts/test-learning-web.cjs' if legacy else 'scripts/test-modular-learning-web.cjs'], cwd=root,
                       env={**os.environ, 'ELAKAR_WEB_URL': os.environ.get('ELAKAR_WEB_URL', 'http://localhost:8082'),
                            'ELAKAR_REAL_API_URL': f'http://127.0.0.1:{port}/api'}, check=True)
# Even browser/assertion failures release the owned API, fresh database and temporary catalog.
finally:
    if server:
        server.terminate()
        server.wait(timeout=15)
    if created:
        sql('DROP DATABASE "' + database + '" WITH (FORCE)')
    content.unlink(missing_ok=True)

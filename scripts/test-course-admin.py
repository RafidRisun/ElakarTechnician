"""Real old-to-new catalog migration and administration on one disposable database."""
from pathlib import Path
import argparse, base64, copy, json, os, struct, subprocess, time, urllib.error, urllib.request, uuid, zlib
from concurrent.futures import ThreadPoolExecutor

# Requires PostgreSQL/PostGIS, the current built API, and optionally a preserved pre-migration
# DLL. All admin/provider records live in generated databases; local credentials are transient.
root = Path(__file__).resolve().parents[1]
api_dir = root / 'backend/ElakarTechnician.Api'
work = root / '.local/course-admin'
work.mkdir(parents=True, exist_ok=True)
password = (root / '.local/db-password.txt').read_text().strip()
database_port = os.environ.get('ELAKAR_TEST_DB_PORT', '55432')
database = 'elakar_admin_test_' + uuid.uuid4().hex[:12]
env = {**os.environ, 'PGPASSWORD': password,
       'ConnectionStrings__Database': f'Host=127.0.0.1;Port={database_port};Database={database};Username=elakar;Password={password}',
       'Database__MigrateOnStartup': 'true', 'Cors__Origins__0': 'http://localhost:8082',
       'Geocoding__Enabled': 'false', 'Badges__PaymentMode': 'demo'}
new_dll = Path(os.environ.get('ELAKAR_TEST_API_DLL', str(api_dir / 'bin/Debug/net10.0/ElakarTechnician.Api.dll')))
baseline_dll = work / 'pre-migration-api/ElakarTechnician.Api.dll'
old_dll = Path(os.environ.get('ELAKAR_OLD_API_DLL', str(baseline_dll if baseline_dll.exists() else new_dll)))
source_path = api_dir / 'Content/courses.json'
shipping_catalog = json.loads(source_path.read_text(encoding='utf-8-sig'))
# The preserved pre-migration binary understands only the original fixed groups.
# Reconstruct that archive from the retained original questions for its migration checks.
catalog = copy.deepcopy(shipping_catalog)
for course in catalog:
    for group in course['quizzes']:
        if 'attemptSize' in group:
            group['questions'] = group['questions'][:group.pop('attemptSize')]
test_source = work / (database + '.json')
credentials = work / (database + '-credentials.txt')
base = ''
server = None
log = None
checks = 0
uploaded = []

def check(value, label):
    global checks
    if not value:
        raise AssertionError(label)
    checks += 1
    print('PASS ' + label, flush=True)

def sql(query, db=database):
    result = subprocess.run([str(root / '.local/pgsql/bin/psql.exe'), '-h', '127.0.0.1', '-p', database_port, '-U', 'elakar',
                             '-d', db, '-v', 'ON_ERROR_STOP=1', '-Atc', query], env=env, capture_output=True, text=True, check=True)
    return result.stdout.strip()

# Native bearer requests are the default; selected calls override headers to test browser cookies
# and origin checks. Expected failure statuses are first-class assertions, not transport errors.
def request(path, method='GET', body=None, token=None, status=200, headers=None):
    h = {'Content-Type': 'application/json', 'X-Elakar-Client': 'native'}
    if token:
        h['Authorization'] = 'Bearer ' + token
    h.update(headers or {})
    r = urllib.request.Request(base + path, method=method, headers=h,
                               data=json.dumps(body).encode() if body is not None else None)
    try:
        response = urllib.request.urlopen(r, timeout=30)
    except urllib.error.HTTPError as error:
        response = error
    raw = response.read()
    data = json.loads(raw) if raw else None
    if response.status not in (status if isinstance(status, tuple) else (status,)):
        raise AssertionError(f'{method} {path}: expected {status}, got {response.status}: {data}')
    return data, response.headers

def get(path, token=None, status=200):
    return request(path, token=token, status=status)[0]

def post(path, body, token=None, status=200):
    return request(path, 'POST', body, token, status)[0]

# Start the selected old/new API against the same fixture database to compare migration behavior.
# Fail immediately on process exit and wait for health before issuing workflow requests.
def start(dll, port):
    global base, server, log
    base = f'http://127.0.0.1:{port}/api'
    log = (work / ('api-' + str(port) + '.log')).open('a', encoding='utf-8')
    server = subprocess.Popen(['dotnet', str(dll)], cwd=api_dir,
        env={**env, 'ContentPath': str(test_source), 'Urls': f'http://127.0.0.1:{port}'},
        stdout=log, stderr=log, creationflags=subprocess.CREATE_NO_WINDOW)
    for _ in range(180):
        if server.poll() is not None:
            raise RuntimeError('Fixture API stopped; inspect ' + str(log.name))
        try:
            if get('/health')['status'] == 'ok':
                return
        except (OSError, ConnectionError):
            pass
        time.sleep(.1)
    raise TimeoutError('Fixture API startup')

# Only this fixture's recorded server and log are closed; the shared PostgreSQL cluster remains.
def stop():
    global server, log
    if server:
        if server.poll() is None:
            server.terminate()
        server.wait(timeout=20)
        server = None
    if log:
        log.close()
        log = None

# Order-independent row digests plus counts detect unintended learner-data changes on migration.
def records():
    result = {}
    for table in ['providers', 'sessions', 'lesson_progress', 'quiz_attempts', 'quiz_group_passes', 'earned_badges']:
        # Compare every pre-existing field, even if the old installation predates migration 009.
        row = "(to_jsonb(t) - 'phone_verified_at')::text" if table == 'providers' else 'row_to_json(t)::text'
        result[table] = sql(f"SELECT coalesce(md5(string_agg({row},E'\\n' ORDER BY {row})),''),count(*) FROM {table} t")
    return result

def register(service, number):
    return post('/auth/register', {'name': 'Admin migration fixture', 'phone': '01700770' + str(number).zfill(3),
        'password': 'Migration-fixture-only!234', 'service': service, 'area': 'Disposable fixture area',
        'latitude': 23.81, 'longitude': 90.41, 'presentAddress': 'Fixture present', 'permanentAddress': 'Fixture permanent',
        'gender': 'other', 'dateOfBirth': '2000-02-29'}, status=201)

# Source answer keys stay inside this test harness; learner payloads are checked separately.
def pass_group(course, group, token):
    public = get('/courses/' + course['badge'], token)
    boundary = next(i for i, lesson in enumerate(course['lessons']) if lesson['id'] == group['lessonIds'][-1])
    for index in range(public['completed'], boundary + 1):
        post('/courses/' + course['badge'] + '/lessons/' + str(index) + '?revision=' + public['revision'], {}, token)
    path = '/courses/' + course['badge'] + '/quizzes/' + group['id']
    payload = {'revision': public['revision']}
    questions = group['questions']
    if group.get('attemptSize'):
        draw = post(path + '/draw?revision=' + public['revision'], {}, token)
        source = {q['questionText']: q for q in questions}
        questions = [source[q['questionText']] for q in draw['questions']]
        payload['drawId'] = draw['id']
    return post(path, {**payload, 'answers': [q['answer'] for q in questions]}, token)

# Read the generated one-time password from its local file without printing the secret itself.
def secret_from_file():
    text = credentials.read_text(encoding='utf-8-sig')
    # Accept a JSON credential object or a human-readable labelled file.
    try:
        data = json.loads(text)
        return data['password']
    except (ValueError, KeyError):
        for line in text.splitlines():
            if line.lower().startswith(('password:', 'initial password:', 'temporary password:')):
                return line.split(':', 1)[1].strip()
    raise AssertionError('Bootstrap credential file must label its generated password')

def has_answer(value):
    return isinstance(value, dict) and ('answer' in value or any(has_answer(v) for v in value.values())) or isinstance(value, list) and any(has_answer(v) for v in value)

# Phases cover migration preservation, separate admin security, draft/publication concurrency,
# image validation, restart durability and one-time import behavior, then optional browser edits.
def run(browser=False):
    global base
    created = False
    extra_databases = []
    try:
        sql('CREATE DATABASE "' + database + '"', 'postgres')
        created = True
        test_source.write_text(json.dumps(catalog, ensure_ascii=False), encoding='utf-8')
        start(old_dll, 5103)
        accounts = {service: register(service, i + 1) for i, service in enumerate(['Electrician', 'Fridge Mechanic', 'AC Mechanic', 'TV Mechanic'])}
        before = {}
        for service, account in accounts.items():
            c = get('/courses/fundamental', account['token'])
            before[c['id']] = c['revision']
        safety = get('/courses/safety', accounts['Electrician']['token'])
        before[safety['id']] = safety['revision']
        electrician = next(c for c in catalog if c['id'] == 'fundamental-electrician')
        pass_group(electrician, electrician['quizzes'][0], accounts['Electrician']['token'])
        safety_source = next(c for c in catalog if c['id'] == 'common-safety')
        final = None
        for group in safety_source['quizzes']:
            final = pass_group(safety_source, group, accounts['Electrician']['token'])
        post('/attempts/' + final['id'] + '/pay-demo', {'confirmSimulation': True}, accounts['Electrician']['token'])
        original_records = records()
        stop()

        # Replay the same records with the new build; revisions and learner rows must survive.
        start(new_dll, 5102)
        check(get('/health')['courseCount'] == 5, 'all five source courses imported into database')
        after = {}
        for account in accounts.values():
            c = get('/courses/fundamental', account['token'])
            after[c['id']] = c['revision']
            check(not has_answer(c), 'learner payload keeps quiz answers private')
        c = get('/courses/safety', accounts['Electrician']['token'])
        after[c['id']] = c['revision']
        check(before == after, 'all five published revision hashes are identical after migration')
        check(records() == original_records, 'provider/session/progress/attempt/pass/award record hashes unchanged')
        check(sql('SELECT count(*) FROM providers WHERE phone_verified_at IS NOT NULL') == '0',
              'migration leaves real phone verification pending on historical accounts')
        current = get('/courses/fundamental', accounts['Electrician']['token'])
        check(current['completed'] == 1 and len(current['passedQuizIds']) == 1, 'existing reviewed lesson and passed group remain complete')
        check(get('/me', accounts['Electrician']['token'])['badges'] == ['safety'], 'existing badge award remains earned')

        # Admin bootstrap/login has a separate identity and requires initial password rotation.
        get('/admin/session', status=401)
        get('/admin/courses', accounts['Electrician']['token'], status=401)
        check(True, 'anonymous and provider identities cannot access administration')
        result = subprocess.run(['dotnet', str(new_dll), '--create-admin', 'editor', '--credentials-file', str(credentials)],
                                cwd=api_dir, env={**env, 'ContentPath': str(test_source)}, capture_output=True, text=True)
        if result.returncode:
            raise AssertionError('Admin bootstrap failed: ' + result.stderr)
        first_password = secret_from_file()
        check(first_password not in result.stdout and len(first_password) >= 16, 'bootstrap generates a strong initial password without printing it')
        user, headers = request('/admin/login', 'POST', {'username': 'editor', 'password': first_password})
        token = user.get('token')
        check(bool(token) and user['mustChangePassword'], 'separate admin login requires initial password change')
        check(set(user) == {'id','username','mustChangePassword','token'}, 'named admin session retains its exact JSON fields')
        cookie = headers.get('Set-Cookie', '')
        # Native/test requests receive a token; web requests receive the scoped cookie.
        _, web_headers = request('/admin/login', 'POST', {'username': 'editor', 'password': first_password},
                                headers={'X-Elakar-Client': 'web', 'Origin': 'http://localhost:8082'})
        check('elakar_admin_session=' in web_headers.get('Set-Cookie', '') and 'httponly' in web_headers.get('Set-Cookie', '').lower(), 'web admin cookie is separate and HttpOnly')
        check('/api/admin' in web_headers.get('Set-Cookie', ''), 'admin cookie is scoped to its own API')
        post('/admin/courses', {'course': {}}, token, status=403)
        changed = post('/admin/password', {'currentPassword': first_password, 'newPassword': 'Admin-UI-test-only!234'}, token)
        old_token = token
        token = changed.get('token')
        if not token:
            token = post('/admin/login', {'username': 'editor', 'password': 'Admin-UI-test-only!234'})['token']
        get('/admin/session', old_token, status=401)
        check(not get('/admin/session', token)['mustChangePassword'], 'password rotation revokes old sessions and unlocks authoring')
        get('/me', token, status=401)
        check(True, 'admin token cannot act as a provider')
        post('/admin/login', {'username': 'editor', 'password': first_password}, status=401)
        # Race password rotation against login to ensure old credentials cannot leave a valid session.
        with ThreadPoolExecutor(max_workers=2) as pool:
            rotation = pool.submit(post, '/admin/password', {'currentPassword': 'Admin-UI-test-only!234', 'newPassword': 'Admin-race-final!234'}, token)
            racing_login = pool.submit(post, '/admin/login', {'username': 'editor', 'password': 'Admin-UI-test-only!234'}, None, (200, 401))
            rotated = rotation.result()
            login_result = racing_login.result()
        if login_result.get('token'):
            get('/admin/session', login_result['token'], status=401)
        rotated_token = rotated.get('token') or post('/admin/login', {'username': 'editor', 'password': 'Admin-race-final!234'})['token']
        token = post('/admin/password', {'currentPassword': 'Admin-race-final!234', 'newPassword': 'Admin-UI-test-only!234'}, rotated_token)['token']
        check(True, 'concurrent password rotation cannot leave an old-password login session usable')
        _, bad_headers = request('/admin/logout', 'POST', {}, token, status=403,
                                headers={'X-Elakar-Client': 'web', 'Origin': 'https://invalid.example'})
        check(True, 'admin mutations keep origin protection')

        # Draft edits remain private until validated publication; version checks reject stale writers.
        summaries = get('/admin/courses', token)
        check(len(summaries) == 5, 'admin lists imported course drafts')
        imported = get('/admin/courses/common-safety', token)
        check(set(imported) == {'course','version','publishedRevision','dirty'} and set(summaries[0]) == {
            'id','badge','service','title','titleBn','lessonCount','quizCount','version','publishedRevision','dirty'},
            'named draft detail and summary contracts retain their exact JSON fields')
        check(imported['publishedRevision'] == before['common-safety'] and not imported['dirty'], 'imported draft equals unchanged published content')
        check(has_answer(imported['course']), 'only authenticated admin editor receives answer keys')
        republished = post('/admin/courses/common-safety/publish', {'version': imported['version']}, token)
        check(republished['publishedRevision'] == before['common-safety'], 'unchanged republish retains existing learner revision')
        draft = copy.deepcopy(safety_source)
        draft['id'] = 'admin-test-safety-tv'
        draft['service'] = 'TV Mechanic'
        draft['title'] = ''
        draft['quizzes'][0]['questions'] = []
        created_draft = post('/admin/courses', {'course': draft}, token, status=201)
        check(created_draft['publishedRevision'] is None, 'incomplete new course can save privately as a draft')
        duplicate = post('/admin/courses', {'course': draft}, token, status=409)
        check(duplicate == {'code': 'already_exists'}, 'duplicate course retains the public conflict response')
        check(get('/courses/safety', accounts['TV Mechanic']['token'])['id'] == 'common-safety', 'draft does not replace learner content')
        error = post('/admin/courses/admin-test-safety-tv/publish', {'version': created_draft['version']}, token, status=400)
        check(error['code'] == 'invalid_course' and error.get('issues'), 'publication rejects incomplete content with readable issues')
        for kind in ['list', 'table']:
            malformed = copy.deepcopy(draft)
            malformed['lessons'][0]['blocks'] = [{'type': kind}]
            request('/admin/courses/' + draft['id'], 'PUT', {'course': malformed, 'version': created_draft['version']}, token, status=400)
        check(True, 'draft save rejects missing list/table arrays that would crash the editor')
        complete = copy.deepcopy(next(c for c in shipping_catalog if c['id'] == 'common-safety'))
        complete['id'] = draft['id']
        complete['service'] = draft['service']
        bank = [question for group in complete['quizzes'] for question in group['questions']]
        complete['quizzes'][0]['questions'] = bank
        complete['quizzes'][0]['attemptSize'] = 5
        saved = request('/admin/courses/' + draft['id'], 'PUT', {'course': complete, 'version': created_draft['version']}, token)[0]
        stored_group = get('/admin/courses/' + draft['id'], token)['course']['quizzes'][0]
        check(len(bank) == 30 and stored_group['attemptSize'] == 5 and stored_group['questions'] == bank,
              'admin saves a five-question draw from a bank of 30')
        request('/admin/courses/' + draft['id'], 'PUT', {'course': complete, 'version': created_draft['version']}, token, status=409)
        post('/admin/courses/' + draft['id'] + '/publish', {'version': created_draft['version']}, token, status=409)
        check(True, 'stale save and stale publish cannot overwrite a newer draft')
        with ThreadPoolExecutor(max_workers=2) as pool:
            saves = list(pool.map(lambda _: request('/admin/courses/' + draft['id'], 'PUT', {'course': complete, 'version': saved['version']}, token, status=(200,409))[0], range(2)))
        check(sum('course' in value for value in saves) == 1 and sum(value.get('code') == 'edit_conflict' for value in saves) == 1, 'same-version concurrent saves serialize with one winner')
        saved = next(value for value in saves if 'course' in value)
        with ThreadPoolExecutor(max_workers=2) as pool:
            publications = list(pool.map(lambda _: post('/admin/courses/' + draft['id'] + '/publish', {'version': saved['version']}, token, status=(200,409)), range(2)))
        check(sum('course' in value for value in publications) == 1 and sum(value.get('code') == 'edit_conflict' for value in publications) == 1, 'same-version concurrent publications have one atomic winner')
        published = next(value for value in publications if 'course' in value)
        tv_course = get('/courses/safety', accounts['TV Mechanic']['token'])
        check(tv_course['id'] == complete['id'] and tv_course['revision'] == published['publishedRevision'], 'published database content appears immediately without restarting API')
        attempt = pass_group(complete, complete['quizzes'][0], accounts['TV Mechanic']['token'])
        check(attempt['total'] == 5 and attempt['score'] == 5, 'learner is graded on exactly five drawn questions')
        edited = copy.deepcopy(complete)
        edited['quizzes'][0]['attemptSize'] = 7
        saved = request('/admin/courses/' + draft['id'], 'PUT', {'course': edited, 'version': published['version']}, token)[0]
        check(get('/courses/safety', accounts['TV Mechanic']['token'])['revision'] == published['publishedRevision'], 'editing a published draft leaves learner version intact')
        published = post('/admin/courses/' + draft['id'] + '/publish', {'version': saved['version']}, token)
        current = get('/courses/safety', accounts['TV Mechanic']['token'])
        check(current['revision'] != tv_course['revision'] and current['completed'] == 0 and current['passedQuizIds'] == [], 'changed publication uses independent revision progress')
        changed_group = get('/admin/courses/' + draft['id'], token)['course']['quizzes'][0]
        check(changed_group['questions'] == bank and current['quizzes'][0]['attemptSize'] == 7,
              'publishing a new draw count preserves all 30 bank questions')
        changed_attempt = pass_group(edited, edited['quizzes'][0], accounts['TV Mechanic']['token'])
        check(changed_attempt['score'] == changed_attempt['total'] == 7, 'learner receives the updated seven-question draw')
        post('/courses/safety/quizzes/' + complete['quizzes'][0]['id'], {'answers': [0] * 5, 'revision': tv_course['revision']}, accounts['TV Mechanic']['token'], status=409)
        check(get('/attempts/' + attempt['id'], accounts['TV Mechanic']['token'])['passed'], 'older passing attempt remains stored after publication')

        # Construct a minimal real PNG locally so upload bytes/dimensions and corruption checks
        # need no external image service or human-provided files.
        def chunk(kind, data):
            return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
        png_bytes = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 2, 1, 8, 6, 0, 0, 0))
        png_bytes += chunk(b'IDAT', zlib.compress(b'\x00' + b'\xff\x00\x00\xff' * 2)) + chunk(b'IEND', b'')
        png = base64.b64encode(png_bytes).decode()
        image = post('/admin/images', {'base64': png}, token)
        uploaded.append(image['src'])
        check(image['width'] == 2 and image['height'] == 1 and image['src'].startswith('/course-assets/'), 'image upload returns actual PNG dimensions and immutable local path')
        with urllib.request.urlopen(base[:-4] + image['src']) as actual:
            check(actual.read() == png_bytes and actual.headers.get_content_type() == 'image/png', 'uploaded image is served with unchanged bytes and PNG content type')
        post('/admin/images', {'base64': base64.b64encode(b'not an image').decode()}, token, status=400)
        post('/admin/images', {'base64': base64.b64encode(png_bytes[:-1] + bytes([png_bytes[-1] ^ 1])).decode()}, token, status=400)
        post('/admin/images', {'base64': base64.b64encode(b'x' * (3 * 1024 * 1024 + 1)).decode()}, token, status=400)
        post('/admin/images', {'base64': png}, accounts['Electrician']['token'], status=401)
        check(True, 'invalid and unauthorized image uploads are rejected')

        stop()
        # Once import is recorded, a restart reads database edits rather than reimporting JSON.
        test_source.write_text('invalid ignored after initial import', encoding='utf-8')
        start(new_dll, 5102)
        token = post('/admin/login', {'username': 'editor', 'password': 'Admin-UI-test-only!234'})['token']
        restored = get('/admin/courses/' + draft['id'], token)['course']['quizzes'][0]
        check(get('/health')['courseCount'] == 6 and restored['attemptSize'] == 7 and restored['questions'] == bank,
              'restart retains the configured draw size and all bank questions from the database')
        check(get('/courses/fundamental', accounts['Electrician']['token'])['revision'] == before['fundamental-electrician'], 'untouched source course still retains original revision')
        post('/admin/logout', {}, token, status=204)
        get('/admin/session', token, status=401)
        check(True, 'admin logout revokes only its own session')
        check(get('/me', accounts['Electrician']['token'])['badges'] == ['safety'], 'admin security operations leave provider login and badges intact')
        # The browser child receives only disposable administrator credentials via environment.
        if browser:
            (work / 'browser-upload.png').write_bytes(png_bytes)
            (work / 'browser-uploads.json').write_text('[]', encoding='utf-8')
            subprocess.run([os.environ.get('ELAKAR_NODE', 'node'), str(root / 'scripts/test-course-admin-web.cjs')], cwd=root,
                env={**os.environ, 'ELAKAR_ADMIN_API': base, 'ELAKAR_WEB_URL': 'http://localhost:8082', 'ELAKAR_ADMIN_USERNAME': 'editor',
                     'ELAKAR_ADMIN_PASSWORD': 'Admin-UI-test-only!234'}, check=True)
        stop()
        original_connection = env['ConnectionStrings__Database']
        # Separate databases distinguish a successfully imported empty catalog from an invalid
        # initial import that must roll back completely and be retryable after correction.
        for mode in ['empty', 'retry']:
            extra = 'elakar_admin_' + mode + '_' + uuid.uuid4().hex[:10]
            sql('CREATE DATABASE "' + extra + '"', 'postgres')
            extra_databases.append(extra)
            env['ConnectionStrings__Database'] = f'Host=127.0.0.1;Port={database_port};Database={extra};Username=elakar;Password={password}'
            if mode == 'empty':
                test_source.write_text('[]', encoding='utf-8')
                start(new_dll, 5102)
                check(get('/health')['courseCount'] == 0, 'empty catalog import is explicitly recorded')
                stop()
                test_source.write_text(json.dumps(catalog), encoding='utf-8')
                start(new_dll, 5102)
                check(get('/health')['courseCount'] == 0, 'empty initial import never starts importing later JSON changes')
            else:
                test_source.write_text('invalid initial catalog', encoding='utf-8')
                try:
                    start(new_dll, 5102)
                except RuntimeError:
                    stop()
                else:
                    raise AssertionError('Invalid initial content must fail startup')
                check(sql('SELECT count(*) FROM course_catalog_imports', extra) == '0' and sql('SELECT count(*) FROM courses', extra) == '0', 'failed import leaves no marker or partial course rows')
                test_source.write_text(json.dumps(catalog), encoding='utf-8')
                start(new_dll, 5102)
                check(get('/health')['courseCount'] == 5, 'corrected initial content can retry and import all courses')
            stop()
        env['ConnectionStrings__Database'] = original_connection
        print(str(checks) + ' course admin integration checks passed', flush=True)
    # Cleanup owns only generated DBs/catalog/credentials and recorded uploaded assets. Path
    # containment restricts file deletion to the course-assets directory even after browser work.
    finally:
        stop()
        if created:
            sql('DROP DATABASE IF EXISTS "' + database + '" WITH (FORCE)', 'postgres')
        for extra in extra_databases:
            sql('DROP DATABASE IF EXISTS "' + extra + '" WITH (FORCE)', 'postgres')
        test_source.unlink(missing_ok=True)
        credentials.unlink(missing_ok=True)
        folder = (api_dir / 'wwwroot/course-assets').resolve()
        upload_record = work / 'browser-uploads.json'
        if browser and upload_record.exists():
            uploaded.extend(json.loads(upload_record.read_text(encoding='utf-8')))
        for src in uploaded:
            asset = (api_dir / 'wwwroot' / src.lstrip('/')).resolve()
            if asset.parent == folder:
                asset.unlink(missing_ok=True)

if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('--browser', action='store_true')
    run(args.parse_args().browser)

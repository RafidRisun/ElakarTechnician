"""Modular learning contract against an isolated real PostgreSQL/PostGIS database."""
import copy
import hashlib
import json
import os
from pathlib import Path
import subprocess
import time
import urllib.error
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor

# Requires the local PostgreSQL/PostGIS cluster plus a built API DLL. The generated database,
# catalog and owned API process isolate learning/migration/concurrency cases from demo records.
root = Path(__file__).resolve().parents[1]
api_dir = root / 'backend/ElakarTechnician.Api'
pgbin = root / '.local/pgsql/bin'
password = (root / '.local/db-password.txt').read_text().strip()
database_port = os.environ.get('ELAKAR_TEST_DB_PORT', '55432')
database = 'elakar_modular_test_' + uuid.uuid4().hex[:10]
content = root / '.local' / (database + '.json')
log_path = root / '.local/course-implementation/modular-api-test.log'
dll = os.environ.get('ELAKAR_TEST_API_DLL', str(api_dir / 'bin/Debug/net10.0/ElakarTechnician.Api.dll'))
env = {**os.environ, 'PGPASSWORD': password}
base = 'http://127.0.0.1:5109/api'
server = None
log = None
checks = 0

def check(value, label):
    global checks
    assert value, label
    checks += 1
    print('PASS ' + label, flush=True)

def sql(query, db=database):
    return subprocess.run([str(pgbin / 'psql.exe'), '-h', '127.0.0.1', '-p', database_port, '-U', 'elakar', '-d', db,
        '-v', 'ON_ERROR_STOP=1', '-Atc', query], env=env, capture_output=True, text=True, check=True).stdout.strip()

# Exercise real HTTP endpoints; known test failures still return parsed JSON for exact checks.
def req(path, data=None, token=None, status=200):
    headers = {'Content-Type': 'application/json', 'X-Elakar-Client': 'native'}
    if token: headers['Authorization'] = 'Bearer ' + token
    r = urllib.request.Request(base + path, data=None if data is None else json.dumps(data).encode(), headers=headers,
        method='GET' if data is None else 'POST')
    try: response = urllib.request.urlopen(r, timeout=20)
    except urllib.error.HTTPError as error: response = error
    raw = response.read()
    body = json.loads(raw) if raw else None
    assert response.status == status, f'{path}: expected {status}, got {response.status}: {body}'
    return body

# Run the API's content validator against controlled mutations before starting a test server.
def validate(courses, valid=True):
    content.write_text(json.dumps(courses, ensure_ascii=False), encoding='utf-8')
    result = subprocess.run(['dotnet', dll, '--validate-content'], cwd=api_dir,
        env={**env, 'ContentPath': str(content)}, capture_output=True, text=True)
    check((result.returncode == 0) == valid, 'catalog ' + ('accepts valid rich bilingual blocks' if valid else 'rejects malformed catalog'))

# Own only this DLL process, route it to the fresh database, and wait for semantic health.
def start():
    global server, log
    log_path.parent.mkdir(parents=True, exist_ok=True)
    log = log_path.open('a', encoding='utf-8')
    server = subprocess.Popen(['dotnet', dll], cwd=api_dir, env={**env,
        'ConnectionStrings__Database': f'Host=127.0.0.1;Port={database_port};Database={database};Username=elakar;Password={password}',
        'ContentPath': str(content), 'Urls': 'http://127.0.0.1:5109', 'Geocoding__Enabled': 'false'},
        stdout=log, stderr=log, creationflags=subprocess.CREATE_NO_WINDOW)
    for _ in range(100):
        if server.poll() is not None: raise RuntimeError('API stopped; read ' + str(log_path))
        try:
            if req('/health')['status'] == 'ok': return
        except (urllib.error.URLError, ConnectionError): pass
        time.sleep(.1)
    raise TimeoutError('API startup')

# Preserve the fixture database across API restarts while releasing the process/log handles.
def stop():
    global server, log
    if server: server.terminate(); server.wait(timeout=10); server = None
    if log: log.close(); log = None

def account(n, service='Electrician'):
    return req('/auth/register', {'name':'Modular fixture', 'phone':'01700008' + str(n).zfill(3),
        'password':'Fixture-password!234', 'service':service, 'area':'Fixture area', 'latitude':23.8103, 'longitude':90.4125,
        'presentAddress':'Fixture present', 'permanentAddress':'Fixture permanent', 'gender':'other', 'dateOfBirth':'2000-01-01'}, status=201)

# Synthetic zero-answer content covers every rich block and combined lesson group without
# depending on the published curriculum's actual wording or private correct-answer indices.
q = {'questionText':'Choose zero', 'questionBn':'শূন্য বাছুন', 'options':['0','1','2','3'], 'optionsBn':['০','১','২','৩'], 'answer':0}
blocks = [
    {'type':'heading','text':'Heading','textBn':'শিরোনাম','level':2},
    {'type':'paragraph','text':'Read safely.','textBn':'নিরাপদে পড়ুন।'},
    {'type':'list','items':['One'], 'itemsBn':['এক']},
    {'type':'table','headers':['Type','Value'],'headersBn':['ধরন','মান'],'rows':[['A','B']],'rowsBn':[['ক','খ']]},
    {'type':'image','src':'/course-assets/fixture.png','alt':'Diagram','altBn':'চিত্র','width':100,'height':50}]
course = {'schemaVersion':2,'id':'fixture-fundamental','badge':'fundamental','service':'Electrician','title':'Fixture','titleBn':'উপকরণ',
    'lessons':[{'id':f'lesson-{i}','title':f'Lesson {i}','titleBn':'পাঠ','blocks':copy.deepcopy(blocks)} for i in range(1,5)],
    'quizzes':[
        {'id':'combined-1-2','title':'Combined','titleBn':'সমন্বিত','lessonIds':['lesson-1','lesson-2'],'questions':[copy.deepcopy(q) for _ in range(5)]},
        {'id':'group-3','title':'Third','titleBn':'তৃতীয়','lessonIds':['lesson-3'],'questions':[copy.deepcopy(q) for _ in range(10)]},
        {'id':'group-4','title':'Fourth','titleBn':'চতুর্থ','lessonIds':['lesson-4'],'questions':[copy.deepcopy(q) for _ in range(5)]}]}
created = False
try:
    validate([course])
    invalids = []
    for change in ('duplicate-id','out-of-order','uncovered','bad-image','bad-list','bad-table','bad-answer','bad-heading'):
        bad = copy.deepcopy(course)
        if change == 'duplicate-id': bad['lessons'][1]['id'] = 'lesson-1'
        elif change == 'out-of-order': bad['quizzes'][0]['lessonIds'].reverse()
        elif change == 'uncovered': bad['quizzes'].pop()
        elif change == 'bad-image': bad['lessons'][0]['blocks'][4]['src'] = '/course-assets/../secret.png'
        elif change == 'bad-list': bad['lessons'][0]['blocks'][2]['itemsBn'] = []
        elif change == 'bad-table': bad['lessons'][0]['blocks'][3]['rowsBn'] = [['ক']]
        elif change == 'bad-answer': bad['quizzes'][0]['questions'][0]['answer'] = 4
        else: bad['lessons'][0]['blocks'][0]['level'] = 4
        validate([bad], False)
    content.write_text(json.dumps([course]), encoding='utf-8')
    sql('CREATE DATABASE "' + database + '"', 'postgres'); created = True
    # Pre-migration rows preserve earned and pending eligibility.
    sql((api_dir / 'Sql/001_initial.sql').read_text())
    sql("CREATE TABLE schema_migrations(name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now()); INSERT INTO schema_migrations(name) VALUES('001_initial.sql')")
    prior_id, prior_pending, prior_paid = (str(uuid.uuid4()) for _ in range(3))
    prior_token = 'pre-modular-session'
    sql("INSERT INTO providers(id,phone,password_hash,name,service,area,location) VALUES('" + prior_id + "','01700008999','fixture','Prior provider','Electrician','Fixture area',ST_SetSRID(ST_MakePoint(90.4125,23.8103),4326)::geography); "
        "INSERT INTO sessions(token_hash,provider_id,expires_at) VALUES('" + hashlib.sha256(prior_token.encode()).hexdigest().upper() + "','" + prior_id + "',now()+interval '1 day'); "
        "INSERT INTO quiz_attempts(id,provider_id,badge,course_key,score,paid_at) VALUES('" + prior_pending + "','" + prior_id + "','fundamental','old-course',8,NULL),('" + prior_paid + "','" + prior_id + "','safety','old-safety',10,now()); "
        "INSERT INTO earned_badges(provider_id,badge,attempt_id) VALUES('" + prior_id + "','safety','" + prior_paid + "')")
    start()
    check(req('/me', token=prior_token)['badges'] == ['safety'] and req('/attempts/' + prior_paid, token=prior_token)['paid'], 'additive migration preserves prior session and earned badge')
    prior = req('/me/pending-badges', token=prior_token)[0]
    check(prior['id'] == prior_pending and prior['total'] == 10 and prior['qualifiesBadge'] and prior['quizId'] is None, 'pre-migration pending attempt receives compatible defaults')
    a, b = account(1), account(2)
    token, foreign = a['token'], b['token']
    # Public learner projections must retain stable metadata while excluding all answer keys.
    c = req('/courses/fundamental', token=token)
    rev = c['revision']
    check(c['schemaVersion'] == 2 and c['id'] == 'fixture-fundamental' and c['questionCount'] == 20 and c['passPercent'] == 80, 'public modular metadata and totals')
    check(set(c) == {'id','revision','schemaVersion','badge','title','titleBn','lessons','questions','quizzes','passedQuizIds',
        'completed','lessonCount','questionCount','passPercent','passScore','priceBdt'}
        and set(c['quizzes'][0]) == {'id','title','titleBn','lessonIds','questions'}
        and set(c['quizzes'][0]['questions'][0]) == {'questionText','questionBn','options','optionsBn'},
        'named modular learner contracts preserve exact fields and public answer allowlist')
    check(c['quizzes'][0]['lessonIds'] == ['lesson-1','lesson-2'] and c['lessons'][0]['blocks'] == blocks, 'combined grouping and all rich blocks survive projection')
    check('answer' not in json.dumps(c).lower(), 'no correct answers in public course projection')
    req('/courses/fundamental/lessons/0', {}, token, 409)
    req('/courses/fundamental/lessons/0?revision=old', {}, token, 409)
    req('/courses/fundamental/quiz', {'answers':[0]*10}, token, 409)
    req('/courses/fundamental/quizzes/combined-1-2', {'answers':[0]*5}, token, 409)
    unmatched = account(3, 'Fridge Mechanic')
    req('/courses/fundamental?service=Electrician', token=unmatched['token'], status=404)
    def lesson(i, t=token, revision=rev): return req(f'/courses/fundamental/lessons/{i}?revision={revision}', {}, t)
    def quiz(qid, answers, t=token, revision=rev, status=200):
        return req('/courses/fundamental/quizzes/' + qid, {'answers':answers,'revision':revision}, t, status)
    quiz('combined-1-2', [0]*5, status=409)
    lesson(0)
    req(f'/courses/fundamental/lessons/2?revision={rev}', {}, token, 409)
    lesson(1)
    req(f'/courses/fundamental/lessons/2?revision={rev}', {}, token, 409)
    quiz('group-3', [0]*10, status=409)
    quiz('combined-1-2', [0]*5, revision='stale', status=409)
    quiz('combined-1-2', [0]*4, status=400)
    quiz('combined-1-2', [0]*4+[4], status=400)
    # Fail/pass each boundary, including concurrent repeats, to establish server-authoritative
    # scores, group-specific rereads and final-only payment eligibility.
    failed = quiz('combined-1-2', [0]*3+[1]*2)
    check(failed['score'] == 3 and failed['total'] == 5 and not failed['passed'] and not failed['qualifiesBadge'], '3/5 fails server score and cannot qualify')
    check(req('/courses/fundamental', token=token)['completed'] == 0, 'combined failure resets only its group start')
    lesson(0); lesson(1)
    with ThreadPoolExecutor(max_workers=5) as pool:
        passes = list(pool.map(lambda _: quiz('combined-1-2', [0]*4+[1]), range(5)))
    first = passes[0]
    check(len({p['id'] for p in passes}) == 1 and first['passed'] and not first['qualifiesBadge'], 'concurrent duplicate 4/5 passes return one recorded attempt')
    check(req('/me/pending-badges', token=token) == [], 'earlier quiz passes never enter pending payment')
    req('/attempts/' + first['id'] + '/pay-demo', {'confirmSimulation':True}, token, 409)
    req('/attempts/' + first['id'], token=foreign, status=404)
    req('/attempts/' + first['id'] + '/pay-demo', {'confirmSimulation':True}, foreign, 404)
    lesson(2)
    fail10 = quiz('group-3', [0]*7+[1]*3)
    check(not fail10['passed'] and fail10['total'] == 10 and req('/courses/fundamental', token=token)['completed'] == 2, '7/10 fails and preserves earlier combined pass')
    quiz('group-3', [0]*10, status=409)
    check(quiz('combined-1-2', [0]*5)['id'] == first['id'], 'passed group retry is idempotent during later reread')
    lesson(2)
    pass10 = quiz('group-3', [0]*8+[1]*2)
    check(pass10['passed'] and not pass10['qualifiesBadge'], '8/10 passes without early badge qualification')
    lesson(3)
    final = quiz('group-4', [0]*4+[1])
    check(final['passed'] and final['qualifiesBadge'] and final['quizId'] == 'group-4', 'all groups qualify the final 4/5 passing attempt')
    check(req('/me/pending-badges', token=token)[0]['id'] == final['id'], 'only final qualifying pass is recoverable on profile')
    old_attempt = str(uuid.uuid4())
    sql("INSERT INTO quiz_attempts(id,provider_id,badge,course_key,score) VALUES('" + old_attempt + "','" + b['profile']['id'] + "','safety','legacy',8)")
    check(req('/attempts/' + old_attempt, token=foreign)['qualifiesBadge'], 'legacy attempt defaults retain eligibility')
    stop()
    # Restart with changed fixture content to separate revision progress from durable attempts.
    changed = copy.deepcopy(course); changed['lessons'][0]['blocks'][1]['text'] = 'Updated safe lesson.'
    content.write_text(json.dumps([changed]), encoding='utf-8')
    # Explicit replacement of only the catalog fixture in this disposable DB.
    # Real publication/revision behavior is covered by test-course-admin.py.
    sql('TRUNCATE courses CASCADE; DELETE FROM course_catalog_imports')
    start()
    updated = req('/courses/fundamental', token=token)
    check(updated['revision'] != rev and updated['completed'] == 0 and updated['passedQuizIds'] == [], 'changed revision starts separate learning progress')
    req(f'/courses/fundamental/lessons/0?revision={rev}', {}, token, 409)
    req('/courses/fundamental/quizzes/group-4', {'answers':[0]*5,'revision':rev}, token, 409)
    check(req('/me/pending-badges', token=token)[0]['id'] == final['id'], 'pending eligibility survives a catalog revision')
    # Concurrent simulated confirmations must converge on one earned-badge row.
    with ThreadPoolExecutor(max_workers=4) as pool:
        paid = list(pool.map(lambda _: req('/attempts/' + final['id'] + '/pay-demo', {'confirmSimulation':True}, token), range(4)))
    check(all(p['badges'] == ['fundamental'] for p in paid) and sql("SELECT count(*) FROM earned_badges WHERE provider_id='" + a['profile']['id'] + "'") == '1', 'concurrent payment awards exactly one badge')
    req('/attempts/' + old_attempt + '/pay-demo', {'confirmSimulation':True}, foreign)
    check(req('/me', token=foreign)['badges'] == ['safety'], 'legacy payment remains available')
    old_profile = req('/attempts/' + prior_pending + '/pay-demo', {'confirmSimulation':True}, prior_token)
    check(old_profile['badges'] == ['fundamental','safety'], 'pre-migration pending payment preserves earned badge across new revision')
    check(req('/attempts/' + final['id'], token=token)['paid'] and req('/me/pending-badges', token=token) == [], 'paid attempts retain payment and leave pending')
    check(sql("SELECT count(*) FROM quiz_group_passes WHERE provider_id='" + a['profile']['id'] + "'") == '3', 'exactly three revision-scoped pass rows persisted')
    print(f'\n{checks} modular integration checks passed.', flush=True)
# Stop the owned API before terminating fixture connections and removing only its resources.
finally:
    stop()
    if created:
        sql("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='" + database + "'", 'postgres')
        sql('DROP DATABASE IF EXISTS "' + database + '"', 'postgres')
    content.unlink(missing_ok=True)

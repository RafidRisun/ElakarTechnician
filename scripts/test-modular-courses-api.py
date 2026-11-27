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
def validate(courses, valid=True, label=None):
    content.write_text(json.dumps(courses, ensure_ascii=False), encoding='utf-8')
    result = subprocess.run(['dotnet', dll, '--validate-content'], cwd=api_dir,
        env={**env, 'ContentPath': str(content)}, capture_output=True, text=True)
    check((result.returncode == 0) == valid, label or ('catalog ' + ('accepts valid rich bilingual blocks' if valid else 'rejects malformed catalog')))

# Own only this DLL process, route it to the fresh database, and wait for semantic health.
def start():
    global server, log
    log_path.parent.mkdir(parents=True, exist_ok=True)
    log = log_path.open('a', encoding='utf-8')
    server = subprocess.Popen(['dotnet', dll], cwd=api_dir, env={**env,
        'ConnectionStrings__Database': f'Host=127.0.0.1;Port={database_port};Database={database};Username=elakar;Password={password}',
        'ContentPath': str(content), 'Urls': 'http://127.0.0.1:5109',
        'Database__MigrateOnStartup': 'true', 'Geocoding__Enabled': 'false',
        'Badges__PaymentMode': 'demo', 'Demo__Enabled': 'true', 'Sms__Enabled': 'false'},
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
    'lessons':[{'id':f'lesson-{i}','title':f'Lesson {i}','titleBn':'পাঠ','blocks':copy.deepcopy(blocks)} for i in range(1,7)],
    'quizzes':[
        {'id':'combined-1-2','title':'Combined','titleBn':'সমন্বিত','lessonIds':['lesson-1','lesson-2'],'attemptSize':5},
        {'id':'group-3','title':'Third','titleBn':'তৃতীয়','lessonIds':['lesson-3'],'attemptSize':13},
        {'id':'group-4','title':'Fourth','titleBn':'চতুর্থ','lessonIds':['lesson-4'],'questions':[copy.deepcopy(q) for _ in range(5)]},
        {'id':'group-5','title':'Fifth','titleBn':'পঞ্চম','lessonIds':['lesson-5'],'attemptSize':1},
        {'id':'group-6','title':'Sixth','titleBn':'ষষ্ঠ','lessonIds':['lesson-6'],'attemptSize':30}]}
for group in course['quizzes']:
    if 'attemptSize' in group:
        group['questions'] = [{**q, 'questionText': f'Fixture question {i}', 'questionBn': f'পরীক্ষার প্রশ্ন {i}', 'answer': i % 4}
                              for i in range(30)]
created = False
try:
    validate([course], label='catalog accepts independent draws of 1, 5, 13 and 30 from banks of 30')
    for size, count in ((0, 30), (-1, 30), (31, 30), (1, 0), (1.5, 30), (None, 20)):
        bad = copy.deepcopy(course)
        bad['quizzes'][0].update(attemptSize=size, questions=[q] * count)
        validate([bad], False, f'catalog rejects attempt size {size} with {count} bank questions')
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
    # Previously deployed bank settings and active draws already satisfy migration 007.
    # Run 008 on those populated tables, just as an upgrade would.
    for migration in sorted((api_dir / 'Sql').glob('00[2-7]_*.sql')):
        sql(migration.read_text() + f"\nINSERT INTO schema_migrations(name) VALUES('{migration.name}')")
    prior_draw = str(uuid.uuid4())
    sql("INSERT INTO courses(id,schema_version,badge,service,title,title_bn) VALUES('older-draft',2,'safety','all','',''); "
        "INSERT INTO course_quiz_groups(course_id,position,id,title,title_bn,lesson_ids,attempt_size) "
        "VALUES('older-draft',0,'old-group','','',ARRAY['lesson'],5); "
        f"INSERT INTO quiz_draws(id,provider_id,course_key,quiz_id,question_positions) "
        f"VALUES('{prior_draw}','{prior_id}','old-course','old-group',ARRAY[9,1,7,8,2])")
    start()
    check(sql("SELECT attempt_size FROM course_quiz_groups WHERE course_id='older-draft'") == '5'
          and sql(f"SELECT question_positions FROM quiz_draws WHERE id='{prior_draw}' AND attempt_id IS NULL") == '{9,1,7,8,2}',
          'migration 008 preserves existing quiz settings and the order of an open draw')
    check(req('/me', token=prior_token)['badges'] == ['safety'] and req('/attempts/' + prior_paid, token=prior_token)['paid'], 'additive migration preserves prior session and earned badge')
    prior = req('/me/pending-badges', token=prior_token)[0]
    check(prior['id'] == prior_pending and prior['total'] == 10 and prior['qualifiesBadge'] and prior['quizId'] is None, 'pre-migration pending attempt receives compatible defaults')
    a, b = account(1), account(2)
    token, foreign = a['token'], b['token']
    # Public learner projections must retain stable metadata while excluding all answer keys.
    c = req('/courses/fundamental', token=token)
    rev = c['revision']
    check(c['schemaVersion'] == 2 and c['id'] == 'fixture-fundamental' and c['questionCount'] == 54
          and c['passPercent'] == 80 and c['passScore'] == 4, 'public metadata counts drawn questions and gives the next group pass score')
    check(set(c) == {'id','revision','schemaVersion','badge','title','titleBn','lessons','questions','quizzes','passedQuizIds',
        'completed','lessonCount','questionCount','passPercent','passScore','priceBdt'}
        and set(c['quizzes'][0]) == {'id','title','titleBn','lessonIds','questions','attemptSize'}
        and c['quizzes'][0]['questions'] == [] and c['quizzes'][0]['attemptSize'] == 5
        and set(c['quizzes'][2]) == {'id','title','titleBn','lessonIds','questions'}
        and set(c['quizzes'][2]['questions'][0]) == {'questionText','questionBn','options','optionsBn'},
        'bank metadata hides undrawn questions and fixed groups retain the old contract')
    check(c['quizzes'][0]['lessonIds'] == ['lesson-1','lesson-2'] and c['lessons'][0]['blocks'] == blocks, 'combined grouping and all rich blocks survive projection')
    check('answer' not in json.dumps(c).lower(), 'no correct answers in public course projection')
    req('/courses/fundamental/lessons/0', {}, token, 409)
    req('/courses/fundamental/lessons/0?revision=old', {}, token, 409)
    req('/courses/fundamental/quiz', {'answers':[0]*10}, token, 409)
    req('/courses/fundamental/quizzes/combined-1-2', {'answers':[0]*5}, token, 409)
    unmatched = account(3, 'Fridge Mechanic')
    req('/courses/fundamental?service=Electrician', token=unmatched['token'], status=404)
    def lesson(i, t=token, revision=rev): return req(f'/courses/fundamental/lessons/{i}?revision={revision}', {}, t)
    def draw(qid, t=token, revision=rev, status=200):
        return req(f'/courses/fundamental/quizzes/{qid}/draw?revision={revision}', {}, t, status)
    def quiz(qid, answers, t=token, revision=rev, status=200, draw_id=None):
        return req('/courses/fundamental/quizzes/' + qid, {'answers':answers,'revision':revision,'drawId':draw_id}, t, status)
    samples = []
    def attempt_answers(selection, group, correct_count):
        source = {q['questionText']: q for q in group['questions']}
        assert len(selection['questions']) == group['attemptSize']
        assert len({q['questionText'] for q in selection['questions']}) == group['attemptSize']
        result = []
        for i, item in enumerate(selection['questions']):
            original = source[item['questionText']]
            assert item == {key: original[key] for key in ['questionText','questionBn','options','optionsBn']}
            result.append(original['answer'] if i < correct_count else (original['answer'] + 1) % 4)
        samples.append([group['questions'].index(source[item['questionText']]) for item in selection['questions']])
        return result
    g1, g2, _, single, full = course['quizzes']
    quiz('combined-1-2', [0]*5, status=409)
    draw('combined-1-2', status=409)
    lesson(0)
    draw('combined-1-2', status=409)
    req(f'/courses/fundamental/lessons/2?revision={rev}', {}, token, 409)
    lesson(1)
    draw('group-3', status=409)
    draw('combined-1-2', revision='stale', status=409)
    with ThreadPoolExecutor(max_workers=5) as pool:
        draws = list(pool.map(lambda _: draw(g1['id']), range(5)))
    first_draw = draws[0]
    check(all(d == first_draw for d in draws), 'simultaneous starts resume one persisted five-question draw')
    stop(); start()
    check(draw(g1['id']) == first_draw, 'restart resumes the original draw in the same bilingual order')
    quiz(g1['id'], [0]*5, t=foreign, draw_id=first_draw['id'], status=404)
    req(f'/courses/fundamental/lessons/2?revision={rev}', {}, token, 409)
    quiz('group-3', [0]*13, status=409)
    quiz('combined-1-2', [0]*5, revision='stale', status=409)
    quiz('combined-1-2', [0]*4, status=400)
    quiz('combined-1-2', [0]*4+[4], status=400)
    # Fail/pass each boundary, including concurrent repeats, to establish server-authoritative
    # scores, group-specific rereads and final-only payment eligibility.
    fail_answers = attempt_answers(first_draw, g1, 3)
    failed = quiz(g1['id'], fail_answers, draw_id=first_draw['id'])
    check(failed['score'] == 3 and failed['total'] == 5 and not failed['passed'] and not failed['qualifiesBadge'], '3/5 fails server score and cannot qualify')
    check(req('/courses/fundamental', token=token)['completed'] == 0, 'combined failure resets only its group start')
    draw(g1['id'], status=409)
    check(quiz(g1['id'], fail_answers, draw_id=first_draw['id']) == failed, 'lost failure response replays its grade without requiring another reread')
    lesson(0); lesson(1)
    next_draw = draw(g1['id'])
    check(next_draw['id'] != first_draw['id'], 'review opens a new attempt after failure')
    pass_answers = attempt_answers(next_draw, g1, 4)
    check(quiz(g1['id'], fail_answers, draw_id=first_draw['id']) == failed and draw(g1['id']) == next_draw, 'replaying an older failure preserves the new draw and reviewed lessons')
    with ThreadPoolExecutor(max_workers=5) as pool:
        passes = list(pool.map(lambda _: quiz(g1['id'], pass_answers, draw_id=next_draw['id']), range(5)))
    first = passes[0]
    check(len({p['id'] for p in passes}) == 1 and first['passed'] and not first['qualifiesBadge'], 'concurrent duplicate 4/5 passes return one recorded attempt')
    check(req('/me/pending-badges', token=token) == [], 'earlier quiz passes never enter pending payment')
    req('/attempts/' + first['id'] + '/pay-demo', {'confirmSimulation':True}, token, 409)
    req('/attempts/' + first['id'], token=foreign, status=404)
    req('/attempts/' + first['id'] + '/pay-demo', {'confirmSimulation':True}, foreign, 404)
    lesson(2)
    thirteen = draw(g2['id'])
    quiz(g2['id'], [0]*13, draw_id=next_draw['id'], status=404)
    fail13 = quiz(g2['id'], attempt_answers(thirteen, g2, 10), draw_id=thirteen['id'])
    current = req('/courses/fundamental', token=token)
    check(not fail13['passed'] and fail13['total'] == 13 and current['completed'] == 2
          and current['passScore'] == 11, '10/13 fails, preserving the earlier pass and rounding the threshold up to 11')
    quiz('group-3', [0]*13, status=409)
    check(quiz(g1['id'], pass_answers, draw_id=next_draw['id'])['id'] == first['id'], 'passed group retry is idempotent during later reread')
    lesson(2)
    thirteen = draw(g2['id'])
    pass13 = quiz(g2['id'], attempt_answers(thirteen, g2, 11), draw_id=thirteen['id'])
    # Individual fresh draws may overlap or even coincide by chance. Check across
    # four independent draws from 30 to detect always taking the first
    # N questions or always displaying a selected subset in its original bank order.
    check(any(max(sample) >= len(sample) for sample in samples) and
          any(sample != sorted(sample) for sample in samples), 'fresh quizzes sample beyond the first N positions and shuffle presentation order')
    check(pass13['score'] == 11 and pass13['passed'] and not pass13['qualifiesBadge'], '11/13 passes without early badge qualification')
    lesson(3)
    check(quiz('group-4', [0]*4+[1])['passed'], 'fixed group still accepts its five answers without a draw')
    lesson(4)
    one = draw(single['id'])
    one_pass = quiz(single['id'], attempt_answers(one, single, 1), draw_id=one['id'])
    check(one_pass['score'] == one_pass['total'] == 1 and one_pass['passed'], 'a one-question attempt grades and persists')
    lesson(5)
    whole_bank = draw(full['id'])
    final = quiz(full['id'], attempt_answers(whole_bank, full, 24), draw_id=whole_bank['id'])
    check(final['passed'] and final['score'] == 24 and final['total'] == 30 and final['qualifiesBadge']
          and final['quizId'] == full['id'] and req('/attempts/' + final['id'], token=token) == final,
          'a full-bank draw persists all 30 distinct questions and its qualifying 24/30 result')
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
    check(sql("SELECT count(*) FROM quiz_group_passes WHERE provider_id='" + a['profile']['id'] + "'") == '5', 'exactly five revision-scoped pass rows persisted')
    print(f'\n{checks} modular integration checks passed.', flush=True)
# Stop the owned API before terminating fixture connections and removing only its resources.
finally:
    stop()
    if created:
        sql("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='" + database + "'", 'postgres')
        sql('DROP DATABASE IF EXISTS "' + database + '"', 'postgres')
    content.unlink(missing_ok=True)

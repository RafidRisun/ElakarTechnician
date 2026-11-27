# Run each released trade-course browser journey against a fresh real PostgreSQL database.
# Requires the prepared local cluster, built API, served web export and Playwright browser.
# Published course source is read for bootstrap; accounts/progress exist only in the fixture DB.
from pathlib import Path
import os,subprocess,sys,time,urllib.request,uuid
root=Path(__file__).resolve().parents[1]
workspace=root/'.local/course-implementation/publication'
workspace.mkdir(parents=True,exist_ok=True)
api=root/'backend/ElakarTechnician.Api'
password=(root/'.local/db-password.txt').read_text().strip()
env={**os.environ,'PGPASSWORD':password}
database_port=os.environ.get('ELAKAR_TEST_DB_PORT','55432')
node=os.environ.get('ELAKAR_NODE','node')
api_dll=Path(os.environ.get('ELAKAR_TEST_API_DLL',str(api/'bin/Debug/net10.0/ElakarTechnician.Api.dll')))
def sql(query):
    subprocess.run([str(root/'.local/pgsql/bin/psql.exe'),'-h','127.0.0.1','-p',database_port,'-U','elakar','-d','postgres','-v','ON_ERROR_STOP=1','-Atc',query],env=env,capture_output=True,check=True)
# Own one API process/database per selected course so learner history cannot leak between runs.
def run_course(course_id):
    database='elakar_trade_publication_'+uuid.uuid4().hex[:10]
    created=False;server=None
    try:
        sql('CREATE DATABASE "'+database+'"');created=True
        with (workspace/'test-api.log').open('w',encoding='utf-8') as log:
            server=subprocess.Popen(['dotnet',str(api_dll)],cwd=api,env={**env,
                'Database__MigrateOnStartup':'true',
                'ConnectionStrings__Database':f'Host=127.0.0.1;Port={database_port};Database={database};Username=elakar;Password={password}',
                'Badges__PaymentMode':'demo',
                'Cors__Origins__0':'http://localhost:8082','ContentPath':str(api/'Content/courses.json'),'Urls':'http://127.0.0.1:5101','Geocoding__Enabled':'false'},stdout=log,stderr=log,creationflags=subprocess.CREATE_NO_WINDOW)
            # Probe health before handing the chosen course to the real-browser test.
            for _ in range(150):
                if server.poll() is not None:raise RuntimeError('Trade fixture API stopped')
                try:
                    with urllib.request.urlopen('http://127.0.0.1:5101/api/health',timeout=2):break
                except OSError:time.sleep(.1)
            else:raise TimeoutError('Trade fixture startup')
            subprocess.run([node,str(root/'scripts/test-trade-curriculum-web.cjs'),course_id],cwd=root,check=True)
    # Stop the fixture process before force-dropping its database, including on test failure.
    finally:
        if server:server.terminate();server.wait(timeout=15)
        if created:sql('DROP DATABASE "'+database+'" WITH (FORCE)')

if __name__=='__main__':
    for course_id in sys.argv[1:] or ['fundamental-electrician','fundamental-fridge','fundamental-ac','fundamental-tv']:
        print('Isolated bilingual publication journey: '+course_id,flush=True)
        run_course(course_id)

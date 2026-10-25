from __future__ import annotations

import json
import re
from collections import Counter
from html import escape
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer, PageBreak,
    Table, TableStyle, KeepTogether, Preformatted, Flowable,
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.graphics.shapes import Drawing, Rect, String, Line, Polygon
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / 'tmp' / 'pdfs'
OUT = ROOT / 'output' / 'pdf'
OUT.mkdir(parents=True, exist_ok=True)
OUTPUT = OUT / 'Elakar_Technician_Interview_Questions_and_Answers.pdf'

for name, file in [('Arial', 'arial.ttf'), ('Arial-Bold', 'arialbd.ttf'),
                   ('Arial-Italic', 'ariali.ttf'), ('Arial-BoldItalic', 'arialbi.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(Path('C:/Windows/Fonts') / file)))
pdfmetrics.registerFontFamily('Arial', normal='Arial', bold='Arial-Bold',
                              italic='Arial-Italic', boldItalic='Arial-BoldItalic')
pdfmetrics.registerFont(TTFont('Code', 'C:/Windows/Fonts/consola.ttf'))

NAVY = colors.HexColor('#18334C')
TEAL = colors.HexColor('#126D78')
INK = colors.HexColor('#243B4D')
MUTED = colors.HexColor('#5C6D79')
PALE = colors.HexColor('#EDF5F6')
LINE = colors.HexColor('#D6E1E5')
GOLD = colors.HexColor('#DAAF59')
PAGE_W, PAGE_H = A4
LEFT = RIGHT = 48
TOP = 51
BOTTOM = 45
WIDTH = PAGE_W - LEFT - RIGHT

styles = getSampleStyleSheet()
def sty(name, **kw):
    options = dict(fontName='Arial', textColor=INK)
    options.update(kw)
    return ParagraphStyle(name, **options)
S = {
    'body': sty('BodyCustom', fontSize=10.0, leading=14.2, spaceAfter=9),
    'small': sty('SmallCustom', fontSize=8.4, leading=11.7, spaceAfter=7),
    'tiny': sty('TinyCustom', fontSize=7.7, leading=10.3, spaceAfter=5),
    'h1': sty('ChapterCustom', fontName='Arial-Bold', fontSize=23, leading=28, spaceAfter=13),
    'h2': sty('SubCustom', fontName='Arial-Bold', fontSize=13, leading=17, spaceBefore=10, spaceAfter=8, keepWithNext=True),
    'q': sty('QuestionCustom', fontName='Arial-Bold', fontSize=10.7, leading=14.4, spaceBefore=8, spaceAfter=5, keepWithNext=True),
    'eyebrow': sty('EyebrowCustom', fontName='Arial-Bold', fontSize=9, leading=12, textColor=TEAL, spaceAfter=10),
    'note': sty('NoteCustom', fontSize=9.3, leading=13, backColor=PALE, borderPadding=10, spaceBefore=6, spaceAfter=13),
    'cell': sty('CellCustom', fontSize=8.6, leading=11.7, spaceAfter=0),
    'cellsmall': sty('CellSmallCustom', fontSize=7.8, leading=10.7, spaceAfter=0),
    'cellhead': sty('CellHeadCustom', fontName='Arial-Bold', fontSize=8.6, leading=11.7, textColor=colors.white, spaceAfter=0),
    'code': sty('CodeCustom', fontName='Code', fontSize=8.8, leading=12.2, spaceBefore=0, spaceAfter=0),
    'debugq': sty('DebugQuestion', fontName='Arial-Bold', fontSize=10, leading=13, spaceBefore=6, spaceAfter=4, keepWithNext=True),
    'debuga': sty('DebugAnswer', fontSize=9.4, leading=12.7, spaceAfter=5),
}

chapters = []
seen = set()
duplicates = []
qid = 0
for path in sorted(WORK.glob('interview_content*.txt')):
    for line in path.read_text(encoding='utf-8').splitlines():
        if not line:
            continue
        if line.startswith('CHAPTER|'):
            _, num, title, source = line.split('|', 3)
            current = dict(num=int(num), title=title, source=source, questions=[])
            chapters.append(current)
        else:
            level, question, answer = line.split('|', 2)
            if question in seen:
                duplicates.append(question)
                continue
            assert level in ('B', 'I', 'A'), line
            seen.add(question)
            qid += 1
            current['questions'].append(dict(id=qid, level=level, q=question, a=answer))
assert len(chapters) == 20 and qid == 320
assert all(len(c['questions']) == 16 for c in chapters)
APP = json.loads((WORK / 'interview_appendices.json').read_text(encoding='utf-8'))
for _, path, _ in APP['sources']:
    assert (ROOT / path).is_file(), path

CHAPTER_SOURCES = [
    'S01-S05, S44', 'S02, S06, S10, S12, S16', 'S05-S08, S32-S33, S45-S47',
    'S08, S23-S31, S36', 'S23-S29, S45', 'S03, S10-S15, S23, S40',
    'S10-S16, S20-S21', 'S11, S13-S14, S23-S25', 'S10-S15, S17-S19, S22-S23, S32-S33',
    'S12, S15, S17-S19', 'S11-S12, S17, S40-S41', 'S12, S15, S17-S19, S42',
    'S20-S22, S28-S29, S32-S33', 'S11, S14, S25-S26, S28, S30-S31, S46',
    'S01-S02, S34-S35, S43-S44', 'S15-S16, S36-S38, S43-S44',
    'S15, S17-S19, S38-S39, S42', 'S04-S05, S30, S41-S44',
    'S02, S04-S06, S09-S10, S12-S15, S20-S21', 'S01-S05; personalize contribution claims',
]

class GuideDoc(BaseDocTemplate):
    def __init__(self, filename):
        super().__init__(str(filename), pagesize=A4, leftMargin=LEFT,
                         rightMargin=RIGHT, topMargin=TOP, bottomMargin=BOTTOM,
                         title='Elakar Technician - 320 Interview Questions and Answers',
                         author='Project interview preparation',
                         subject='Source-grounded Expo, .NET, PostgreSQL and PostGIS interview guide',
                         allowSplitting=True)
        frame = Frame(LEFT, BOTTOM, WIDTH, PAGE_H-TOP-BOTTOM,
                      leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
        self.addPageTemplates(PageTemplate(id='Guide', frames=frame, onPage=self.decorate))
        self.bookmark_pages = {}

    def decorate(self, canvas, doc):
        canvas.saveState()
        if doc.page > 1:
            canvas.setFillColor(MUTED)
            canvas.setFont('Arial', 7.6)
            canvas.drawString(LEFT, PAGE_H-28, 'ELAKAR TECHNICIAN  /  INTERVIEW FIELD GUIDE')
            canvas.setStrokeColor(LINE)
            canvas.line(LEFT, PAGE_H-36, PAGE_W-RIGHT, PAGE_H-36)
        canvas.setStrokeColor(LINE)
        canvas.line(LEFT, 32, PAGE_W-RIGHT, 32)
        canvas.setFillColor(MUTED)
        canvas.setFont('Arial', 7.5)
        canvas.drawString(LEFT, 20, 'Source snapshot: 25 October 2026 | Model answers require personal understanding')
        canvas.drawRightString(PAGE_W-RIGHT, 20, str(doc.page))
        canvas.restoreState()

    def afterFlowable(self, flowable):
        key = getattr(flowable, 'bookmark_key', None)
        if key:
            self.canv.bookmarkPage(key)
            self.bookmark_pages[key] = self.page
            title = getattr(flowable, 'outline_title', flowable.getPlainText())
            level = getattr(flowable, 'outline_level', 0)
            self.canv.addOutlineEntry(title, key, level=level, closed=True)
            if getattr(flowable, 'include_toc', False):
                self.notify('TOCEntry', (0, title, self.page, key))

def P(text, kind='body'):
    return Paragraph(escape(text), S[kind])

def heading(text, key, toc=True):
    p = P(text, 'h1')
    p.bookmark_key = key
    p.outline_title = text
    p.outline_level = 0
    p.include_toc = toc
    return p

def bullet(text):
    return Paragraph('<font color="#126D78">&#8226;</font> ' + escape(text), S['body'])

def grid(headers, rows, widths, small=False):
    body_style = S['cellsmall' if small else 'cell']
    converted = [[Paragraph(escape(str(x)), S['cellhead']) for x in headers]]
    converted += [[Paragraph(escape(str(x)), body_style) for x in row] for row in rows]
    t = Table(converted, colWidths=widths, hAlign='LEFT', repeatRows=1)
    t.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), NAVY),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('LEFTPADDING', (0,0), (-1,-1), 8),
        ('RIGHTPADDING', (0,0), (-1,-1), 8),
        ('TOPPADDING', (0,0), (-1,-1), 7),
        ('BOTTOMPADDING', (0,0), (-1,-1), 7),
        ('LINEBELOW', (0,1), (-1,-1), 0.4, LINE),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F4F8F9')]),
    ]))
    return t

def diagram_box(d, x, y, w, h, title, lines, fill=PALE):
    d.add(Rect(x,y,w,h,fillColor=fill,strokeColor=LINE,strokeWidth=0.8))
    d.add(String(x+10,y+h-18,title,fontName='Arial-Bold',fontSize=10,fillColor=NAVY))
    for i, line in enumerate(lines):
        d.add(String(x+10,y+h-34-i*13,line,fontName='Arial',fontSize=8.6,fillColor=INK))

def arrow(d, x1,y1,x2,y2, label=None):
    d.add(Line(x1,y1,x2,y2,strokeColor=TEAL,strokeWidth=1.3))
    dx, dy = x2-x1, y2-y1
    import math
    norm = math.hypot(dx,dy)
    ux,uy=dx/norm,dy/norm
    bx,by=x2-ux*6,y2-uy*6
    d.add(Polygon([x2,y2,bx-uy*3,by+ux*3,bx+uy*3,by-ux*3],fillColor=TEAL,strokeColor=TEAL))
    if label:
        d.add(String((x1+x2)/2+4,(y1+y2)/2+4,label,fontName='Arial',fontSize=7.5,fillColor=MUTED))

def architecture():
    d=Drawing(WIDTH,482)
    diagram_box(d,70,397,360,75,'Expo / React Native client',
                ['Expo Router routes | Shared bilingual UI', 'Account context | Signup/profile drafts | Async hooks'])
    diagram_box(d,70,292,360,75,'Shared API transport',
                ['Web: HttpOnly cookie | Native: SecureStore + bearer', 'Validated route/map inputs | Abort + stale-result guards'])
    arrow(d,250,397,250,367)
    diagram_box(d,70,170,360,88,'.NET 10 API',
                ['Auth / profiles / discovery / learning / simulated award',
                 'Ownership + validation | Parameterized Npgsql SQL',
                 'Static Leaflet map, course images and public photos'])
    arrow(d,250,292,250,258,'JSON / HTTP')
    diagram_box(d,0,18,158,105,'PostgreSQL + PostGIS',
                ['Providers + geography', 'Sessions / progress / attempts', 'Group passes / unique badges', 'Transactions + row locks'])
    diagram_box(d,172,18,154,105,'Backend catalog + files',
                ['Validated course JSON', 'Answer keys stay server-side', 'Course images / uploads', 'ICourseCatalog boundary'])
    diagram_box(d,340,18,159,105,'External map services',
                ['OSM tiles to map client', 'Nominatim reverse/lookup', 'Photon submitted search', 'API cache + coordination'])
    arrow(d,145,170,80,123)
    arrow(d,250,170,250,123)
    arrow(d,355,170,420,123)
    return d

def er_diagram():
    d=Drawing(WIDTH,530)
    diagram_box(d,148,410,205,110,'providers',
                ['PK id | UNIQUE phone', 'password_hash / name / service',
                 'area / geography(Point,4326)', 'public + private profile fields', 'demo_verified / photo_url'])
    diagram_box(d,0,264,153,102,'sessions',
                ['PK token_hash', 'FK provider_id -> providers', 'expires_at'])
    diagram_box(d,174,264,153,102,'lesson_progress',
                ['PK provider_id, course_key', 'FK provider_id -> providers', 'completed >= 0'])
    diagram_box(d,348,238,151,128,'quiz_attempts',
                ['PK id | FK provider_id', 'badge / course_key / quiz_id', 'score / total', 'qualifies_badge', 'created_at / paid_at'])
    arrow(d,168,410,78,366,'1 : many')
    arrow(d,250,410,250,366,'1 : many')
    arrow(d,332,410,422,366,'1 : many')
    diagram_box(d,0,79,238,121,'quiz_group_passes',
                ['PK provider_id, course_key, quiz_id', 'FK provider_id -> providers', 'UNIQUE FK attempt_id -> quiz_attempts', 'passed_at'])
    diagram_box(d,260,79,239,121,'earned_badges',
                ['PK provider_id, badge', 'FK provider_id -> providers', 'UNIQUE FK attempt_id -> quiz_attempts', 'earned_at'])
    arrow(d,390,238,380,200,'attempt reference')
    d.add(Line(348,262,117,262,strokeColor=TEAL,strokeWidth=1.1))
    arrow(d,117,262,117,200)
    d.add(String(3,239,'Both lower tables also belong to providers.',fontName='Arial',fontSize=8,fillColor=MUTED))
    diagram_box(d,0,0,499,55,'schema_migrations (independent operational metadata)',
                ['PK name | applied_at | Advisory-locked transactional startup scripts'])
    return d

story=[]
story += [Spacer(1,51), P('SOURCE-GROUNDED INTERVIEW PREPARATION','eyebrow')]
story += [Paragraph('Elakar<br/>Technician', sty('CoverTitle',fontName='Arial-Bold',fontSize=47,leading=51,textColor=NAVY,spaceAfter=22))]
story += [Paragraph('320 interview questions<br/>and model answers', sty('CoverSubtitle',fontName='Arial-Bold',fontSize=23,leading=29,textColor=TEAL,spaceAfter=24))]
story += [P('From project basics to architecture, PostgreSQL/PostGIS, security, concurrency, cross-platform UI and system design.'), Spacer(1,13)]
story += [grid(['QUESTION BANK','PRACTICE','TECHNICAL COVERAGE'],[
    ['20 chapters / 320 Q&A','12 worked exercises','Architecture + database diagrams'],
    ['Basic to advanced','12 debugging scenarios','API reference + evidence map'],
], [WIDTH/3]*3), Spacer(1,25)]
story += [P('Expo 58 / React Native 0.88 / React 19.3 / TypeScript', 'small'),
          P('.NET 10 / Npgsql / PostgreSQL 18 / PostGIS 3.6', 'small'),
          P('Prepared 25 October 2026 | English interview answers', 'small'),
          P('Repository: ElakarMechanic | Inspected working tree; HEAD 8f4bceb', 'small')]
story += [Spacer(1,17), P('Phone verification and BDT 200 badge payments are simulations. Accounts, spatial search, learning progress and awards use the real API/database.', 'note'), PageBreak()]

story += [heading('How to use this guide','how-to',False)]
story += [P('No finite document can predict every possible interview question. This guide provides 320 project-specific questions, each with a model answer, plus practical follow-ups across the implemented stack. It is designed for a full-stack project discussion rather than one particular job description.')]
story += [P('Answer before reading the model response. Start with 30-60 seconds, then expand with one code path, one tradeoff and one test. Use the PDF bookmarks or search Q001-Q320 to revisit a question. The contents links jump to each chapter.')]
story += [grid(['LEVEL','WHAT THE INTERVIEWER IS CHECKING'],[
    ['B - Basic','Can you explain the product and the main implementation clearly?'],
    ['I - Intermediate','Can you connect a design decision to code, behavior and tradeoffs?'],
    ['A - Advanced','Can you reason about concurrency, trust boundaries, failures and scale?'],
], [95,WIDTH-95])]
story += [P('A strong answer structure','h2')]
story += [bullet('Behavior: state the actual requirement or invariant.'),
          bullet('Mechanism: identify the route, helper, SQL predicate or transaction that enforces it.'),
          bullet('Tradeoff: explain what this choice costs and what it does not guarantee.'),
          bullet('Evidence: name a relevant test or observation and any unverified behavior.')]
story += [P('Use first-person answers only when they match your own contribution. This guide cannot establish what you personally authored, which tools you used or which checks you ran. Replace behavioral examples with truthful experience.', 'note')]
story += [P('Evidence policy','h2'),
          P('Implemented means present in the inspected source. Recorded checks are dated claims in repository documentation, not application tests freshly rerun for this PDF. Proposed designs are explicitly future work. Device acceptance and hosting remain open. The source snapshot includes working-tree state, so the short HEAD identifies the baseline rather than guaranteeing that every inspected file is identical to that commit.', 'small'),PageBreak()]

story += [heading('Project facts to memorize','facts',False)]
facts=[
 ('Product','Bengali-first technician discovery; English support; direct phone contact'),
 ('Customers','Guest browsing; service + selected point; no booking/job state'),
 ('Providers','Real phone/password accounts; saved location; private profile and public listing'),
 ('Services','Electrician; Fridge Technician; AC Technician; TV Technician'),
 ('Canonical keys','Electrician; Fridge Mechanic; AC Mechanic; TV Mechanic'),
 ('Search','Exactly 500 m; eligible service + demo verification; 20 items/page'),
 ('Ranking','Badge count DESC; distance ASC; provider ID as final tie-breaker'),
 ('Spatial storage','geography(Point,4326); GiST index; longitude first in ST_MakePoint'),
 ('Sessions','32 random bytes; SHA-256 verifier; fixed 30-day expiry; current-session logout'),
 ('Web / native auth','HttpOnly SameSite=Lax cookie / SecureStore bearer token'),
 ('Course catalog','5 courses; 22 lessons; 17 groups; 140 questions; 21 diagrams'),
 ('Quiz pass','80%: 4/5 or 8/10; server scoring; final group only qualifies for payment'),
 ('Badges','safety and fundamental; unique (provider_id, badge) award'),
 ('Simulation','Verification sends no SMS; BDT 200 bKash flow moves no money'),
 ('Maps','Leaflet + OSM; Nominatim lookup/reverse; Photon submitted search'),
 ('Known limits','Physical devices, signed builds and hosting not established as complete'),
]
story += [grid(['TOPIC','CURRENT FACT'],facts,[111,WIDTH-111]),PageBreak()]

story += [heading('Contents','contents',False), P('Click a chapter or appendix title. Individual questions are also available in the PDF outline/bookmarks.', 'small')]
toc=TableOfContents()
toc.levelStyles=[sty('TOCGuide',fontSize=9.0,leading=11.7,spaceBefore=2,leftIndent=0,firstLineIndent=0,rightIndent=25)]
story += [toc,PageBreak()]

story += [heading('Architecture at a glance','architecture',False), architecture(), Spacer(1,10),
          P('Trust boundary: client input and external-service data are untrusted. The API derives account ownership, validates values, scores answers and controls awards. PostgreSQL constraints/transactions preserve the corresponding database invariants.', 'note'),
          P('The embedded map requests OSM tiles directly. Nominatim/Photon calls are proxied by backend services. Diagram arrows show logical dependencies, not a claim that every resource uses one HTTP route or transaction.', 'small'),PageBreak()]

story += [heading('Database relationship map','database-map',False),er_diagram(),Spacer(1,8),
          P('PK = primary key; FK = foreign key. Provider-owned rows reference providers with cascading deletion. Attempt references are unique in pass/award tables, but matching provider/course/eligibility semantics are additionally enforced by the trusted endpoint. Curriculum is backend JSON, not relational lesson/question tables.', 'small'),PageBreak()]

LEVEL={'B':'BASIC','I':'INTERMEDIATE','A':'ADVANCED'}
for c in chapters:
    lo=c['questions'][0]['id']; hi=c['questions'][-1]['id']
    story += [P(f"CHAPTER {c['num']:02d}  /  Q{lo:03d}-Q{hi:03d}",'eyebrow'),
              heading(f"{c['num']:02d}. {c['title']}",f"chapter-{c['num']:02d}"),
              P('Source anchors: '+CHAPTER_SOURCES[c['num']-1]+'. Resolve IDs in the evidence map. Future-work answers are proposals; current behavior follows the inspected source.', 'tiny')]
    for item in c['questions']:
        tag=f"Q{item['id']:03d}"
        q=Paragraph(f'<font color="#126D78">{tag} / {LEVEL[item["level"]]}</font><br/>'+escape(item['q']),S['q'])
        q.bookmark_key='question-'+tag
        q.outline_title=tag+' - '+item['q']
        q.outline_level=1
        # Keep the question with at least the answer opening; allow long answers to wrap naturally.
        story += [q,P(item['a'])]
    story += [PageBreak()]

story += [heading('Appendix A. Worked technical exercises','exercises'),
          P('Use these after the corresponding chapters. Say the invariant aloud, write a solution, then compare it with the model. SQL and code are teaching examples; they were not executed as application changes while preparing this document.'),
          grid(['EXERCISE','TOPIC'],[(f'E{i:02d}',x['title']) for i,x in enumerate(APP['exercises'],1)],[62,WIDTH-62]),PageBreak()]
for i, ex in enumerate(APP['exercises'],1):
    code_table = Table([[Preformatted(ex['code'],S['code'],maxLineLength=86)]], colWidths=[WIDTH], hAlign='LEFT')
    code_table.setStyle(TableStyle([
        ('BACKGROUND',(0,0),(-1,-1),colors.HexColor('#F2F5F7')),
        ('BOX',(0,0),(-1,-1),0.5,LINE),
        ('LEFTPADDING',(0,0),(-1,-1),12),('RIGHTPADDING',(0,0),(-1,-1),12),
        ('TOPPADDING',(0,0),(-1,-1),11),('BOTTOMPADDING',(0,0),(-1,-1),11),
    ]))
    story += [P(f'WORKED EXERCISE E{i:02d}','eyebrow'),P(ex['title'],'h1'),
              P('Interviewer prompt','h2'),P(ex['prompt']),
              code_table,
              P('Model explanation','h2'),P(ex['answer']),
              P('Follow-up: name a failure case and the test that would expose an incorrect implementation.', 'note'),PageBreak()]

story += [heading('Appendix B. Debugging scenarios','debugging'),
          P('Practice diagnosing a layer before proposing a fix. A strong response states what you would inspect next and what each result would rule in or out.')]
for i,(symptom,response) in enumerate(APP['debugging'],1):
    story += [P(f'D{i:02d}. {symptom}','debugq'),P(response,'debuga')]
story += [PageBreak()]

story += [heading('Appendix C. API and invariant reference','api-reference')]
routes=[
 ('POST','/auth/register','Validate + create provider/session; 201; no durable request idempotency'),
 ('POST','/auth/login','Verify phone/password; create fixed-expiry session'),
 ('POST','/auth/logout','Revoke current session; 204'),
 ('GET','/me','Owner private profile including coordinates/details'),
 ('PUT','/me','Owner validated editable details/location; service/phone excluded'),
 ('POST','/me/photo','Owner base64 JPEG/PNG; bounded size; separate write'),
 ('POST','/me/verify-demo','Demo flag + explicit confirmation; no SMS'),
 ('GET','/me/pending-badges','Latest unpaid final pass per unearned badge'),
 ('GET','/providers','Guest; exact 500 m; public allowlist; ranked/paged'),
 ('GET','/courses/{badge}','Authenticated service/all catalog; public questions; no keys'),
 ('POST','/courses/{badge}/lessons/{index}','Review order/group boundary; revision query for schema2'),
 ('POST','/courses/{badge}/quizzes/{quizId}','Schema2 answers + revision; server score; locked progress'),
 ('POST','/courses/{badge}/quiz','Legacy schema1 only; ten-answer final quiz'),
 ('GET','/attempts/{id}','Owner-only score/eligibility/payment metadata'),
 ('POST','/attempts/{id}/pay-demo','Owned final pass + demo confirmation; one award'),
 ('GET','/geocode','Nominatim explicit lookup/reverse; cache + coordinated proxy'),
 ('GET','/places/suggest','Photon submitted query; minimum 3 characters; <=5 places'),
 ('GET','/config','Public map tile URL + demo flag'),
 ('GET','/health','Database SELECT 1; status + demo + course count'),
]
story += [P('All paths below are relative to /api. JSON property names use camelCase. Public static /map.html, /uploads and /course-assets are served separately.', 'small'),
          grid(['METHOD','PATH','BEHAVIOR'],routes,[49,207,WIDTH-256],True),Spacer(1,12)]
story += [P('Nine invariants to defend','h2')]
invariants=[
 ('Search radius','Server ST_DWithin(...,500), not the map circle or a client value'),
 ('Location privacy','Explicit public SQL/DTO projection; inference risk still exists'),
 ('Ownership','Session-derived provider ID in protected queries'),
 ('Password storage','Framework password hash; never plain SHA-256 of a password'),
 ('Review sequence','One locked progress row per provider/revision'),
 ('Quiz authority','Answer keys and scoring stay server-side'),
 ('Final eligibility','Only the all-groups-completing pass qualifies in schema2'),
 ('Unique badge','Composite provider/badge key plus locked transaction'),
 ('Partial saves','Details/photo are separate writes; UI preserves/reveals partial state'),
]
story += [grid(['INVARIANT','MECHANISM / LIMIT'],invariants,[107,WIDTH-107]),PageBreak()]

story += [heading('Appendix D. Mock interviews and study plan','practice')]
story += [P('A 30-minute interviewer-led round','h2'),
          grid(['TIME','PROMPT / FOLLOW-UP'],[
              ('0-4 min','Q001, Q006: pitch the product and separate real features from simulation.'),
              ('4-9 min','Q017, Q025: sketch architecture and identify the trusted boundary.'),
              ('9-15 min','Q165, Q168: explain radius SQL and badge-first ranking; write E01.'),
              ('15-21 min','Q123, Q130: session ownership and SQL injection; inspect E02.'),
              ('21-27 min','Q181, Q185: duplicate group passes and award transactions; E04.'),
              ('27-30 min','Q286, Q319: honest evidence limits and proposed next priorities.'),
          ],[67,WIDTH-67])]
story += [P('A 60-minute technical round','h2'),
          P('Use the 30-minute round, then spend 10 minutes on E03/E05 database reasoning, 10 on Q073-Q080 async/navigation recovery, and 10 on Q249-Q256 content revisions and Q291-Q300 deployment/consistency. Ask what breaks when a response is lost, the user changes account or the API gains a second replica.')]
story += [P('A 90-minute advanced round','h2'),
          P('Add a 15-minute system design extension: real payment with verified callbacks, durable idempotency and reconciliation. Add 15 minutes of implementation/debugging with E07-E10 and scenarios D04-D10. Require explicit tests and a rollout/rollback discussion. Treat proposed features as design work, not as capabilities already present in the repository.')]
story += [P('Score each answer out of five','h2'),
          P('1 point for correct current behavior; 1 for a concrete implementation anchor; 1 for a meaningful tradeoff; 1 for a failure/test case; 1 for honest limits. A fluent but inaccurate answer should score below a shorter answer that identifies the real invariant and uncertainty.', 'note'),PageBreak()]
story += [P('Seven-day preparation schedule','h1'),
          grid(['DAY','READ / PRACTICE','OUTPUT'],[
              ('1','Q001-Q032; architecture diagram','30-second and 2-minute project explanation'),
              ('2','Q033-Q080; E07-E10','Explain platform differences, state lifecycle and stale responses'),
              ('3','Q081-Q144; E02','Walk login/logout, API errors, public/private boundaries'),
              ('4','Q145-Q192; E01, E03-E05','Draw the schema; explain spatial search and row locks'),
              ('5','Q193-Q240; D01-D06','Map/search, signup recovery, dates and bilingual behavior'),
              ('6','Q241-Q288; E12; D07-D11','Explain revisioned learning, final qualification and tests'),
              ('7','Q289-Q320; E06, E11; mock round','Discuss deployment, scale and truthful contribution stories'),
          ],[39,230,WIDTH-269]),Spacer(1,12),
          P('Before the interview','h2'),
          bullet('Know the actual files for spatial search, session authentication, progress locking and photo partial saves.'),
          bullet('Prepare a valid local demo account/location and make the simulated steps visibly clear.'),
          bullet('Replace generic personal stories with your own work, decisions and fresh evidence.'),
          bullet('Practice one SQL query and one failure explanation without reading.'),
          bullet('State what remains unverified if asked about devices, hosting, payments or scale.'),PageBreak()]

story += [heading('Appendix E. Evidence and source map','sources'),
          P('These repository-relative paths identify the inspected implementation. They are not external web citations or proof of personal authorship. Source IDs in chapter introductions resolve here. Locate the named classes/functions in your checkout; line numbers may change. Working-tree snapshot date: 25 October 2026; baseline HEAD 8f4bceb.'),
          P('Behavioral chapters combine source-backed examples with suggested interview structure. Future-system answers are explicitly proposed designs. Test results quoted in answers come from dated repository records. No application suite was rerun solely to produce this PDF.', 'note')]
for sid,path,purpose in APP['sources']:
    story += [KeepTogether([Paragraph(f'<b>{sid}</b> <font color="#126D78">'+escape(path)+'</font>',S['small']),P(purpose,'tiny')])]
story += [PageBreak(),P('Verified primary references','h1'),
          P('The source code determines implemented behavior. The following official references were checked for version-sensitive background and spatial/locking/service constraints. Policies and hosted documentation can change; follow the current official source when implementing or deploying.', 'small')]
for title,url,note in APP['web_sources']:
    story += [Paragraph(f'<link href="{escape(url,quote=True)}" color="#126D78"><b>{escape(title)}</b></link>',S['body']),
              P(url,'tiny'),P(note,'small')]
story += [P('Document verification','h2'),
          P('The authoring workflow checks a contiguous set of 320 unique questions across 20 chapters, source-path existence, current catalog counts, PDF text completeness, internal destinations and rendered layout. Those checks validate this artifact, not the running application. See the accompanying delivery message for checks actually completed.', 'small')]

doc=GuideDoc(OUTPUT)
doc.multiBuild(story)
reader=PdfReader(OUTPUT)
text_pages=[p.extract_text() or '' for p in reader.pages]
whole='\n'.join(text_pages)
missing=[f'Q{i:03d}' for i in range(1,321) if f'Q{i:03d} /' not in whole]
assert not missing,missing
assert len(reader.pages)>60
assert 'Table of Contents' not in whole  # generated TOC uses the custom title only
catalog=json.loads((ROOT/'backend/ElakarTechnician.Api/Content/courses.json').read_text(encoding='utf-8'))
counts=dict(courses=len(catalog),lessons=sum(len(x['lessons']) for x in catalog),
            groups=sum(len(x['quizzes']) for x in catalog),
            questions=sum(len(q['questions']) for x in catalog for q in x['quizzes']),
            diagrams=len({b['src'] for x in catalog for l in x['lessons'] for b in l['blocks'] if b['type']=='image'}))
assert counts==dict(courses=5,lessons=22,groups=17,questions=140,diagrams=21)
links=sum(len(p.get('/Annots',[])) for p in reader.pages)
audit=dict(output=str(OUTPUT),pages=len(reader.pages),questions=320,
           answer_words=sum(len(q['a'].split()) for c in chapters for q in c['questions']),
           levels=dict(Counter(q['level'] for c in chapters for q in c['questions'])),
           exercises=len(APP['exercises']),debug_scenarios=len(APP['debugging']),
           source_files=len(APP['sources']),catalog_counts=counts,link_annotations=links,
           bookmarks=doc.bookmark_pages,
           removed_duplicate_draft_questions=duplicates,
           page_text_chars=[len(x) for x in text_pages])
(WORK/'interview_guide_audit.json').write_text(json.dumps(audit,indent=2),encoding='utf-8')
(WORK/'interview_guide_extracted.txt').write_text(whole,encoding='utf-8')
print(json.dumps({k:v for k,v in audit.items() if k not in ('bookmarks','page_text_chars')},indent=2))

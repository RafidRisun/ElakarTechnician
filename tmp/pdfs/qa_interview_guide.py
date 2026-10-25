from pathlib import Path
import json,re
import pdfplumber
from PIL import Image, ImageOps, ImageDraw, ImageFont
from pypdf import PdfReader

root=Path(__file__).resolve().parents[2]
work=root/'tmp/pdfs'
pdf=root/'output/pdf/Elakar_Technician_Interview_Questions_and_Answers.pdf'
reader=PdfReader(pdf)
issues=[]
page_stats=[]
with pdfplumber.open(pdf) as doc:
    for i,page in enumerate(doc.pages,1):
        words=page.extract_words()
        # Ignore running header/footer; inspect all authored body text.
        body=[w for w in words if w['top']>40 and w['bottom']<page.height-35]
        over=[w for w in body if w['x0']<45 or w['x1']>page.width-44]
        if over: issues.append({'page':i,'out_of_horizontal_bounds':over})
        chars=page.chars
        bad=[c['text'] for c in chars if c['text'] in ('\ufffd','\u25a0','\x00')]
        if bad: issues.append({'page':i,'unsupported_glyphs':bad})
        # Normal prose should never be so small that it is unreadable.
        small=[w for w in body if w['bottom']-w['top']<5]
        page_stats.append(dict(page=i,words=len(body),min_x=min(w['x0'] for w in body),
                              max_x=max(w['x1'] for w in body),
                              max_bottom=max(w['bottom'] for w in body)))
        if len(body)<15: issues.append({'page':i,'almost_blank':len(body)})

def outline_count(items):
    n=0
    for x in items:
        if isinstance(x,list): n+=outline_count(x)
        else: n+=1
    return n

links=[]
for i,page in enumerate(reader.pages,1):
    for ref in page.get('/Annots',[]):
        a=ref.get_object()
        if a.get('/Subtype')!='/Link': continue
        action=a.get('/A')
        if action and action.get('/S')=='/URI':
            assert str(action.get('/URI','')).startswith('https://')
            links.append({'page':i,'type':'web','target':str(action['/URI'])})
        elif a.get('/Dest') is not None:
            dest=a['/Dest']
            if isinstance(dest,list):
                p=reader.get_page_number(dest[0].get_object())
                assert 0<=p<len(reader.pages)
                links.append({'page':i,'type':'internal','target_page':p+1})
            else:
                assert str(dest) in reader.named_destinations
        else:
            issues.append({'page':i,'unknown_link':str(a)})

stats=dict(pages=len(reader.pages),outline_entries=outline_count(reader.outline),
           internal_links=sum(x['type']=='internal' for x in links),
           external_links=sum(x['type']=='web' for x in links),issues=issues,
           page_stats=page_stats)
(work/'interview_layout_audit.json').write_text(json.dumps(stats,indent=2),encoding='utf-8')
print(json.dumps({k:v for k,v in stats.items() if k!='page_stats'},indent=2))
assert not issues

images=sorted((work/'rendered').glob('page-*.png'))
if len(images)==len(reader.pages):
    font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',13)
    cw,ch=220,334
    for base in range(0,len(images),18):
        canvas=Image.new('RGB',(cw*6,ch*3),'#DDE5E9')
        draw=ImageDraw.Draw(canvas)
        for j,path in enumerate(images[base:base+18]):
            img=Image.open(path).convert('RGB')
            img.thumbnail((204,304))
            x=(j%6)*cw+(cw-img.width)//2
            y=(j//6)*ch+5
            canvas.paste(img,(x,y))
            draw.text(((j%6)*cw+8,(j//6)*ch+313),f'Page {base+j+1:02d}',font=font,fill='#18334C')
        target=work/f'contact-sheet-{base//18+1}.jpg'
        canvas.save(target,quality=92)
    print('Contact sheets created for every page.')
else:
    print(f'Renders pending: {len(images)} / {len(reader.pages)}')

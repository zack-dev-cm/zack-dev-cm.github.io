import json
import html
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, HRFlowable
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
# Arial on macOS; Liberation Sans is a metrically compatible Linux alternative.
font_pairs = [
    (Path('/System/Library/Fonts/Supplemental'), 'Arial.ttf', 'Arial Bold.ttf'),
    (Path('/usr/share/fonts/truetype/liberation2'), 'LiberationSans-Regular.ttf', 'LiberationSans-Bold.ttf'),
    (Path('/usr/share/fonts/truetype/liberation'), 'LiberationSans-Regular.ttf', 'LiberationSans-Bold.ttf'),
]
font_dir, regular, bold = next(
    (pair for pair in font_pairs if (pair[0] / pair[1]).is_file() and (pair[0] / pair[2]).is_file()),
    (None, None, None),
)
if font_dir is None: raise SystemExit('Install Arial or Liberation Sans before generating the resume.')
pdfmetrics.registerFont(TTFont('CareerArial', str(font_dir / regular)))
pdfmetrics.registerFont(TTFont('CareerArial-Bold', str(font_dir / bold)))
pdfmetrics.registerFontFamily('CareerArial',normal='CareerArial',bold='CareerArial-Bold')

base = Path(__file__).parent
repo = base.parent.parent
d = json.loads((base / 'resume-content.json').read_text())
out = repo / 'public/resume/zakhar-pashkin-senior-ml-engineer.pdf'
out.parent.mkdir(parents=True, exist_ok=True)
navy = colors.HexColor('#142436')
ink = colors.HexColor('#243444')
muted = colors.HexColor('#526273')
accent = colors.HexColor('#186078')
styles = {
 'name': ParagraphStyle('Name',fontName='CareerArial-Bold',fontSize=26,leading=30,textColor=navy,spaceAfter=4),
 'role': ParagraphStyle('Role',fontName='CareerArial-Bold',fontSize=12.5,leading=17,textColor=navy,spaceAfter=3),
 'contact': ParagraphStyle('Contact',fontName='CareerArial',fontSize=9.2,leading=13,textColor=muted,spaceAfter=3),
 'body': ParagraphStyle('Body',fontName='CareerArial',fontSize=10.5,leading=14.4,textColor=ink,spaceAfter=4),
 'section': ParagraphStyle('Section',fontName='CareerArial-Bold',fontSize=11,leading=14,textColor=accent,spaceBefore=9,spaceAfter=5,keepWithNext=True),
 'job': ParagraphStyle('Job',fontName='CareerArial-Bold',fontSize=11,leading=14,textColor=navy,spaceAfter=1,keepWithNext=True),
 'meta': ParagraphStyle('Meta',fontName='CareerArial',fontSize=9.3,leading=12,textColor=muted,spaceAfter=4,keepWithNext=True),
 'bullet': ParagraphStyle('Bullet',fontName='CareerArial',fontSize=10.5,leading=13.5,textColor=ink,leftIndent=10,firstLineIndent=0,bulletIndent=0,spaceAfter=3),
 'project': ParagraphStyle('Project',fontName='CareerArial',fontSize=10.5,leading=13.5,textColor=ink,spaceAfter=5),
 'skill': ParagraphStyle('Skill',fontName='CareerArial',fontSize=9.7,leading=13.2,textColor=ink,spaceAfter=5)
}
def e(v): return html.escape(v)
def p(v,s='body'): return Paragraph(v,styles[s])
def link(label,url): return '<link href="'+e(url)+'" color="#186078">'+e(label)+'</link>'

def job_details(job):
    details = [job['dates']]
    if job.get('context'):
        details.append(job['context'])
    return [e(detail) for detail in details]

story=[p(e(d['name']),'name'),p(e(d['title'])+' | '+e(d['specialisms']),'role'),
 p(' | '.join([e(d['location']), link(d['email'],'mailto:'+d['email']),
               link('Portfolio',d['website']),link('GitHub',d['github']),link('LinkedIn',d['linkedin'])]),'contact'),
 Spacer(1,5),HRFlowable(width='100%',thickness=.6,color=colors.HexColor('#CBD4DD')),Spacer(1,7),p(e(d['summary']))]

story.append(p('EXPERIENCE','section'))
for job in d['experience']:
    story.append(p(e(job['company']) + ' | ' + e(job['role']), 'job'))
    details = job_details(job)
    details.extend(link(item['label'], item['url']) for item in job.get('links', []))
    story.append(p(' | '.join(details), 'meta'))
    for bullet in job['bullets']:
        story.append(Paragraph(e(bullet), styles['bullet'], bulletText='\u2022'))
    story.append(Spacer(1, 3))

story.append(p('SELECTED ENGINEERING WORK','section'))
for project in d['projects']:
    heading = '<b>' + link(project['name'], project['url']) + '</b> | ' + e(project['status'])
    story.append(p(heading + '<br/>' + e(project['text']), 'project'))

story.append(p('TECHNICAL EXPERTISE','section'))
for skill in d['skills']:
    story.append(p('<b>' + e(skill['label']) + '</b> | ' + e(skill['text']), 'skill'))
story.extend([p('EDUCATION','section'),p(e(d['education']),'skill')])

doc=SimpleDocTemplate(str(out),pagesize=A4,rightMargin=38,leftMargin=38,topMargin=29,bottomMargin=29,title='Zakhar Pashkin - Senior ML Engineer',author='Zakhar Pashkin',subject=d['specialisms'])
doc.build(story)

# The website and PDF use the same content, preventing mismatched resume versions.
resume_dir=repo/'public/resume';resume_dir.mkdir(exist_ok=True)
canonical='https://zack-dev-cm.github.io/resume/zakhar-pashkin-senior-ml-engineer.html'
schema={'@context':'https://schema.org','@type':'ProfilePage','url':canonical,'dateModified':d['updated'],'mainEntity':{'@type':'Person','name':d['name'],'jobTitle':d['title'],'url':d['website'],'sameAs':[d['github'],d['linkedin']],'worksFor':{'@type':'Organization','name':'Riverstart'}}}
parts=['<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
 '<title>Zakhar Pashkin - Senior ML Engineer Resume</title><meta name="description" content="Senior ML Engineer resume: computer vision, OCR and model serving, with work at Carb Manager, CFT and Dermaself, and published profiling and DICOM contributions.">',
 '<link rel="canonical" href="'+canonical+'"><script type="application/ld+json">'+json.dumps(schema)+'</script>',
 '<style>body{margin:0;background:#edf1f4;color:#243444;font:16px/1.55 Arial,sans-serif}main{max-width:850px;margin:36px auto;padding:48px;background:white}h1{font-size:32px;margin:0;color:#142436}h2{font-size:17px;color:#186078;margin-top:28px}h3{font-size:17px;margin:18px 0 2px}p{margin:7px 0}a{color:#186078;text-underline-offset:3px}li{margin-bottom:8px}.meta{color:#526273;font-size:14px}.actions{display:flex;gap:20px;flex-wrap:wrap;margin:20px 0;padding-bottom:20px;border-bottom:1px solid #cbd4dd}a:focus-visible{outline:3px solid #186078;outline-offset:4px}@media(max-width:640px){main{margin:0;padding:26px 22px}h1{font-size:28px}}@media print{body{background:white}main{margin:0;padding:0}.actions{display:none}h2,h3{break-after:avoid}li{break-inside:avoid}}</style></head><body><main>',
 '<h1>'+e(d['name'])+'</h1><p><strong>'+e(d['title'])+' | '+e(d['specialisms'])+'</strong></p>',
 '<p class="meta">'+e(d['location'])+' | <a href="mailto:'+e(d['email'])+'">'+e(d['email'])+'</a></p>',
 '<nav class="actions" aria-label="Resume links"><a href="/resume/zakhar-pashkin-senior-ml-engineer.pdf">Download PDF</a><a href="/">Portfolio</a><a href="'+d['github']+'">GitHub</a><a href="'+d['linkedin']+'">LinkedIn</a></nav>',
 '<p>'+e(d['summary'])+'</p><h2>Experience</h2>']
for job in d['experience']:
    heading = e(job['company']) + ' | ' + e(job['role'])
    details = job_details(job)
    details.extend('<a href="' + e(item['url']) + '">' + e(item['label']) + '</a>' for item in job.get('links', []))
    parts += ['<section><h3>' + heading + '</h3><p class="meta">' + ' | '.join(details) + '</p><ul>']
    parts += ['<li>' + e(bullet) + '</li>' for bullet in job['bullets']]
    parts += ['</ul></section>']
parts += ['<h2>Selected engineering work</h2>']
for project in d['projects']:
    parts += ['<section><h3><a href="' + e(project['url']) + '">' + e(project['name']) + '</a></h3>'
              '<p class="meta">' + e(project['status']) + '</p><p>' + e(project['text']) + '</p></section>']
parts += ['<h2>Technical expertise</h2>']
for skill in d['skills']:
    parts += ['<p><strong>' + e(skill['label']) + '</strong> | ' + e(skill['text']) + '</p>']
parts+=['<h2>Education</h2><p>'+e(d['education'])+'</p></main></body></html>']
html_out='\n'.join(parts)
(resume_dir/'zakhar-pashkin-senior-ml-engineer.html').write_text(html_out)
(resume_dir/'zakhar-pashkin-senior-ml-engineer.pdf').write_bytes(out.read_bytes())
# Keep existing download destinations valid and current.
for old in ['zakhar-pashkin-ai-product-engineer-resume','zakhar-pashkin-senior-computer-vision-engineer']:
 (resume_dir/(old+'.pdf')).write_bytes(out.read_bytes())
 (resume_dir/(old+'.html')).write_text(html_out)
print(out)

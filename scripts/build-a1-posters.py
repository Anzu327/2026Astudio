"""Build two fully vector A1 companion posters. No image rasterization or font dependency in SVG."""
from pathlib import Path
import math,re,struct,json
from reportlab.pdfgen import canvas
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase import pdfmetrics
from reportlab.lib.colors import CMYKColor
from pypdf import PdfReader,PdfWriter
from pypdf.generic import RectangleObject
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'output/poster'; OUT.mkdir(parents=True,exist_ok=True)
FONT=TTFont('PosterBodoni',str(ROOT/'public/assets/bodoni.ttf'));pdfmetrics.registerFont(FONT)
FACE=FONT.face; GLYF=FACE.get_table('glyf'); U=FACE.unitsPerEm
MM=72/25.4

def glyph(ch):
    gid=FACE.charToGlyph[ord(ch)]; data=GLYF[FACE.glyphPos[gid]:FACE.glyphPos[gid+1]]
    if len(data)<10:return []
    n=struct.unpack_from('>h',data)[0]
    if n<=0: return []
    ends=list(struct.unpack_from('>'+str(n)+'H',data,10)); off=10+2*n
    ilen=struct.unpack_from('>H',data,off)[0]; off+=2+ilen; count=ends[-1]+1; flags=[]
    while len(flags)<count:
        f=data[off];off+=1;flags.append(f)
        if f&8: repeat=data[off];off+=1;flags.extend([f]*repeat)
    coords=[]
    for short,same in [(2,16),(4,32)]:
        vals=[];v=0
        for f in flags:
            if f&short: d=data[off];off+=1;d=d if f&same else -d
            elif f&same:d=0
            else:d=struct.unpack_from('>h',data,off)[0];off+=2
            v+=d;vals.append(v)
        coords.append(vals)
    pts=[(coords[0][i],coords[1][i],bool(flags[i]&1)) for i in range(count)]
    result=[]; start=0
    for end in ends:result.append(pts[start:end+1]);start=end+1
    return result

def word_path(word,x,y,w,h):
    contours=[]; advance=0
    for ch in word:
        contours += [[(a+advance,b,on) for a,b,on in ct] for ct in glyph(ch)]
        advance+=FACE.charWidths[ord(ch)]*U/1000
    minx=min(p[0] for ct in contours for p in ct); maxx=max(p[0] for ct in contours for p in ct)
    miny=min(p[1] for ct in contours for p in ct); maxy=max(p[1] for ct in contours for p in ct)
    def xy(p):return (x+(p[0]-minx)/(maxx-minx)*w,y+(maxy-p[1])/(maxy-miny)*h)
    cmds=[]
    for ct in contours:
        # Insert midpoint between adjacent off-curve points to make quadratic contours explicit.
        expanded=[]
        for i,p in enumerate(ct):
            expanded.append(p); q=ct[(i+1)%len(ct)]
            if not p[2] and not q[2]:expanded.append(((p[0]+q[0])/2,(p[1]+q[1])/2,True))
        first=next(i for i,p in enumerate(expanded) if p[2]); seq=expanded[first:]+expanded[:first];seq.append(seq[0])
        a=xy(seq[0]);cmds.append(('M',*a));i=1
        while i<len(seq):
            p=seq[i]
            if p[2]:cmds.append(('L',*xy(p)));i+=1
            else:
                b=xy(p);c=xy(seq[i+1]);cmds.append(('C',a[0]+2/3*(b[0]-a[0]),a[1]+2/3*(b[1]-a[1]),c[0]+2/3*(b[0]-c[0]),c[1]+2/3*(b[1]-c[1]),*c));i+=2
            a=xy(seq[i-1])
        cmds.append(('Z',))
    return cmds

def parse(s):
    tokens=re.findall(r'[MLCZ]|[-+]?(?:\d*\.)?\d+',s);out=[];i=0
    while i<len(tokens):
        op=tokens[i];i+=1;n={'M':2,'L':2,'C':6,'Z':0}[op];out.append((op,*map(float,tokens[i:i+n])));i+=n
    return out

def cmyk(h):
    r,g,b=[int(h[i:i+2],16)/255 for i in (1,3,5)];k=1-max(r,g,b)
    return CMYKColor(0 if k==1 else (1-r-k)/(1-k),0 if k==1 else (1-g-k)/(1-k),0 if k==1 else (1-b-k)/(1-k),k)

class Art:
    def __init__(self,name,palette):
        self.name=name;self.pal=palette;self.svg=[]
        self.pdfpath=OUT/(name+'-A1-bleed.pdf');self.c=canvas.Canvas(str(self.pdfpath),pagesize=(600*MM,847*MM),pageCompression=1)
        self.c.setTitle('CARAPACE | '+name+' | A1');self.c.setAuthor('CARAPACE')
        self.c.translate(3*MM,844*MM);self.c.scale(MM,-MM)
    def path(self,d,fill=None,stroke=None,sw=1):
        if isinstance(d,str):d=parse(d)
        p=self.c.beginPath()
        for cmd in d:
            op,*a=cmd
            {'M':p.moveTo,'L':p.lineTo,'C':p.curveTo,'Z':p.close}[op](*a)
        if fill:self.c.setFillColor(cmyk(fill))
        if stroke:self.c.setStrokeColor(cmyk(stroke));self.c.setLineWidth(sw)
        self.c.drawPath(p,fill=bool(fill),stroke=bool(stroke),fillMode=1)
        ds=' '.join(op+' '+' '.join(f'{v:.4f}' for v in a) for op,*a in d)
        self.svg.append(f'<path d="{ds}" fill="{fill or "none"}" stroke="{stroke or "none"}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"/>')
    def ellipse(self,cx,cy,rx,ry,fill=None,stroke=None,sw=1):
        k=.5522847498
        self.path([('M',cx+rx,cy),('C',cx+rx,cy+k*ry,cx+k*rx,cy+ry,cx,cy+ry),('C',cx-k*rx,cy+ry,cx-rx,cy+k*ry,cx-rx,cy),('C',cx-rx,cy-k*ry,cx-k*rx,cy-ry,cx,cy-ry),('C',cx+k*rx,cy-ry,cx+rx,cy-k*ry,cx+rx,cy),('Z',)],fill,stroke,sw)
    def group(self,name):self.svg.append(f'<g id="{name}">')
    def endgroup(self):self.svg.append('</g>')
    def word(self,text,x,y,w,h,color):self.path(word_path(text,x,y,w,h),color)
    def finish(self):
        self.c.showPage();self.c.save();r=PdfReader(str(self.pdfpath));page=r.pages[0]
        page.trimbox=RectangleObject([3*MM,3*MM,597*MM,844*MM]);page.bleedbox=RectangleObject([0,0,600*MM,847*MM]);w=PdfWriter();w.add_page(page);w.add_metadata({'/Title':'CARAPACE '+self.name+' — A1 vector poster','/Subject':'A1 trim 594 x 841 mm; 3 mm bleed; DeviceCMYK vector artwork; no output intent'})
        with self.pdfpath.open('wb') as f:w.write(f)
        svg='<svg xmlns="http://www.w3.org/2000/svg" width="594mm" height="841mm" viewBox="0 0 594 841">\n<title>CARAPACE '+self.name+'</title>\n'+ '\n'.join(self.svg)+'\n</svg>'
        (OUT/(self.name+'-A1-editable.svg')).write_text(svg)

PALETTES={
'CARAPACE-normal':dict(bg='#123831',field='#204a40',type='#b9a2cf',shell='#e8ead1',rib='#55436b',leaf='#91b39a',accent='#d5dba5',ring='#b9a2cf',line='#dce3cc'),
'CARAPACE-reversed':dict(bg='#f3eddf',field='#e7d6d8',type='#412442',shell='#533351',rib='#f3eddf',leaf='#9eaa80',accent='#dee4a8',ring='#ae859f',line='#6b4664')}

def build(name,p):
    a=Art(name,p)
    a.group('paper');a.path('M -3 -3 L 597 -3 L 597 844 L -3 844 Z',p['bg']);a.endgroup()
    a.group('large-color-fields')
    # Broad quiet contours replace the former tiny forest/root texture.
    a.path('M -3 360 C 75 289 139 309 208 383 C 318 503 462 294 597 348 L 597 844 L -3 844 Z',p['field'])
    a.endgroup()
    a.group('CARAPACE-outlined-display')
    a.word('CARA',14,32,565,323,p['type']);a.word('PACE',14,514,565,309,p['type'])
    a.endgroup()
    a.group('orbital-structure')
    a.ellipse(297,438,235,211,None,p['ring'],3.5)
    a.path('M -10 396 C 68 287 158 252 336 277 C 506 300 641 458 578 549 C 533 611 404 627 300 586',None,p['accent'],2)
    a.endgroup()
    a.group('broad-botanical-contours')
    # Six broad plant fronds. Closed smooth silhouettes, no fragmented twigs.
    for d in [
    'M 198 465 C 152 402 155 336 174 286 C 182 357 209 373 213 420 C 217 448 207 460 198 465 Z',
    'M 190 478 C 126 453 117 403 108 354 C 143 391 191 403 190 478 Z',
    'M 218 471 C 205 403 222 347 244 322 C 239 370 254 404 234 451 Z',
    'M 388 461 C 416 404 410 347 429 302 C 447 372 443 417 405 473 Z',
    'M 401 480 C 437 422 464 424 484 365 C 496 419 467 474 401 480 Z',
    'M 375 469 C 352 412 379 368 366 334 C 410 370 405 428 390 464 Z']:
        a.path(d,p['leaf'])
    a.path('M 296 554 C 269 586 230 584 207 621 C 244 608 270 618 298 584 C 308 630 326 647 351 665 C 341 631 321 604 324 563 Z',p['leaf'])
    a.path('M 319 561 C 361 589 392 563 418 596 C 377 584 354 614 319 581 Z',p['leaf'])
    a.endgroup()
    a.group('continuous-shell')
    # A single calm scalloped shell. Broad lobes and seven flowing ribs.
    shell='M 118 492 C 140 480 153 454 173 448 C 194 441 209 422 226 400 C 245 377 264 369 284 340 C 292 328 302 328 311 342 C 329 370 349 379 366 402 C 387 430 403 442 424 449 C 445 454 451 482 477 493 C 452 518 433 517 411 534 C 391 549 371 541 349 558 C 328 571 310 559 297 566 C 278 573 260 557 240 558 C 218 558 204 540 183 538 C 160 536 142 520 118 492 Z'
    a.path(shell,p['shell'],p['rib'],1.3)
    ribs=[
    'M 286 357 C 258 413 198 461 139 490',
    'M 290 369 C 273 427 221 489 182 522',
    'M 295 382 C 287 445 263 510 244 547',
    'M 301 382 C 307 448 319 510 319 550',
    'M 309 368 C 332 431 365 495 401 523',
    'M 315 359 C 350 417 415 468 455 491']
    for d in ribs:a.path(d,None,p['rib'],2.1)
    a.path('M 139 501 C 200 515 245 543 296 547 C 350 543 399 515 456 503',None,p['rib'],1.3)
    a.endgroup()
    a.group('flow-ribbons')
    a.path('M -8 299 C 65 317 128 257 183 279 C 215 292 176 329 211 348 C 246 368 288 368 310 402 C 337 443 377 422 400 452 C 423 484 371 518 403 544 C 446 577 529 511 605 538',None,p['accent'],6.2)
    a.path('M -5 299 C 66 317 128 257 183 279 C 215 292 176 329 211 348 C 246 368 288 368 310 402 C 337 443 377 422 400 452 C 423 484 371 518 403 544 C 446 577 529 511 605 538',None,p['bg'],.65)
    a.path('M 11 781 C 145 736 225 784 338 755 C 459 724 512 659 590 676',None,p['accent'],1.1)
    a.endgroup()
    a.group('editorial-topline')
    a.word('AN ATLAS OF INNER WORLDS',22,12,205,4.6,p['line'])
    a.word('CARAPACE',510,12,61,4.6,p['line'])
    a.endgroup();a.finish()

for name,p in PALETTES.items():build(name,p)
print('Built matched vector A1 posters, 3 mm bleed, outlined text, CMYK PDFs and RGB SVGs.')

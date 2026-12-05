from pathlib import Path
from svglib.svglib import svg2rlg
from reportlab.graphics import renderPDF
from reportlab.pdfgen import canvas
from reportlab.lib.colors import Color,CMYKColor
from pypdf import PdfReader,PdfWriter
from pypdf.generic import RectangleObject
R=Path(__file__).resolve().parents[1]/'output/poster/source-faithful';mm=72/25.4
for variant in ['normal','reversed']:
 p=R/f'CARAPACE-{variant}-A1-paths.svg'
 s=p.read_text().replace('width="2245.03937" height="3178.58268"','width="1683.77953" height="2383.93701"')
 p.write_text(s)
 d=svg2rlg(str(p))
 def convert(group):
  for attr in ['fillColor','strokeColor']:
   c=getattr(group,attr,None)
   if isinstance(c,Color) and not isinstance(c,CMYKColor):
    k=1-max(c.red,c.green,c.blue);den=1-k
    setattr(group,attr,CMYKColor((1-c.red-k)/den if den else 0,(1-c.green-k)/den if den else 0,(1-c.blue-k)/den if den else 0,k))
  for g in getattr(group,'contents',[]):convert(g)
 convert(d)
 out=R/f'CARAPACE-{variant}-A1-bleed.pdf'
 c=canvas.Canvas(str(out),pagesize=(600*mm,847*mm),pageCompression=1)
 c.setTitle(f'CARAPACE {variant} | selected source edition | A1')
 c.scale(600*mm/d.width,847*mm/d.height);renderPDF.draw(d,c,0,0);c.showPage();c.save()
 page=PdfReader(out).pages[0];page.trimbox=RectangleObject([3*mm,3*mm,597*mm,844*mm]);page.bleedbox=RectangleObject([0,0,600*mm,847*mm]);w=PdfWriter();w.add_page(page);w.add_metadata({'/Title':f'CARAPACE {variant} A1 source-faithful paths','/Subject':'Curve-traced source artwork; 594 x 841 mm trim; 3 mm bleed; DeviceCMYK without printer ICC output intent'})
 with out.open('wb') as f:w.write(f)
 print(variant,'raster images',len(list(page.images)),'page mm',round(float(page.mediabox.width)/mm,2),round(float(page.mediabox.height)/mm,2),'trim mm',round(float(page.trimbox.width)/mm,2),round(float(page.trimbox.height)/mm,2))

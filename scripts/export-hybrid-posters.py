from pathlib import Path
from lxml import etree
from svglib.svglib import svg2rlg
from reportlab.graphics import renderPDF
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from reportlab.lib.colors import Color,CMYKColor
from pypdf import PdfReader,PdfWriter
from pypdf.generic import RectangleObject
from PIL import Image
import io,json
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'output/poster/hybrid';mm=72/25.4
report=[]
for variant in ['normal','reversed']:
 svg=OUT/f'CARAPACE-{variant}-A1-layered.svg';tree=etree.fromstring(svg.read_bytes(),parser=etree.XMLParser(huge_tree=True));ns={'s':'http://www.w3.org/2000/svg'}
 for img in tree.xpath('//s:image',namespaces=ns):img.getparent().remove(img)
 vector=etree.tostring(tree);d=svg2rlg(io.BytesIO(vector))
 def cmyk(group):
  for attr in ['fillColor','strokeColor']:
   col=getattr(group,attr,None)
   if isinstance(col,Color) and not isinstance(col,CMYKColor):
    k=1-max(col.red,col.green,col.blue);z=1-k
    setattr(group,attr,CMYKColor((1-col.red-k)/z if z else 0,(1-col.green-k)/z if z else 0,(1-col.blue-k)/z if z else 0,k,alpha=col.alpha))
  for g in getattr(group,'contents',[]):cmyk(g)
 cmyk(d)
 path=OUT/f'CARAPACE-{variant}-A1-bleed.pdf';c=canvas.Canvas(str(path),pagesize=(600*mm,847*mm),pageCompression=1)
 c.setTitle(f'CARAPACE {variant} | clean lettering / hybrid A1')
 c.drawImage(str(OUT/f'{variant}-forest-300ppi.jpg'),0,0,width=600*mm,height=847*mm)
 c.saveState();c.translate(3*mm,3*mm);c.scale(594*mm/d.width,841*mm/d.height);renderPDF.draw(d,c,0,0);c.restoreState();c.showPage();c.save()
 r=PdfReader(path);page=r.pages[0];page.trimbox=RectangleObject([3*mm,3*mm,597*mm,844*mm]);page.bleedbox=RectangleObject([0,0,600*mm,847*mm]);w=PdfWriter();w.add_page(page);w.add_metadata({'/Title':f'CARAPACE {variant} A1 hybrid edition','/Subject':'Clean outlined display / intentional vector shell; 300 ppi native soft forest background; 3 mm bleed; RGB raster and CMYK vectors; unprofiled color proof'})
 with path.open('wb') as f:w.write(f)
 p=PdfReader(path).pages[0];images=[]
 for v in p['/Resources']['/XObject'].get_object().values():
  v=v.get_object()
  if v.get('/Subtype')=='/Image':images.append({'width':v['/Width'],'height':v['/Height'],'ppiX':round(v['/Width']/600*25.4,2),'ppiY':round(v['/Height']/847*25.4,2)})
 entry={'variant':variant,'trim_mm':[round(float(p.trimbox.width)/mm,3),round(float(p.trimbox.height)/mm,3)],'media_mm':[round(float(p.mediabox.width)/mm,3),round(float(p.mediabox.height)/mm,3)],'vectorPaths':len(tree.xpath('//s:path',namespaces=ns)),'rasterImages':images,'color':'RGB background; CMYK vector ink; no printer output intent'}
 report.append(entry);print(entry,flush=True)
(OUT/'preflight.json').write_text(json.dumps(report,indent=2))

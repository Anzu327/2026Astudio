"""Split embedded photo into seamless, native-resolution image fills for Figma import.
This changes asset packaging only, not artwork; each source crop remains <= 2505 px.
"""
from pathlib import Path
from lxml import etree
from PIL import Image
from io import BytesIO
import base64,json
R=Path(__file__).resolve().parents[1]/'output/poster/hybrid';ns='http://www.w3.org/2000/svg'
for variant in ['normal','reversed']:
 src=R/f'CARAPACE-{variant}-A1-layered.svg';root=etree.fromstring(src.read_bytes(),parser=etree.XMLParser(huge_tree=True));img=root.find('.//{'+ns+'}image');group=img.getparent();group.remove(img);group.set('id','Forest-300ppi-seamless-image-fills')
 image=Image.open(R/f'{variant}-forest-300ppi.jpg').convert('RGB');w,h=image.size;dims=[]
 for row in range(4):
  for col in range(4):
   # Four source pixels of overlap prevent pixel hairlines between adjacent fills.
   x0=max(0,w*col//4-4);y0=max(0,h*row//4-4);x1=min(w,w*(col+1)//4+4);y1=min(h,h*(row+1)//4+4)
   crop=image.crop((x0,y0,x1,y1));b=BytesIO();crop.save(b,format='JPEG',quality=98,subsampling=0)
   e=etree.SubElement(group,'{'+ns+'}image');e.set('id',f'Photo-{row+1}-{col+1}');e.set('x',str(1000*x0/w));e.set('y',str(1415.8249158*y0/h));e.set('width',str(1000*(x1-x0)/w));e.set('height',str(1415.8249158*(y1-y0)/h));e.set('preserveAspectRatio','none');e.set('href','data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode());dims.append(crop.size)
 out=R/f'CARAPACE-{variant}-Figma-fullres.svg';out.write_bytes(etree.tostring(root,xml_declaration=True,encoding='UTF-8'))
 print(variant,'embedded native image fills',len(dims),'max dimensions',max(x for x,y in dims),max(y for x,y in dims),'file MB',round(out.stat().st_size/1e6,2))

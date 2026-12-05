from pathlib import Path
from lxml import etree
import copy,json
R=Path(__file__).resolve().parents[1];out=R/'tmp/psd-a1';out.mkdir(parents=True,exist_ok=True)
NAMES={'Atmospheric-forest-300ppi':'01 Forest background','Solid-CARAPACE-custom-lettering':'02 CARAPACE display lettering','Open-orbital-rim':'03 Orbital ring','Seven-broad-seaweed-fronds':'04 Seaweed and leaves','Four-continuous-root-ribbons':'05 Flowing roots','Shell-lower-continuous-lip':'06 Shell lower rim','Smooth-scalloped-shell':'07 Shell and engraved curves','Broad-flowing-ribbons':'08 Water and ribbons','Quiet-orbital-marks':'09 Orbital symbols','Clean-editorial-header':'10 Header typography'}
for v in ['normal','reversed']:
 src=R/f'output/poster/hybrid/CARAPACE-{v}-A1-layered.svg';root=etree.fromstring(src.read_bytes(),etree.XMLParser(huge_tree=True));items=[]
 for i,g in enumerate(root):
  if etree.QName(g).localname!='g':continue
  key=g.attrib['id'];r=etree.Element(root.tag,nsmap=root.nsmap);r.attrib.update(root.attrib);r.set('width','7016');r.set('height','9933');r.append(copy.deepcopy(g));p=out/f'{v}-{len(items):02d}.svg';p.write_bytes(etree.tostring(r))
  items.append({'name':NAMES.get(key,key),'sourceGroup':key,'svg':str(p),'png':str(p.with_suffix('.png'))})
 (out/f'{v}-manifest.json').write_text(json.dumps({'edition':v,'size':[7016,9933],'dpi':300,'layers':items},indent=2))
 print(v,len(items),'layers prepared')

"""Build layered 300 ppi A1 Photoshop documents from the existing poster layers.
Visible shape/text curves are rasterized as independent high-resolution pixel layers.
The original layered SVGs remain the editable vector masters.
"""
from pathlib import Path
from PIL import Image
from psd_tools import PSDImage
from psd_tools.api.layers import PixelLayer
from psd_tools.constants import Resource,Compression
from psd_tools.psd.image_resources import ImageResource,ResoulutionInfo
from psd_tools.psd.image_data import ImageData
import json,gc,sys
ROOT=Path(__file__).resolve().parents[1];TMP=ROOT/'tmp/psd-a1';OUT=ROOT/'output/poster/psd';OUT.mkdir(parents=True,exist_ok=True)
Image.MAX_IMAGE_PIXELS=150_000_000
ICC=Path('/System/Library/ColorSync/Profiles/sRGB Profile.icc').read_bytes()

def metadata(psd):
 psd.image_resources[Resource.RESOLUTION_INFO]=ImageResource(key=Resource.RESOLUTION_INFO,data=ResoulutionInfo(horizontal=300*65536,horizontal_unit=1,width_unit=2,vertical=300*65536,vertical_unit=1,height_unit=2))
 psd.image_resources[Resource.ICC_PROFILE]=ImageResource(key=Resource.ICC_PROFILE,data=ICC)

def cache_composite(psd,merged):
 # Keep the exact Pillow compositing result as the standard PSD merged preview,
 # avoiding an unnecessary float-array recomposite of a 70-megapixel document.
 psd._update_record()
 psd._merged_alpha=True
 info=psd._record.layer_and_mask_information.layer_info
 info.layer_count=-abs(info.layer_count)
 psd._record.image_data=ImageData(compression=Compression.RLE)
 bands=merged.split();planes=[b.tobytes() for b in bands]
 psd._record.image_data.set_data(planes,psd._record.header)
 del planes,bands
 psd._updated=False

if '--smoke' in sys.argv:
 p=PSDImage.new('RGBA',(40,50),color=(0,0,0,0),compression=Compression.ZIP)
 base=Image.new('RGBA',(40,50),'#90aa99');fg=Image.new('RGBA',(10,15),(80,20,80,190));merged=base.copy();merged.alpha_composite(fg,(13,17))
 PixelLayer.frompil(base,p,name='Background',compression=Compression.ZIP);PixelLayer.frompil(fg,p,name='Foreground',left=13,top=17,compression=Compression.ZIP);metadata(p);cache_composite(p,merged);p.save(TMP/'smoke.psd')
 q=PSDImage.open(TMP/'smoke.psd');assert q.size==(40,50) and len(q)==2;assert q.topil().tobytes()==merged.tobytes();assert q[1].topil().getpixel((1,1))==(80,20,80,190);assert q.image_resources.get_data(Resource.RESOLUTION_INFO).horizontal==300*65536
 print('PSD alpha, layer order, merged preview, profile and DPI smoke check passed.');sys.exit()

editions=sys.argv[1:] or ['normal','reversed']
for edition in editions:
 m=json.loads((TMP/f'{edition}-manifest.json').read_text());size=tuple(m['size']);psd=PSDImage.new('RGBA',size,color=(0,0,0,0),compression=Compression.ZIP);metadata(psd);merged=None;details=[]
 for item in m['layers']:
  with Image.open(item['png']) as source:
   source.load();im=source.convert('RGBA')
  bbox=im.getchannel('A').getbbox()
  if bbox is None:raise ValueError('Empty required layer '+item['name'])
  cropped=im.crop(bbox);del im
  if merged is None:merged=Image.new('RGBA',size)
  merged.alpha_composite(cropped,(bbox[0],bbox[1]))
  layer=PixelLayer.frompil(cropped,psd,name=item['name'],left=bbox[0],top=bbox[1],compression=Compression.ZIP)
  details.append({'name':layer.name,'bbox':list(layer.bbox),'hasTransparency':cropped.getextrema()[3]!=(255,255)})
  del cropped;gc.collect();print(edition+': '+item['name']+' stored',flush=True)
 assert merged is not None
 preview=merged.copy();preview.thumbnail((1000,1500),Image.Resampling.LANCZOS);preview.convert('RGB').save(OUT/f'CARAPACE-{edition}-PSD-preview.jpg',quality=94)
 cache_composite(psd,merged);del merged;gc.collect()
 target=OUT/f'CARAPACE-{edition}-A1-300dpi.psd';psd.save(target);del psd;gc.collect()
 verify=PSDImage.open(target,max_alloc_bytes=4_000_000_000);res=verify.image_resources.get_data(Resource.RESOLUTION_INFO)
 assert verify.size==(7016,9933) and len(verify)==10
 assert res.horizontal==300*65536 and res.vertical==300*65536
 assert verify.image_resources.get_data(Resource.ICC_PROFILE)==ICC
 # Decode every stored layer to verify channel integrity, extents, alpha and names.
 for layer,expected in zip(verify,details):
  assert layer.name==expected['name'] and list(layer.bbox)==expected['bbox']
  im=layer.topil();assert im is not None and im.size==(layer.right-layer.left,layer.bottom-layer.top);im.load();del im;gc.collect()
 composite=verify.topil();assert composite.size==verify.size
 composite.thumbnail((1000,1500),Image.Resampling.LANCZOS);composite.convert('RGB').save(OUT/f'CARAPACE-{edition}-PSD-reopened-preview.jpg',quality=94)
 report={'file':target.name,'size_px':list(verify.size),'dpi':[300,300],'approx_mm':[7016/300*25.4,9933/300*25.4],'mode':'RGB, 8 bit, sRGB profile','layers':details,'layer_count':len(verify),'bytes':target.stat().st_size,'reopened_and_decoded':True,'type':'Independent pixel layers; lettering is outlined artwork, not live editable text','bleed':'A1 trim canvas; use the existing bleed PDF for print-house bleed requirements.'}
 (OUT/f'{edition}-psd-verification.json').write_text(json.dumps(report,indent=2))
 print('VERIFIED '+target.name+' '+str(round(target.stat().st_size/1024/1024,1))+' MiB',flush=True);del verify,composite;gc.collect()

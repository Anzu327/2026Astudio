from pathlib import Path
from PIL import Image,ImageChops
from psd_tools import PSDImage
from psd_tools.constants import Compression
from psd_tools.psd.image_data import ImageData
import gc,json
r=Path(__file__).resolve().parents[1]/'output/poster/psd';Image.MAX_IMAGE_PIXELS=150_000_000
for v in ['normal','reversed']:
 target=r/f'CARAPACE-{v}-A1-300dpi.psd';psd=PSDImage.open(target,max_alloc_bytes=4_000_000_000)
 merged=psd.topil();bands=merged.split();planes=[b.tobytes() for b in bands];psd._record.image_data=ImageData(compression=Compression.RLE);psd._record.image_data.set_data(planes,psd._record.header);del planes,bands,merged;gc.collect()
 tmp=target.with_suffix('.compat.psd');psd.save(tmp);del psd;gc.collect()
 with Image.open(tmp) as im:
  assert im.size==(7016,9933) and im.format=='PSD';im.load();im.thumbnail((1000,1500),Image.Resampling.LANCZOS);im.convert('RGB').save(r/f'CARAPACE-{v}-PSD-independent-preview.jpg',quality=94)
 q=PSDImage.open(tmp,max_alloc_bytes=4_000_000_000);assert len(q)==10;del q;gc.collect()
 tmp.replace(target);p=r/f'{v}-psd-verification.json';m=json.loads(p.read_text());m.update({'bytes':target.stat().st_size,'independent_decoder':'Pillow PSD parser and full merged image decode passed','merged_preview_compression':'RLE for broad compatibility','layer_compression':'ZIP'});p.write_text(json.dumps(m,indent=2));print('COMPATIBLE',target.name,round(target.stat().st_size/1024/1024,1),'MiB',flush=True)

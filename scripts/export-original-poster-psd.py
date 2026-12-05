"""Preserve the supplied poster while exporting an enlarged A1 PSD."""
from pathlib import Path
import gc
import json
import sys
from PIL import Image, ImageFilter
from psd_tools import PSDImage
from psd_tools.api.layers import PixelLayer
from psd_tools.constants import Resource, Compression
from psd_tools.psd.image_resources import ImageResource, ResoulutionInfo
from psd_tools.psd.image_data import ImageData

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output/poster/psd'
OUT.mkdir(parents=True, exist_ok=True)
SOURCE = Path('/Users/fred/.codex/generated_images/01a14cef-7510-7ba0-80bc-f3397521256e/exec-b088bc14-bc94-43f2-a48e-793bacd10821.png')
TARGET = OUT / 'CARAPACE-original-green-A1-300dpi.psd'
if len(sys.argv) > 1:
    SOURCE = Path(sys.argv[1]).resolve()
    TARGET = OUT / (sys.argv[2] + '.psd')
STEM = TARGET.stem
SIZE = (7016, 9933)
ICC = Path('/System/Library/ColorSync/Profiles/sRGB Profile.icc').read_bytes()
Image.MAX_IMAGE_PIXELS = 150_000_000

with Image.open(SOURCE) as source:
    original_size = source.size
    # A gentle source-scale sharpen avoids artificial outlines at A1 scale.
    sharpened = source.convert('RGB').filter(ImageFilter.UnsharpMask(radius=0.65, percent=65, threshold=3))
    image = sharpened.resize(SIZE, Image.Resampling.LANCZOS).convert('RGBA')
    del sharpened
print('A1 enlargement complete', flush=True)

psd = PSDImage.new('RGBA', SIZE, color=(0, 0, 0, 0), compression=Compression.ZIP)
PixelLayer.frompil(image, psd, name='Original poster — enlarged + gentle sharpening', compression=Compression.ZIP)
psd.image_resources[Resource.RESOLUTION_INFO] = ImageResource(key=Resource.RESOLUTION_INFO, data=ResoulutionInfo(horizontal=300*65536, horizontal_unit=1, width_unit=2, vertical=300*65536, vertical_unit=1, height_unit=2))
psd.image_resources[Resource.ICC_PROFILE] = ImageResource(key=Resource.ICC_PROFILE, data=ICC)
psd._update_record()
psd._merged_alpha = True
info = psd._record.layer_and_mask_information.layer_info
info.layer_count = -abs(info.layer_count)
psd._record.image_data = ImageData(compression=Compression.RLE)
planes = [band.tobytes() for band in image.split()]
psd._record.image_data.set_data(planes, psd._record.header)
del planes, image
psd._updated = False
psd.save(TARGET)
del psd
gc.collect()
print('PSD saved; checking independently', flush=True)

check = PSDImage.open(TARGET, max_alloc_bytes=4_000_000_000)
assert check.size == SIZE and len(check) == 1
assert check.image_resources.get_data(Resource.RESOLUTION_INFO).horizontal == 300*65536
assert check.image_resources.get_data(Resource.ICC_PROFILE) == ICC
layer = check[0].topil()
assert layer.size == SIZE
del layer, check
gc.collect()
with Image.open(TARGET) as independent:
    independent.load()
    assert independent.size == SIZE
    independent.thumbnail((848, 1200), Image.Resampling.LANCZOS)
    independent.convert('RGB').save(OUT / (STEM + '-preview.jpg'), quality=94)

report = {'source': str(SOURCE), 'source_pixels': original_size, 'file': str(TARGET), 'pixels': SIZE, 'ppi': 300, 'trim_mm': [594, 841], 'profile': 'sRGB', 'layers': 1, 'processing': 'Gentle unsharp mask then Lanczos enlargement; no generative reconstruction', 'limitation': 'Enlargement does not restore genuine source detail; image remains flattened artwork, without editable type or separate illustration elements.', 'bytes': TARGET.stat().st_size, 'verified': 'psd_tools layer decoding and independent Pillow PSD decoding'}
(OUT / (STEM + '-verification.json')).write_text(json.dumps(report, ensure_ascii=False, indent=2))
print(json.dumps(report, ensure_ascii=False), flush=True)

from pathlib import Path
import vtracer,re,xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]/'output/poster/source-faithful'
for palette in ['normal','reversed']:
    src=root/f'{palette}-source.png';out=root/f'CARAPACE-{palette}-A1-paths.svg'
    vtracer.convert_image_to_svg_py(str(src),str(out),colormode='color',hierarchical='stacked',mode='spline',filter_speckle=6,color_precision=5,layer_difference=20,corner_threshold=60,length_threshold=2.5,max_iterations=10,splice_threshold=45,path_precision=2)
    text=out.read_text(); size=re.search(r'width="(\d+)" height="(\d+)"',text);w,h=map(int,size.groups())
    text=text.replace(size.group(0),f'width="1683.77953" height="2383.93701" viewBox="0 0 {w} {h}"')
    text=text.replace('<svg ', '<svg data-trim-mm="594x841" ',1)
    out.write_text(text)
    print(palette,'vector paths',text.count('<path '),'size MB',round(len(text)/1e6,2))

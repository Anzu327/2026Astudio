from pathlib import Path
import re
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
R=Path(__file__).resolve().parents[1];F=TTFont(R/'public/assets/bodoni.ttf');G=F.getGlyphSet();C=F.getBestCmap();U=F['head'].unitsPerEm

def text(s,x,top,width,height,fill):
 entries=[];adv=0;allpts=[]
 for ch in s:
  name=C.get(ord(ch));pen=SVGPathPen(G);G[name].draw(pen);d=pen.getCommands();entries.append(f'<path d="{d}" transform="translate({adv} 0)"/>');adv+=G[name].width
 # Bodoni uppercase cap height and ascender used for this header.
 scaleX=width/adv;scaleY=height/1450
 return f'<g aria-label="{s}" fill="{fill}" transform="translate({x} {top+height}) scale({scaleX} {-scaleY})">'+''.join(entries)+'</g>'
for variant,bg,ink in [('normal','#cfddbf','#193a32'),('reversed','#f5e8db','#44233f')]:
 p=R/'output/poster/source-faithful'/f'CARAPACE-{variant}-A1-paths.svg';s=p.read_text();a=s.index('> ',s.index('<svg')) if '> ' in s[s.index('<svg'):s.index('<svg')+240] else -1
 # Keep all source-derived body paths, replace illegible auto-traced small header.
 begin=s.index('>',s.index('<svg'))+1;end=s.rindex('</svg>');body=s[begin:end]
 header=f'<defs><clipPath id="body-clip"><rect x="0" y="42" width="1054" height="1450"/></clipPath></defs><g id="source-artwork" clip-path="url(#body-clip)">{body}</g>'
 header+=f'<g id="reconstructed-editorial-header"><path fill="{bg}" d="M0 0H1054V42H0Z"/>'
 header+=text('AN ATLAS OF INNER WORLDS',40,16,334,14,ink)
 header+=text('An Interactive Art Book',782,16,234,14,ink)
 header+=f'<g fill="none" stroke="{ink}" stroke-width=".7"><path d="M389 23H480 M591 23H765"/><circle cx="533" cy="23" r="13"/><circle cx="491" cy="23" r="5"/><circle cx="576" cy="23" r="5"/><path d="M511 12V34 M554 12V34"/></g></g>'
 p.write_text(s[:begin]+header+'</svg>')
 print('Reconstructed clean header:',variant)

"""CARAPACE: intentional vector artwork over a native 300 ppi atmospheric raster.
No whole-image tracing, raster upscaling or reused fragmented paths.
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter,ImageOps,ImageChops
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
import math,random,base64,io,json
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'output/poster/hybrid';OUT.mkdir(exist_ok=True,parents=True)
W,H=1000,1415.8249158
PX,PY=7087,10004 # 600 x 847 mm media / bleed at 300 ppi
F=TTFont(ROOT/'public/assets/bodoni.ttf'); G=F.getGlyphSet(); CMAP=F.getBestCmap()
PALETTES={
 'normal':dict(top='#d0dfc8',bottom='#7d9e8a',forest='#20483f',far='#87a393',type='#54325f',shell='#eee9d0',shellShade='#c6bec1',shellLine='#62446a',leaf='#8da273',leafDark='#466353',root='#718b65',rim='#b49bc7',ribbon='#f0edcf',ribbonInk='#8c8d73',header='#284639'),
 'reversed':dict(top='#f4ecdf',bottom='#ead2d0',forest='#bc8194',far='#d3a7b0',type='#46203f',shell='#68415f',shellShade='#a67b98',shellLine='#f0e7d5',leaf='#a4aa77',leafDark='#68755c',root='#8c9768',rim='#bc8ba6',ribbon='#eeeacb',ribbonInk='#aba37f',header='#48243f')}
def rgb(h):return tuple(int(h[i:i+2],16) for i in (1,3,5))

def forest(name,p):
 path=OUT/f'{name}-forest-300ppi.jpg'
 stamp=OUT/f'{name}-forest-photo-v1.txt'
 if path.exists() and stamp.exists():return path
 png=OUT/f'{name}-forest-300ppi.png'
 if png.exists() and stamp.exists():
  with Image.open(png) as cached:cached.save(path,quality=96,subsampling=0,dpi=(300,300))
  return path
 print('Compositing full-resolution photographic forest:',name,flush=True)
 im=Image.new('RGB',(PX,PY));draw=ImageDraw.Draw(im);a,b=rgb(p['top']),rgb(p['bottom'])
 for y in range(PY):
  t=(y/(PY-1))**.7;draw.line((0,y,PX,y),fill=tuple(round(a[i]*(1-t)+b[i]*t) for i in range(3)))
 source=Image.open(OUT/'sources/whatcom-usda-8256.jpg').convert('L')
 # Source is 8256 px wide: every photographic layer is downsampled, never enlarged.
 ph=round(source.height*PX/source.width);photo=source.resize((PX,ph),Image.Resampling.LANCZOS);del source
 density=ImageOps.invert(photo);del photo
 strength=103 if name=='normal' else 104
 combined=Image.new('L',(PX,PY))
 for j,top in enumerate([0,3450,6900]):
  pic=ImageOps.mirror(density) if j%2 else density
  v=Image.new('L',(1,ph));px=v.load()
  for y in range(ph):
   fade_in=min(1,y/650) if j else 1
   fade_out=min(1,(ph-1-y)/850) if j<2 else 1
   px[0,y]=round(strength*max(0,min(fade_in,fade_out)))
  alpha=v.resize((PX,ph));layer=ImageChops.multiply(pic,alpha);del alpha
  mask=Image.new('L',(PX,PY));mask.paste(layer,(0,top));del layer
  combined=ImageChops.lighter(combined,mask);del mask
 im.paste(rgb(p['forest']),(0,0,PX,PY),combined);del combined,density
 im.save(path,quality=96,subsampling=0,dpi=(300,300));del im;stamp.write_text('USDA / Lance Cheung, CC0, 8256x4640 source; downsampled atmospheric layers, native 300 ppi canvas.')
 return path

def letter(ch,x,y,w,h):
 name=CMAP[ord(ch)];bp=BoundsPen(G);G[name].draw(bp);x0,y0,x1,y1=bp.bounds
 pen=SVGPathPen(G);tp=TransformPen(pen,(w/(x1-x0),0,0,-h/(y1-y0),x-x0*w/(x1-x0),y+y1*h/(y1-y0)));G[name].draw(tp)
 return pen.getCommands()

def smalltext(s,x,y,w,h,color):
 ds=[];advance=0;bounds=[]
 for ch in s:
  name=CMAP[ord(ch)];pen=SVGPathPen(G);G[name].draw(pen);ds.append(f'<path d="{pen.getCommands()}" transform="translate({advance} 0)"/>');advance+=G[name].width
 return f'<g aria-label="{s}" fill="{color}" transform="translate({x} {y+h}) scale({w/advance} {-h/1450})">'+''.join(ds)+'</g>'

class Plate:
 def __init__(self,name,p,bg):
  self.p=p;self.parts=[];self.name=name
  self.parts.append(f'<g id="Atmospheric-forest-300ppi"><image x="0" y="0" width="{W}" height="{H}" preserveAspectRatio="none" href="data:image/jpeg;base64,{base64.b64encode(bg.read_bytes()).decode()}"/></g>')
 def group(self,s):self.parts.append(f'<g id="{s}">')
 def end(self):self.parts.append('</g>')
 def path(self,d,fill='none',stroke='none',sw=1,opacity=None):
  op=f' opacity="{opacity}"' if opacity is not None else ''
  self.parts.append(f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"{op}/>')
 def ellipse(self,x,y,rx,ry,fill='none',stroke='none',sw=1,opacity=None):
  op=f' opacity="{opacity}"' if opacity is not None else ''
  self.parts.append(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{op}/>')
 def finish(self):
  svg=f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1683.779528" height="2383.937008" viewBox="0 0 {W} {H}"><title>CARAPACE — {self.name} — clean hybrid edition</title>'+''.join(self.parts)+'</svg>'
  (OUT/f'CARAPACE-{self.name}-A1-layered.svg').write_text(svg)

def build(name,p):
 bg=forest(name,p);a=Plate(name,p,bg);ink=p['type']
 a.group('Solid-CARAPACE-custom-lettering')
 for ch,x,y,w,h in [('C',20,48,257,568),('A',204,48,307,604),('R',478,52,291,613),('A',727,48,277,620),('P',20,841,283,555),('A',193,1040,350,362),('C',485,1000,342,402),('E',801,863,202,539)]:
  if ch=='A':
   a.parts.append(f'<g id="Custom-A-{int(x)}" transform="translate({x} {y}) scale({w/100} {h/100})" fill="{ink}"><path d="M56 0 C51 22 25 72 4 100 L2 100 C19 70 45 21 54 0 Z"/><path d="M56 0 C66 26 78 57 90 85 C92 92 96 98 100 100 L69 100 C67 92 62 79 58 67 C49 41 45 28 44 22 Z"/><path d="M24 56 C44 51 72 43 70 35 C69 29 56 31 47 34" fill="none" stroke="{ink}" stroke-width=".24"/></g>')
  else:
   a.parts.append(f'<g id="Letter-{ch}-{int(x)}"><path d="{letter(ch,x,y,w,h)}" fill="{ink}"/></g>')
 # Original-reference gestures: a long curved R leg, flowing crossbar and lower C terminal.
 a.path('M 600 285 C 711 278 754 320 822 346 C 897 375 930 405 1007 407 L 1007 416 C 923 411 887 383 818 355 C 744 325 707 290 600 287 Z',ink)
 a.path('M 212 226 C 294 226 328 276 395 273 C 479 268 484 319 435 335 C 384 352 348 347 310 360','none',ink,1.5)
 a.path('M 254 543 C 271 583 212 625 143 639 C 66 655 5 628 -15 660','none',ink,2.5)
 a.path('M 494 1148 C 582 1081 643 1093 713 1136 C 816 1199 884 1233 1017 1181','none',ink,1.6)
 a.path('M 813 872 C 897 865 964 790 982 822 C 1004 858 970 910 930 932','none',ink,3)
 a.end()
 a.group('Open-orbital-rim')
 a.path('M 124 568 C 204 360 441 291 646 356 C 864 424 1010 628 925 870 C 854 1075 613 1209 365 1090 C 196 1009 80 853 92 690','none',p['rim'],7.3)
 a.path('M 100 685 C 50 785 113 912 187 989','none',p['rim'],3)
 a.end()
 a.group('Seven-broad-seaweed-fronds')
 plants=[
 'M 346 796 C 293 741 273 670 302 608 C 326 558 319 529 303 499 C 365 543 367 584 346 628 C 322 679 351 720 379 762 Z',
 'M 315 791 C 264 777 228 711 243 653 C 251 623 252 596 232 572 C 288 594 294 637 281 674 C 267 718 317 741 340 772 Z',
 'M 401 766 C 358 696 353 636 385 581 C 413 533 406 487 391 449 C 449 490 448 539 424 583 C 393 644 421 699 434 744 Z',
 'M 369 767 C 340 733 345 685 329 659 C 375 676 383 702 391 740 Z',
 'M 650 776 C 681 714 694 655 674 607 C 650 555 651 499 688 461 C 670 533 717 554 716 613 C 716 678 695 735 680 787 Z',
 'M 707 790 C 731 725 740 674 731 633 C 724 586 756 546 793 530 C 762 568 774 606 771 646 C 768 718 745 760 734 801 Z',
 'M 752 809 C 772 753 817 715 817 667 C 817 629 845 606 869 593 C 848 632 866 661 849 699 C 824 756 793 784 783 822 Z']
 for i,d in enumerate(plants):a.path(d,p['leaf'] if i%2==0 else p['leafDark'])
 for d in ['M 407 744 C 380 652 417 598 414 527','M 685 753 C 714 660 678 566 690 498','M 738 779 C 771 709 746 622 776 570','M 344 755 C 295 681 329 633 328 578']:
  a.path(d,'none',p['ribbon'],1.2,opacity=.75)
 a.end()
 a.group('Four-continuous-root-ribbons')
 for d in [
 'M 400 902 C 401 969 338 991 339 1046 C 341 1090 394 1115 377 1172 C 413 1133 396 1105 380 1075 C 349 1016 438 979 429 913 Z',
 'M 469 928 C 460 996 466 1039 435 1084 C 405 1130 431 1164 451 1201 C 446 1156 433 1134 469 1099 C 511 1057 489 991 497 935 Z',
 'M 549 930 C 574 981 546 1039 568 1081 C 594 1131 625 1144 609 1216 C 647 1159 623 1121 605 1094 C 562 1031 607 982 579 923 Z',
 'M 620 911 C 669 955 683 976 658 1022 C 636 1066 658 1088 698 1111 C 675 1074 669 1055 693 1026 C 734 977 691 941 653 905 Z']:
  a.path(d,p['root'])
 a.end()
 a.group('Shell-lower-continuous-lip')
 a.path('M 181 829 C 247 831 282 858 349 865 C 405 876 453 881 507 876 C 590 871 680 851 759 832 L 846 842 C 829 878 802 890 778 909 C 758 929 730 912 706 936 C 682 958 658 938 631 956 C 601 977 579 955 551 969 C 520 985 496 962 471 976 C 444 988 416 966 389 968 C 355 972 331 947 308 949 C 273 952 254 919 227 920 C 207 920 188 876 181 851 Z',p['shellShade'],p['shellLine'],1.1)
 a.end()
 a.group('Smooth-scalloped-shell')
 shell='M 176 824 C 211 812 228 782 254 786 C 282 790 300 772 322 743 C 343 720 359 720 377 682 C 390 654 402 622 417 641 C 434 664 438 680 453 657 C 472 629 479 588 499 590 C 519 591 530 636 549 657 C 565 676 576 667 586 648 C 599 623 614 650 627 681 C 645 718 666 715 694 740 C 718 768 739 763 756 791 C 778 812 819 814 850 829 C 828 853 807 855 781 880 C 756 903 736 882 708 909 C 683 936 655 911 629 935 C 602 959 575 933 547 948 C 520 968 493 943 466 952 C 436 964 411 938 384 942 C 350 948 328 918 302 922 C 271 927 251 896 227 897 C 205 897 188 862 176 849 Z'
 a.path(shell,p['shell'],p['shellLine'],1.8)
 # Five generous fold fields, each a single intentional shape.
 folds=[
 'M 476 633 C 454 694 423 755 379 806 C 331 862 277 869 237 875 C 294 871 356 853 403 813 C 449 774 473 708 486 646 Z',
 'M 503 624 C 511 702 491 783 467 849 C 454 891 446 917 442 941 C 471 908 486 869 499 823 C 516 762 520 685 513 642 Z',
 'M 529 657 C 551 736 563 818 592 879 C 601 901 613 916 629 932 C 608 889 596 854 590 815 C 580 751 550 684 529 657 Z',
 'M 598 684 C 641 738 658 807 704 847 C 735 873 752 876 780 880 C 739 862 715 837 696 805 C 667 753 631 704 598 684 Z',
 'M 350 731 C 322 790 265 827 206 844 C 250 843 300 821 332 786 C 348 768 360 746 366 718 Z']
 for d in folds:a.path(d,p['shellShade'])
 ribs=[
 'M 365 718 C 330 769 275 813 204 836',
 'M 395 687 C 365 752 304 823 241 865',
 'M 426 673 C 397 751 350 834 298 906',
 'M 455 657 C 434 742 393 847 361 929',
 'M 480 632 C 465 725 435 850 405 938',
 'M 492 640 C 489 734 472 860 464 945',
 'M 505 634 C 515 730 513 852 522 950',
 'M 520 651 C 539 737 551 859 574 940',
 'M 542 681 C 565 753 580 842 615 925',
 'M 567 684 C 597 754 625 845 661 922',
 'M 592 686 C 627 757 665 841 710 898',
 'M 621 710 C 662 767 704 829 753 877',
 'M 650 734 C 697 781 749 822 805 851']
 for i,d in enumerate(ribs):a.path(d,'none',p['shellLine'],1.7 if i%3 else 2.35)
 # Continuous engraved strokes follow each fold; no stipple or short fragmented paths.
 for d in [
 'M 407 655 C 381 731 326 812 263 882',
 'M 417 667 C 398 737 357 817 314 905',
 'M 477 653 C 451 755 412 866 385 934',
 'M 486 651 C 468 751 447 866 433 941',
 'M 494 651 C 487 754 477 874 482 947',
 'M 505 653 C 514 752 523 863 542 946',
 'M 518 669 C 535 756 551 848 584 938',
 'M 530 685 C 554 772 571 857 605 929',
 'M 582 669 C 611 739 640 830 682 916',
 'M 594 675 C 629 748 665 829 724 894',
 'M 609 695 C 645 759 689 826 762 871',
 'M 638 732 C 679 785 724 825 795 851']:
  a.path(d,'none',p['shellLine'],1.25)
 a.path('M 199 850 C 265 879 324 898 386 921 C 437 940 487 929 522 942 C 566 943 609 921 647 925 C 699 920 756 881 821 850','none',p['shellLine'],1.1)
 a.end()
 a.group('Broad-flowing-ribbons')
 currents=[
 ('M 30 706 C -8 675 20 629 86 601 C 164 568 223 550 293 514 C 369 474 425 434 464 400 C 494 372 478 352 444 350 C 385 347 331 392 287 402',8),
 ('M 287 402 C 356 353 420 331 480 341 C 544 350 548 388 512 419 C 472 453 390 491 335 541',2.5),
 ('M 565 535 C 622 526 642 553 622 577 C 597 607 556 618 567 650 C 578 681 650 686 680 713 C 716 746 681 776 698 810 C 716 846 771 834 788 868 C 809 907 746 933 714 961 C 681 991 688 1025 724 1053 C 770 1088 753 1110 711 1136',16),
 ('M 271 660 C 227 640 240 614 276 610 C 322 604 345 636 392 644 C 441 654 458 677 491 700 C 541 736 615 745 649 774',12),
 ('M 24 1321 C 149 1205 213 1198 304 1233 C 418 1276 521 1356 665 1332 C 795 1310 867 1234 1035 1237',3.5)]
 for d,sw in currents:a.path(d,'none',p['ribbon'],sw)
 # Fine ink spine on the broad current, not a bundle of tiny strands.
 a.path(currents[2][0],'none',p['ribbonInk'],1.2)
 a.end()
 a.group('Quiet-orbital-marks')
 for x,y,s in [(179,164,1),(689,142,.8),(915,516,.7),(153,1012,.75),(918,1081,.75)]:
  a.path(f'M {x} {y-16*s} C {x-1.5*s} {y-3*s} {x-3*s} {y-1.5*s} {x-11*s} {y} C {x-3*s} {y+1.5*s} {x-1.5*s} {y+3*s} {x} {y+16*s} C {x+1.5*s} {y+3*s} {x+3*s} {y+1.5*s} {x+11*s} {y} C {x+3*s} {y-1.5*s} {x+1.5*s} {y-3*s} {x} {y-16*s} Z',ink)
  a.path(f'M {x} {y-67*s} L {x} {y-19*s} M {x} {y+19*s} L {x} {y+69*s}','none',ink,.8)
 a.ellipse(178,181,33,58,'none',ink,.7)
 a.end()
 a.group('Clean-editorial-header')
 a.parts.append(smalltext('AN ATLAS OF INNER WORLDS',37,15,319,13,p['header']))
 a.parts.append(smalltext('An Interactive Art Book',747,15,221,13,p['header']))
 a.path('M 365 23 L 464 23 M 566 23 L 729 23','none',p['header'],.7)
 a.ellipse(510,23,12,12,'none',p['header'],.8);a.ellipse(478,23,4,4,'none',p['header'],.7);a.ellipse(544,23,4,4,'none',p['header'],.7)
 a.end();a.finish()
 print('Built layered composition:',name,flush=True)

if __name__=='__main__':
 for name,p in PALETTES.items():build(name,p)

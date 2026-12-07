import {Background} from './Background';
import {useEffect,useRef,useState} from 'react';
import {createBook,type BookHandle} from './book';
import {allPages,pages,cover,back,lastSpread} from './content';
import {loadAssets,paint,W,H} from './painter';
export function App(){
 const host=useRef<HTMLDivElement>(null),book=useRef<BookHandle|null>(null);const [index,setIndex]=useState(0),[ready,setReady]=useState(false),[error,setError]=useState(false),[reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),[flat,setFlat]=useState<string[]>([]);
 const reducedRef=useRef(reduced);reducedRef.current=reduced;
 const max=lastSpread;const visible=index===0?[cover]:index===max?[back]:[pages[(index-1)*2],pages[(index-1)*2+1]];
 useEffect(()=>{let closed=false;createBook(host.current!, i=>setIndex(i),()=>setReady(true),()=>{setError(true);setReady(true);}).then(b=>{if(closed)b.destroy();else {book.current=b;b.setReduced(reducedRef.current);}}).catch(()=>{setError(true);setReady(true);});return()=>{closed=true;book.current?.destroy();};},[]);
 useEffect(()=>{book.current?.setReduced(reduced);},[reduced]);
 useEffect(()=>{
  const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
  const update=()=>setReduced(preference.matches);
  update();
  preference.addEventListener('change',update);
  return()=>preference.removeEventListener('change',update);
 },[]);
 const go=(d:number)=>{if(error)setIndex(i=>d>0&&i===max?0:Math.max(0,Math.min(max,i+d)));else book.current?.go(d);};
 useEffect(()=>{const fn=(e:KeyboardEvent)=>{if(e.target instanceof Element&&e.target.closest('.hand-camera-debug select, .hand-camera-debug input'))return;if(e.key==='ArrowRight'){e.preventDefault();go(1);}if(e.key==='ArrowLeft'){e.preventDefault();go(-1);}};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn);},[error,max]);

 useEffect(()=>{if(!error)return;let dead=false;loadAssets().then(assets=>{const imgs=allPages.map(p=>{const c=document.createElement('canvas');c.width=W;c.height=H;paint(p,c,assets,{time:20,approach:1,reduced:true});return c.toDataURL();});if(!dead)setFlat(imgs);}).catch(()=>{});return()=>{dead=true;};},[error]);
 return <main className="experience" data-spread={index}><Background reduced={reduced}/>
  <div ref={host} className="book-stage" aria-label="CARAPACE interactive art book" aria-busy={!ready} />
  {!ready&&<div className="loading">Preparing the pages<span>PREPARING THE PAGES</span></div>}
  {error&&<div className="flat-book">{visible.map(p=>flat[p.id]?<img key={p.id} src={flat[p.id]} alt={`${p.title??p.chapter} ${p.text}`}/>:<article key={p.id}><h2>{p.title}</h2><p>{p.text}</p></article>)}</div>}
 </main>;
}

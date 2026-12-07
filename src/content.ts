import {chapterVisuals,originalChapterVisual} from './chapterVisuals';
export type Excerpt = {id:string; song:string; ja:string; en:string; source:string};
export type Page = {id:number; chapter:string; title?:string; text:string; kind:string; bg:string; ink:string; accent?:string; lang:'ja'|'en'; excerptId?:string; asset?:string; interaction?:string; originalId?:number; key?:string; layout?:Layout; blocks?:TextBlock[]; chapterNumber?:number; chapterOpening?:boolean; cue?:string};
export type TextBlock = {role:'excerpt'|'translation'|'original'|'introduction'|'mc-paraphrase'|'author-response'; text:string; lang:'ja'|'en'; excerptId?:string; source?:'supplied-mc-summary'|'author-response'};
export type Layout = 'prologue'|'chapter'|'reading-motion'|'reading-shell'|'reading-roots'|'reading-thunder'|'reading-companions'|'response-motion'|'response-shell'|'response-roots'|'response-thunder'|'response-companions'|'epilogue'|'gallery'|'cover'|'back';
export type Chapter = {number:number; name:string; label:string; opening:number[]; response:number[]; cue:string; motif:string; bg:string; ink:string; accent:string; prose:string};
export const songTitles: string[] = ["秒針を噛む", "上辺の私自身なんだよ", "奥底に眠るルーツ", "低血ボルト", "蟹しゃぶふぁんく", "よもすがら", "ろんりねす", "残機", "あいつら全員同窓会", "お勉強しといてよ", "勘冴えて悔しいわ", "脳裏上のクラッカー", "MILABO", "嘘じゃない", "綺羅キラー"];
// Additional titles verified against official 潜潜話 / ぐされ / 沈香学 track lists.
// https://zutomayo.net/news/546/ (exclude alternate versions of the same song).
export const closingSongTitles = [...songTitles,
 '居眠り遠征隊','ハゼ馳せる果てるまで','蹴っ飛ばした毛布','Dear. Mr「F」',
 'こんなこと騒動','眩しいDNAだけ','ヒューマノイド','グラスとラムレーズン','正義','優しくLAST SMILE',
 '胸の煙','正しくなれない','勘ぐれい','はヴぁ','機械油','暗く黒く','繰り返す収穫','過眠',
 '花一匁','猫リセット','馴れ合いサーブ','夏枯れ','袖のキルト','不法侵入','ばかじゃないのに',
 '消えてしまいそうです','ミラーチューン'];
export const excerpts: Excerpt[] = [
  {
    "id": "excerpt-0",
    "song": "蟹しゃぶふぁんく",
    "ja": "硬い殻で 守ってても\n中身は 柔く震えている",
    "en": "Even beneath a hard, protective shell,\nthe inside trembles softly.",
    "source": "lyrics.rtf"
  },
  {
    "id": "excerpt-1",
    "song": "秒針を噛む",
    "ja": "でも壊れない 止まってくれない\n「本当」を知らないまま 進むのさ",
    "en": "But it will not break. It will not stop.\nI keep moving without knowing what is real.",
    "source": "lyrics.rtf"
  },
  {
    "id": "excerpt-2",
    "song": "秒針を噛む",
    "ja": "生活の偽造 いつも通り 通り過ぎて\n1回言った「わかった。」戻らない\n確信犯でしょ？ 夕食中に泣いた後\n君は笑ってた\n「私もそうだよ。」って 偽りの気持ち合算して\n吐いて 黙って ずっと溜まってく\nこのまま奪って 隠して 忘れたい",
    "en": "A counterfeit life passes by, as always.\nOnce I said “I understand,” there was no going back.\nYou knew what you were doing, didn’t you? After I cried at dinner,\nyou were smiling.\n“I feel that way too”—adding up feelings that were not true.\nLetting them out, falling silent, letting them pile up.\nTake it away, hide it, let me forget.",
    "source": "lyrics.rtf"
  },
  {
    "id": "excerpt-3",
    "song": "蟹しゃぶふぁんく",
    "ja": "逃げてるわけじゃ ないんだ",
    "en": "It is not that I am running away.",
    "source": "lyrics.rtf"
  },
  {
    "id": "excerpt-4",
    "song": "上辺の私自身なんだよ",
    "ja": "ただ 心配かけないよう\n顔文字で笑っていよう\n立ち直り方より味方でいたいのさ",
    "en": "Just so I do not make anyone worry,\nI will keep smiling in emoticons.\nMore than showing you how to recover, I want to be on your side.",
    "source": "lyrics.rtf"
  },
  {
    "id": "excerpt-5",
    "song": "奥底に眠るルーツ",
    "ja": "僕の奥底に眠るルーツ見せびらかし隊\nとりあえずでいいの生きた証残し隊",
    "en": "I want to show the roots sleeping deep inside me.\nFor now, anything will do—I want to leave proof that I lived.",
    "source": "lyrics.rtf"
  },
  {
    "id": "excerpt-6",
    "song": "奥底に眠るルーツ",
    "ja": "鈍くなった感情\n酸っぱい痛みで全身\n染み込みたい\n何かを越えなくても 今日は染まってく",
    "en": "Feelings that have grown dull.\nI want a sour ache\nto seep through my whole body.\nEven without overcoming anything, today takes on colour.",
    "source": "lyrics.rtf"
  },
  {
    "id": "excerpt-7",
    "song": "低血ボルト",
    "ja": "脳みそ達止められない 操れない僕に\n期待したいんだ",
    "en": "I want to have faith in this self I cannot control,\nwhose thoughts will not stop.",
    "source": "lyrics.rtf"
  },
  {
    "id": "excerpt-8",
    "song": "低血ボルト",
    "ja": "たとえ否定しかしない誰かを\n正義まで押し付ける客観を\n見逃しは出来ないけど\n響かないから\n同調したって中身無くて\n正しさが正しくなれないほど\n簡単に僕らを表せないように\nお口直しを",
    "en": "Though I cannot overlook someone who only denies,\nor an objectivity that imposes even its own justice,\nit does not resonate.\nEven agreement can be empty.\nUntil being right can no longer be right—\nso that we cannot be described so simply,\na change of taste.",
    "source": "lyrics.rtf"
  },
  {
    "id": "excerpt-9",
    "song": "ろんりねす",
    "ja": "寂しさが 心地いい\nすぐ 二人ぼっち",
    "en": "Loneliness feels comfortable.\nSoon, just the two of us, alone together.",
    "source": "lyrics.rtf"
  },
  {
    "id": "excerpt-10",
    "song": "ろんりねす",
    "ja": "分かち合える哀愁濃度 こんなに",
    "en": "So much melancholy that we can share.",
    "source": "lyrics.rtf"
  },
  {
    "id": "excerpt-11",
    "song": "奥底に眠るルーツ",
    "ja": "またいつかはキミに会いたい\n元気でいてください",
    "en": "I want to see you again someday.\nPlease stay well.",
    "source": "lyrics.rtf"
  },
  {
    "id": "excerpt-12",
    "song": "よもすがら",
    "ja": "過去に縛られてるくらいなら\n大切に可愛がっていよう？",
    "en": "If we are going to be bound to the past,\nwhy not cherish it tenderly?",
    "source": "lyrics.rtf"
  },
  {
    "id": "excerpt-13",
    "song": "よもすがら",
    "ja": "散歩へ ゆこうよ",
    "en": "Let us go for a walk.",
    "source": "lyrics.rtf"
  }
];
export const originalPages: Page[] = [
  {
    "id": 1,
    "chapter": "PROLOGUE",
    "text": "硬い殻で 守ってても\n中身は 柔く震えている",
    "kind": "spread",
    "bg": "#eee6d5",
    "ink": "#183b35",
    "accent": "#eb6492",
    "lang": "ja",
    "excerptId": "excerpt-0"
  },
  {
    "id": 2,
    "chapter": "PROLOGUE",
    "text": "CARAPACE is an interactive art book about self-protection, solitude, stillness, and companionship, inspired by ZUTOMAYO.\n\nA shell can hold a boundary and still feel the world. Turn the pages, look closely, and stay awhile.\n\nThere is no destination you must reach.",
    "kind": "spread",
    "bg": "#eee6d5",
    "ink": "#183b35",
    "accent": "#eb6492",
    "lang": "en"
  },
  {
    "id": 3,
    "chapter": "I · ENDLESS MOTION",
    "text": "でも壊れない 止まってくれない\n「本当」を知らないまま 進むのさ",
    "kind": "spread",
    "bg": "#cef064",
    "ink": "#282039",
    "accent": "#a481db",
    "lang": "ja",
    "title": "秒針を噛む",
    "excerptId": "excerpt-1"
  },
  {
    "id": 4,
    "chapter": "I · ENDLESS MOTION",
    "text": "But it will not break. It will not stop.\nI keep moving without knowing what is real.",
    "kind": "spread",
    "bg": "#cef064",
    "ink": "#282039",
    "accent": "#a481db",
    "lang": "en",
    "excerptId": "excerpt-1"
  },
  {
    "id": 5,
    "chapter": "I · ENDLESS MOTION",
    "text": "生活の偽造 いつも通り 通り過ぎて\n1回言った「わかった。」戻らない\n確信犯でしょ？ 夕食中に泣いた後\n君は笑ってた\n「私もそうだよ。」って 偽りの気持ち合算して\n吐いて 黙って ずっと溜まってく\nこのまま奪って 隠して 忘れたい",
    "kind": "spread",
    "bg": "#292238",
    "ink": "#ed83b9",
    "accent": "#b3ec79",
    "lang": "ja",
    "excerptId": "excerpt-2",
    "interaction": "fade"
  },
  {
    "id": 6,
    "chapter": "I · ENDLESS MOTION",
    "text": "A counterfeit life passes by, as always.\nOnce I said “I understand,” there was no going back.\nYou knew what you were doing, didn’t you? After I cried at dinner,\nyou were smiling.\n“I feel that way too”—adding up feelings that were not true.\nLetting them out, falling silent, letting them pile up.\nTake it away, hide it, let me forget.",
    "kind": "spread",
    "bg": "#292238",
    "ink": "#ed83b9",
    "accent": "#b3ec79",
    "lang": "en",
    "excerptId": "excerpt-2",
    "interaction": "fade"
  },
  {
    "id": 7,
    "chapter": "II · THE CARAPACE",
    "text": "逃げてるわけじゃ ないんだ",
    "kind": "spread",
    "bg": "#252b29",
    "ink": "#eac37d",
    "accent": "#d8b26e",
    "lang": "ja",
    "title": "上辺の私自身なんだよ",
    "excerptId": "excerpt-3"
  },
  {
    "id": 8,
    "chapter": "II · THE CARAPACE",
    "text": "Even beneath a hard, protective shell,\nthe inside trembles softly.",
    "kind": "spread",
    "bg": "#252b29",
    "ink": "#eac37d",
    "accent": "#d8b26e",
    "lang": "en",
    "excerptId": "excerpt-0"
  },
  {
    "id": 9,
    "chapter": "II · THE CARAPACE",
    "text": "ただ 心配かけないよう\n顔文字で笑っていよう\n立ち直り方より味方でいたいのさ",
    "kind": "spread",
    "bg": "#cd7599",
    "ink": "#31263e",
    "accent": "#e3dbb4",
    "lang": "ja",
    "excerptId": "excerpt-4"
  },
  {
    "id": 10,
    "chapter": "II · THE CARAPACE",
    "text": "Just so I do not make anyone worry,\nI will keep smiling in emoticons.\nMore than showing you how to recover, I want to be on your side.",
    "kind": "spread",
    "bg": "#cd7599",
    "ink": "#31263e",
    "accent": "#e3dbb4",
    "lang": "en",
    "excerptId": "excerpt-4",
    "interaction": "approach"
  },
  {
    "id": 11,
    "chapter": "III · INWARD DESCENT",
    "text": "僕の奥底に眠るルーツ見せびらかし隊\nとりあえずでいいの生きた証残し隊",
    "kind": "spread",
    "bg": "#88aaca",
    "ink": "#173f37",
    "accent": "#c7afe6",
    "lang": "ja",
    "title": "奥底に眠るルーツ",
    "excerptId": "excerpt-5"
  },
  {
    "id": 12,
    "chapter": "III · INWARD DESCENT",
    "text": "I want to show the roots sleeping deep inside me.\nFor now, anything will do—I want to leave proof that I lived.",
    "kind": "spread",
    "bg": "#88aaca",
    "ink": "#173f37",
    "accent": "#c7afe6",
    "lang": "en",
    "excerptId": "excerpt-5"
  },
  {
    "id": 13,
    "chapter": "III · INWARD DESCENT",
    "text": "鈍くなった感情\n酸っぱい痛みで全身\n染み込みたい\n何かを越えなくても 今日は染まってく",
    "kind": "spread",
    "bg": "#112e2b",
    "ink": "#c0addc",
    "accent": "#749ec0",
    "lang": "ja",
    "excerptId": "excerpt-6"
  },
  {
    "id": 14,
    "chapter": "III · INWARD DESCENT",
    "text": "Feelings that have grown dull.\nI want a sour ache\nto seep through my whole body.\nEven without overcoming anything, today takes on colour.",
    "kind": "spread",
    "bg": "#112e2b",
    "ink": "#c0addc",
    "accent": "#749ec0",
    "lang": "en",
    "excerptId": "excerpt-6",
    "interaction": "sink"
  },
  {
    "id": 15,
    "chapter": "IV · INNER THUNDER",
    "text": "脳みそ達止められない 操れない僕に\n期待したいんだ",
    "kind": "spread",
    "bg": "#252033",
    "ink": "#ceef77",
    "accent": "#bb97e2",
    "lang": "ja",
    "title": "低血ボルト",
    "excerptId": "excerpt-7"
  },
  {
    "id": 16,
    "chapter": "IV · INNER THUNDER",
    "text": "I want to have faith in this self I cannot control,\nwhose thoughts will not stop.",
    "kind": "spread",
    "bg": "#252033",
    "ink": "#ceef77",
    "accent": "#bb97e2",
    "lang": "en",
    "excerptId": "excerpt-7"
  },
  {
    "id": 17,
    "chapter": "IV · INNER THUNDER",
    "text": "たとえ否定しかしない誰かを\n正義まで押し付ける客観を\n見逃しは出来ないけど\n響かないから\n同調したって中身無くて\n正しさが正しくなれないほど\n簡単に僕らを表せないように\nお口直しを",
    "kind": "spread",
    "bg": "#242036",
    "ink": "#cff98b",
    "accent": "#ec86ad",
    "lang": "ja",
    "excerptId": "excerpt-8",
    "interaction": "glow"
  },
  {
    "id": 18,
    "chapter": "IV · INNER THUNDER",
    "text": "Though I cannot overlook someone who only denies,\nor an objectivity that imposes even its own justice,\nit does not resonate.\nEven agreement can be empty.\nUntil being right can no longer be right—\nso that we cannot be described so simply,\na change of taste.",
    "kind": "spread",
    "bg": "#242036",
    "ink": "#cff98b",
    "accent": "#ec86ad",
    "lang": "en",
    "excerptId": "excerpt-8",
    "interaction": "glow"
  },
  {
    "id": 19,
    "chapter": "V · FOSSIL MEMORIES",
    "text": "寂しさが 心地いい\nすぐ 二人ぼっち",
    "kind": "spread",
    "bg": "#e9e2d0",
    "ink": "#426589",
    "accent": "#b49569",
    "lang": "ja",
    "title": "ろんりねす",
    "excerptId": "excerpt-9"
  },
  {
    "id": 20,
    "chapter": "V · FOSSIL MEMORIES",
    "text": "Loneliness feels comfortable.\nSoon, just the two of us, alone together.",
    "kind": "spread",
    "bg": "#e9e2d0",
    "ink": "#426589",
    "accent": "#b49569",
    "lang": "en",
    "excerptId": "excerpt-9"
  },
  {
    "id": 21,
    "chapter": "V · FOSSIL MEMORIES",
    "text": "分かち合える哀愁濃度 こんなに",
    "kind": "spread",
    "bg": "#31473d",
    "ink": "#eadcc7",
    "accent": "#a58cba",
    "lang": "ja",
    "excerptId": "excerpt-10"
  },
  {
    "id": 22,
    "chapter": "V · FOSSIL MEMORIES",
    "text": "I want to see you again someday.\nPlease stay well.",
    "kind": "spread",
    "bg": "#31473d",
    "ink": "#eadcc7",
    "accent": "#a58cba",
    "lang": "en",
    "excerptId": "excerpt-11"
  },
  {
    "id": 23,
    "chapter": "EPILOGUE",
    "text": "過去に縛られてるくらいなら\n大切に可愛がっていよう？",
    "kind": "spread",
    "bg": "#c6c5b1",
    "ink": "#2b453b",
    "accent": "#b284a6",
    "lang": "ja",
    "excerptId": "excerpt-12"
  },
  {
    "id": 24,
    "chapter": "EPILOGUE",
    "text": "Let us go for a walk.",
    "kind": "spread",
    "bg": "#c6c5b1",
    "ink": "#2b453b",
    "accent": "#b284a6",
    "lang": "en",
    "excerptId": "excerpt-13"
  },
  {
    "id": 25,
    "chapter": "TITLE GALLERY",
    "text": "",
    "kind": "gallery",
    "bg": "#c0e672",
    "ink": "#32243f",
    "accent": "#c582e6",
    "lang": "ja"
  },
  {
    "id": 26,
    "chapter": "TITLE GALLERY",
    "text": "",
    "kind": "gallery",
    "bg": "#c0e672",
    "ink": "#32243f",
    "accent": "#c582e6",
    "lang": "ja"
  }
];
export const introductionBlocks:TextBlock[] = [
 {role:'introduction',lang:'en',text:'CARAPACE follows a shell through protection, descent, inner change, and companionship. It begins with the music and a spoken reflection by ACAね of ZUTOMAYO.'},
 {role:'mc-paraphrase',lang:'en',text:'My reading of that MC centres on movement without progress, a boundary that permits meeting, thoughts settling below the surface, and staying in the night to listen.',source:'supplied-mc-summary'},
 {role:'author-response',lang:'en',text:'The shell is my response to those ideas: one shelter carrying its marks onward, making room for other lives. Here is space to pause and feel what remains, without needing to arrive anywhere.',source:'author-response'},
];

// These original reflections respond to the MC themes preserved in AGENTS.md.
// The repository contains a theme summary, not a verbatim MC transcript.
// They are neither quotations nor claims about the author's biography.
export const chapters: Chapter[] = [
 {number:1,name:'秒針を噛む',label:'ENDLESS MOTION',opening:[1],response:[2],cue:'I keep moving.\nI have barely moved.',motif:'STILL / MOVING',bg:'#cef064',ink:'#282039',accent:'#8662ba',prose:`Why does answering everything leave me in the same place? A message arrives before the last one has settled. My hands move, yet the shell carries the same unfinished thought. Motion can become a way of keeping that thought from asking anything of me.

I begin to notice what collects along the rim: words accepted too quickly, feelings put aside to make room for another signal. The marks remain when the screen goes quiet. Stopping does not erase them; it lets me see what I have been carrying.

I need somewhere a thought can finish without immediately becoming an answer. Perhaps a boundary can hold that space. Before I can turn toward anyone else, I want to hear what is still moving here.`},
 {number:2,name:'上辺の私自身なんだよ',label:'THE CARAPACE',opening:[3,0],response:[4],cue:'A boundary can\nhold us close.',motif:'SOFT / BOUNDARY',bg:'#252b29',ink:'#eac37d',accent:'#d8b26e',prose:`How much of myself can I uncover and still remain here? The shell I carried through all those signals has acquired small marks. I used to read its edge as a refusal. Now I wonder whether it gives a meeting somewhere gentle to begin.

A boundary can soften without disappearing. I can listen through an opening rather than offer everything at once. What I leave covered does not make the feeling false; it gives that feeling time to find a shape I can share.

Inside this shelter, a thought no longer has to defend itself against every arrival. It can settle. I do not need to break the shell to reach you, but I may need to descend within it before I know what I am offering.`},
 {number:3,name:'奥底に眠るルーツ',label:'INWARD DESCENT',opening:[5],response:[6],cue:'Below the surface,\na thought takes root.',motif:'DOWN / WITHIN',bg:'#88aaca',ink:'#173f37',accent:'#c7afe6',prose:`If I sink below the surface, have I fallen behind? I take the same marked shell with me. Its edge no longer measures my distance from everyone else. Here, it holds a little silence around the thoughts that could not finish above.

What settles is not simply what has been lost. An old impression meets a new feeling; a small root follows the fork in the rim. Nothing announces the change. The surface can look still while something beneath it finds another direction.

I stay without turning the depth into a test. Growth may be uneven, and I cannot promise where it leads. But if life can continue unseen here, perhaps quietness tells me less about its strength than I thought.`},
 {number:4,name:'低血ボルト',label:'INNER THUNDER',opening:[7],response:[8],cue:'Something in me\nis still sounding.',motif:'INNER / CURRENT',bg:'#252033',ink:'#ceef77',accent:'#bb97e2',prose:`What remains alive when nothing on the outside seems to move? The shell keeps its familiar outline. Roots and old impressions lie within it, almost invisible. For a moment, an inner current catches their edges, and I see a world that was already there.

The light passes. It has not made me stronger or solved what I could not name. It has only shown that silence was never the whole story. Something continues beneath the surface without needing an audience, a verdict, or a brighter version of myself.

One day the shell may be only a trace. For now, I can listen to this uneven life without demanding that it become a declaration. A faint movement inside may help me recognise another faint movement nearby.`},
 {number:5,name:'ろんりねす',label:'QUIET COMPANIONSHIP',opening:[9],response:[10,11],cue:'I can stay here\nand listen.',motif:'ALONE / TOGETHER',bg:'#e9e2d0',ink:'#426589',accent:'#b49569',prose:`I notice a leaf impression beside the familiar fork in the shell. A small spiral rests along the rim. These marks are not all mine. Other lives have touched this shelter without asking me to understand them completely.

A faint mark answers another across the space between us. I cannot tell whether its maker is nearby. I can leave room for that uncertainty, as I leave room for your silence.

The night does not have to end for us to meet. I can stay beside what you leave here and listen, carrying my own marks without making them the measure of yours.`}
];
chapters.forEach((ch,i)=>Object.assign(ch,chapterVisuals[i].separator));

// The source edition stays intact for content comparisons and recoverability.
export const themedOriginalPages:Page[]=originalPages.map(p=>{
 // Scoped editorial revision: the prologue and chapter II response only.
 if([1,2].includes(p.id))return {...p,bg:'#fffdf9',ink:'#242522',accent:'#242522',...(p.id===2?{blocks:introductionBlocks,text:introductionBlocks.map(b=>b.text).join('\n\n')}:{})};
 if([9,10].includes(p.id))return {...p,bg:'#f0eedf',ink:'#233c5a',accent:'#3d65a1'};
 if([13,14].includes(p.id))return {...p,bg:'#fffdf9',ink:'#111111',accent:'#d9ff00'};
 if([19,20].includes(p.id))return {...p,bg:'#fffdf9',ink:'#2465ad',accent:'#2465ad'};
 if([23,24].includes(p.id))return {...p,bg:'#efe6d8',ink:'#28211d',accent:'#b34237'};
 if(p.kind==='gallery')return {...p,bg:'#fffdf9',ink:'#292b29',accent:'#45443e'};
 const theme=originalChapterVisual(p.id);
 return theme?{...p,...theme.palette}:p;
});

const passage = (id:number,lang:'ja'|'en'):TextBlock => {
 const e=excerpts[id];return {role:lang==='ja'?'excerpt':'translation',text:e[lang],lang,excerptId:e.id};
};
const paired = (ids:number[]) => ids.flatMap(id=>[passage(id,'ja'),passage(id,'en')]);

function inserted(id:number,key:string,chapter:Chapter,layout:Layout,blocks:TextBlock[],bg:string,ink:string):Page {
 return {id,key,chapter:`${chapter.number} · ${chapter.label}`,chapterNumber:chapter.number,layout,blocks,text:blocks.map(b=>b.text).join('\n\n'),kind:'spread',bg,ink,accent:chapter.accent,lang:blocks[0]?.lang??'en'};
}
const collected:Page[]=[];
function keep(start:number,end:number){
 for(const p of themedOriginalPages.slice(start-1,end))collected.push({...p,id:collected.length+1,originalId:p.id,key:`original-${p.id}`});
}
keep(1,2);
for(const ch of chapters){
 keep(3+(ch.number-1)*4,4+(ch.number-1)*4);
 for(const p of collected.slice(-2))Object.assign(p,{chapterNumber:ch.number,chapterOpening:true});
 const mode=['motion','shell','roots','thunder','companions'][ch.number-1];
 const {bg,ink,accent}=chapterVisuals[ch.number-1].reading;
 // Keep unique translations; replace reading-page duplicates with a new question.
 const paragraphs=ch.prose.split('\n\n');
 const original=(text:string):TextBlock=>({role:'original',lang:'en',text,source:'author-response'});
 const blocks=ch.number===5?paired([10,11]):[original(paragraphs[0]),...(ch.number===2?[passage(3,'en')]:[])];
 collected.push(inserted(collected.length+1,`chapter-${ch.number}-passage`,ch,`reading-${mode}` as Layout,blocks,bg,ink));
 collected.push(inserted(collected.length+1,`chapter-${ch.number}-reflection`,ch,`reading-${mode}` as Layout,[original(ch.number===5?ch.prose:paragraphs.slice(1).join('\n\n'))],bg,ink));
 collected[collected.length-2].accent=accent;collected[collected.length-1].accent=accent;
 collected[collected.length-2].cue=ch.cue;
 if(ch.number===5){const p=collected[collected.length-2];p.blocks!.push(passage(12,'en'),passage(13,'ja'));p.text=p.blocks!.map(b=>b.text).join('\n\n');}
 keep(5+(ch.number-1)*4,6+(ch.number-1)*4);
}
keep(23,26);
collected.find(p=>p.originalId===23)!.blocks=[passage(12,'en')];
export const pages=collected;
export const lastSpread=pages.length/2+1;
export const cover:Page={id:0,key:'cover',chapter:'AN ATLAS OF INNER WORLDS',title:'CARAPACE',text:'An Interactive Art Book',kind:'cover',bg:'#24483d',ink:'#ecedd5',accent:'#b5a0cc',lang:'en',asset:'cover-forest-front'};
export const back:Page={id:pages.length+1,key:'back',chapter:'THE NIGHT CONTINUES',title:'CARAPACE',text:'',kind:'back',bg:'#24483d',ink:'#ecedd5',accent:'#b5a0cc',lang:'en',asset:'cover-forest-back'};
export const allPages=[cover,...pages,back];

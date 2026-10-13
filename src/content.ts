export type Excerpt = {id:string; song:string; ja:string; en:string; source:string};
export type Page = {id:number; chapter:string; title?:string; text:string; kind:string; bg:string; ink:string; accent?:string; lang:'ja'|'en'; excerptId?:string; asset?:string; interaction?:string};
export const songTitles: string[] = ["秒針を噛む", "上辺の私自身なんだよ", "奥底に眠るルーツ", "低血ボルト", "蟹しゃぶふぁんく", "よもすがら", "ろんりねす", "残機", "あいつら全員同窓会", "お勉強しといてよ", "勘冴えて悔しいわ", "脳裏上のクラッカー", "MILABO", "嘘じゃない", "綺羅キラー"];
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
export const pages: Page[] = [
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
export const lastSpread=pages.length/2+1;
export const cover:Page={id:0,chapter:'AN ATLAS OF INNER WORLDS',title:'CARAPACE',text:'An Interactive Art Book',kind:'cover',bg:'#234336',ink:'#c7a6e2',accent:'#d8eb81',lang:'en',asset:'shell'};
export const back:Page={id:pages.length+1,chapter:'THE NIGHT CONTINUES',title:'CARAPACE',text:'',kind:'back',bg:'#234336',ink:'#c7a6e2',lang:'en',asset:'shell'};
export const allPages=[cover,...pages,back];

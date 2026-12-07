export type PrintPalette = {bg:string; ink:string; accent:string};
export type ChapterVisual = {
 album:string; source:string; asset:string; separatorAsset:string; backgroundAsset?:string; openingAsset?:string; pixelInk?:string;
 separator:PrintPalette; artwork:PrintPalette; reading:PrintPalette; response:PrintPalette;
};

// Colors are print adaptations of the official first-release standard-edition jackets.
// Shared albums retain a family resemblance; page roles determine ink/paper contrast.
export const chapterVisuals:ChapterVisual[] = [
 {album:'正しい偽りからの起床',source:'https://zutomayo.net/release/5/',asset:'lunar',separatorAsset:'separator-01',backgroundAsset:'lunar-ground',
  separator:{bg:'#101d48',ink:'#d6c68f',accent:'#a89b6c'},
  artwork:{bg:'#101d48',ink:'#e8ddba',accent:'#d6c68f'},
  reading:{bg:'#fffdf9',ink:'#101d48',accent:'#8c723f'},
  response:{bg:'#0b1434',ink:'#e8ddba',accent:'#a89b6c'}},
 {album:'沈香学',source:'https://zutomayo.net/release/29/',asset:'shelter',separatorAsset:'separator-02',openingAsset:'album-opening-02',
  separator:{bg:'#c8e1df',ink:'#172d31',accent:'#963f56'},
  artwork:{bg:'#e5f0ef',ink:'#121c21',accent:'#19a9b8'},
  reading:{bg:'#fffdf9',ink:'#162326',accent:'#8e3b4e'},
  response:{bg:'#d4a4ad',ink:'#172d31',accent:'#345f65'}},
 {album:'ぐされ',source:'https://zutomayo.net/release/16/',asset:'chainroots',separatorAsset:'separator-03',openingAsset:'album-opening-03-calm',
  separator:{bg:'#17394f',ink:'#d5e8ed',accent:'#b6aed5'},
  artwork:{bg:'#083f7d',ink:'#f2f8fc',accent:'#d6cfff'},
  reading:{bg:'#fffdf9',ink:'#143242',accent:'#5e5074'},
  response:{bg:'#123943',ink:'#e3eef1',accent:'#b6aed5'}},
 {album:'朗らかな皮膚とて不服',source:'https://zutomayo.net/release/11/',asset:'current',separatorAsset:'separator-04',openingAsset:'album-opening-04',pixelInk:'#cbe9b8',
  separator:{bg:'#ad86bb',ink:'#282732',accent:'#385337'},
  artwork:{bg:'#ad86bb',ink:'#282732',accent:'#385337'},
  reading:{bg:'#fffdf9',ink:'#1d1c22',accent:'#5f4870'},
  response:{bg:'#282732',ink:'#cbe9b8',accent:'#ad86bb'}},
 {album:'ぐされ',source:'https://zutomayo.net/release/16/',asset:'companions',separatorAsset:'separator-05',backgroundAsset:'companions-ground',
  separator:{bg:'#e7eef0',ink:'#214552',accent:'#655681'},
  artwork:{bg:'#e7eef0',ink:'#214552',accent:'#655681'},
  reading:{bg:'#fffdf9',ink:'#1d4268',accent:'#786b88'},
  response:{bg:'#083a72',ink:'#f4f8fc',accent:'#ff5a1f'}}
];

export function originalChapterVisual(id:number){
 if(id<3||id>22)return undefined;
 const visual=chapterVisuals[Math.floor((id-3)/4)];
 return {visual,palette:(id-3)%4<2?visual.artwork:visual.response};
}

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
  reading:{bg:'#eee9d9',ink:'#101d48',accent:'#74613b'},
  response:{bg:'#0b1434',ink:'#e8ddba',accent:'#a89b6c'}},
 {album:'沈香学',source:'https://zutomayo.net/release/29/',asset:'shelter',separatorAsset:'separator-02',openingAsset:'album-opening-02',
  separator:{bg:'#c8e1df',ink:'#172d31',accent:'#963f56'},
  artwork:{bg:'#102f34',ink:'#e8eeeb',accent:'#e8eeeb'},
  reading:{bg:'#edf1ef',ink:'#172d31',accent:'#963f56'},
  response:{bg:'#d4a4ad',ink:'#172d31',accent:'#345f65'}},
 {album:'ぐされ',source:'https://zutomayo.net/release/16/',asset:'chainroots',separatorAsset:'separator-03',openingAsset:'album-opening-03-calm',
  separator:{bg:'#17394f',ink:'#d5e8ed',accent:'#b6aed5'},
  artwork:{bg:'#17394f',ink:'#d5e8ed',accent:'#b6aed5'},
  reading:{bg:'#ddebf0',ink:'#17394f',accent:'#62537a'},
  response:{bg:'#123943',ink:'#e3eef1',accent:'#b6aed5'}},
 {album:'朗らかな皮膚とて不服',source:'https://zutomayo.net/release/11/',asset:'current',separatorAsset:'separator-04',openingAsset:'album-opening-04',pixelInk:'#cbe9b8',
  separator:{bg:'#ad86bb',ink:'#282732',accent:'#385337'},
  artwork:{bg:'#ad86bb',ink:'#282732',accent:'#385337'},
  reading:{bg:'#dce8d5',ink:'#282732',accent:'#665073'},
  response:{bg:'#282732',ink:'#cbe9b8',accent:'#ad86bb'}},
 {album:'ぐされ',source:'https://zutomayo.net/release/16/',asset:'companions',separatorAsset:'separator-05',backgroundAsset:'companions-ground',
  separator:{bg:'#e7eef0',ink:'#214552',accent:'#655681'},
  artwork:{bg:'#e7eef0',ink:'#214552',accent:'#655681'},
  reading:{bg:'#f0f3f5',ink:'#214552',accent:'#655681'},
  response:{bg:'#294a5b',ink:'#e7eef0',accent:'#c2b9d9'}}
];

export const shellPrintAssets=['shell-orbit','shell-boundary','shell-descent','shell-current','shell-contact','fossil-response'];
export const chapterAssetNames=chapterVisuals.flatMap(v=>[v.asset,v.separatorAsset,...(v.backgroundAsset?[v.backgroundAsset]:[]),...(v.openingAsset?[v.openingAsset]:[])]);

export function originalChapterVisual(id:number){
 if(id<3||id>22)return undefined;
 const visual=chapterVisuals[Math.floor((id-3)/4)];
 return {visual,palette:(id-3)%4<2?visual.artwork:visual.response};
}

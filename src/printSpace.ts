export type InkSpace={x:number;y:number;width:number;height:number};
// Withdraw only the decorative ink near reading copy. The underlying paper is
// never covered by a replacement panel; the large source plate keeps its scale.
export function reservePaper(c:CanvasRenderingContext2D,spaces:InkSpace[]){
 c.save();c.globalAlpha=1;c.globalCompositeOperation='destination-out';
 // Broad screened withdrawal avoids a narrow, abruptly disappearing rim.
 // This softens the ink mask only; neither the image nor reading type is blurred.
 c.fillStyle='#000';c.filter='blur(90px)';
 for(const s of spaces){
  c.beginPath();c.roundRect(s.x-115,s.y-95,s.width+230,s.height+190,140);c.fill();
 }
 c.restore();
}

/** One glimpse of an already living interior; complete reading ink never changes. */
export const THUNDER_DURATION=2.6;
export function thunderExposure(time:number,reduced=false){
 if(reduced)return .55;
 if(time<=.5)return .24;
 // Cubic ease-out on the reveal, a gentle cosine on the settling phase.
 if(time<.9){const t=(time-.5)/.4;return .24+.61*(1-Math.pow(1-t,3));}
 if(time<=1.4)return .85;
 if(time<THUNDER_DURATION){const t=(time-1.4)/1.2;return .55+.30*(1+Math.cos(Math.PI*t))/2;}
 return .55;
}

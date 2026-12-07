/** One glimpse of an already living interior; complete reading ink never changes. */
export const THUNDER_DURATION=2.2;
export function thunderExposure(time:number,reduced=false){
 if(reduced)return .55;
 // Begin revealing immediately on settle so the inner current is visible right away.
 if(time<.45){const t=Math.max(0,time)/.45;return .24+.61*(1-Math.pow(1-t,3));}
 if(time<=1.05)return .85;
 if(time<THUNDER_DURATION){const t=(time-1.05)/(THUNDER_DURATION-1.05);return .55+.30*(1+Math.cos(Math.PI*t))/2;}
 return .55;
}

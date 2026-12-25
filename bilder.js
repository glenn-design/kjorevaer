// Hvilket bilde passer til varselet? Ren utregning, uten skjerm.
export const BILDER=['sno','sludd','fokk','is','take','regn','sol','ulykke','mat','stasjon','drikke'];
export const PAUSEBILDER=['mat','stasjon','drikke'];
/** b: pausen fra pauseSteg. Mat når det er tid for lang pause, kaffe og vann når stedet er åpent, ellers stasjonen utenfra. Toalett langs veien har ikke bilde. */
export function pauseBilde(b){const p=b&&b.p;if(!p)return'stasjon';if(p.slag==='wc')return null;if(p.slag!=='kiosk')return'stasjon';return p.planlagt||b.lenge?'mat':b.ukjent?'stasjon':'drikke'}
/** z: værstrekning med punkter P og vær w. Gir bildenavn, eller null når ingen av bildene viser dette været. */
export function bildeFor(z){if(!z||!z.type)return null;const W=(z.P||[]).map(p=>p.w).filter(Boolean),kast=Math.max(0,...W.map(w=>w.g||0)),kaldt=W.length>0&&Math.min(...W.map(w=>w.t))<=1;
  if(z.type==='sno'){if(kaldt&&kast>=12)return'fokk';return W.filter(w=>/sleet/.test(w.s||'')).length*2>W.length?'sludd':'sno'}
  return{glatt:'is',take:'take',regn:'regn',ulykke:'ulykke'}[z.type]||null}
const R=Math.PI/180;
/** Hvor sola står: grader over horisonten og kompassretning. Godt nok til å vite om den blender. */
export function sol(t,lat,lon){const n=t/864e5-10957.5,g=(357.528+.9856003*n)*R,l=(280.46+.9856474*n+1.915*Math.sin(g)+.02*Math.sin(2*g))*R,e=23.439*R,
  ra=Math.atan2(Math.cos(e)*Math.sin(l),Math.cos(l)),d=Math.asin(Math.sin(e)*Math.sin(l)),H=(280.46061837+360.98564737*n+lon)*R-ra,f=lat*R;
  return{hoyde:Math.asin(Math.sin(f)*Math.sin(d)+Math.cos(f)*Math.cos(d)*Math.cos(H))/R,retning:(Math.atan2(-Math.sin(H),Math.tan(d)*Math.cos(f)-Math.sin(f)*Math.cos(H))/R+360)%360}}
export const kurs=(a,b)=>(Math.atan2((b[1]-a[1])*Math.cos(a[0]*R),b[0]-a[0])/R+360)%360;
/** Kjører dere mot lav sol i klarvær? a: her, B: punkter lenger framme på ruten, s: værsymbol. */
export function motSol(t,a,B,s){if(!/^(clearsky|fair)/.test(s||''))return false;const S=sol(t,a[0],a[1]);if(S.hoyde<.5||S.hoyde>12)return false;
  return B.length>0&&B.every(b=>Math.abs((kurs(a,b)-S.retning+540)%360-180)<=30)}

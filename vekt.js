// Hva er viktigst, hva har endret seg, og når skal siden våkne? Rene regler, uten skjerm og lyd.
export const KRITISK=3,VIKTIG=2,VANLIG=1;
const stor=z=>z.type==='sno'||z.type==='glatt'||z.til-z.fra>=20;
const naer=(a,b)=>a.type===b.type&&a.fra<=b.til+10&&b.fra<=a.til+10;
/** Sammenligner forrige og nytt værvarsel for resten av ruten. Bare store skifter tas med. */
export function vaerskifte(gml,ny,km=0){const f=z=>z.til>km&&stor(z);return{nye:ny.filter(z=>f(z)&&!gml.some(g=>naer(g,z))),borte:gml.filter(z=>f(z)&&!ny.some(n=>naer(n,z)))}}
/** Turen er over når den beregnede tiden og tre timer til har gått. min: kjøretid og stopp. */
export const ferdig=(avgang,min,t)=>t>avgang+6e4*min+3*36e5;
/** Skal siden starte turen selv? s: {t, avgang, stoppet, gaar, flyttet, paaRuten} */
export function vekk(s){if(s.stoppet)return null;if(s.gaar)return'fortsetter';if(s.t>=s.avgang&&s.t<s.avgang+36e5)return'avgang';if(s.flyttet>.4&&s.paaRuten&&s.t>s.avgang-3*36e5&&s.t<s.avgang+8*36e5)return'kjører';return null}
/** «Henter nå»-merkene gjelder bare til siden lukkes. Blir de med i lagringen, hentes vær og ulykker aldri igjen. */
export function utenMerker(T){if(T&&typeof T==='object')for(const k of['travel','ulTravel','veiTravel','vaerTravel'])delete T[k];return T}
/** Kan turen byttes av seg selv? Aldri mens dere kjører, med mindre noen har bedt Grok om det. */
export const kanBytte=s=>!!s.bestemt||!s.kjorer;
/** Kø for det som fyller skjermen. Høyere vekt går foran, lavere vekt venter, og gammelt faller ut. */
export function lagKo(maks=12e4){let naa=null,K=[];const rydd=t=>{K=K.filter(q=>t-q.t<maks)};
  return{naa:()=>naa,antall:()=>K.length,
    inn(q,t){q={...q,t};rydd(t);if(naa&&naa.niv>=q.niv){K.push(q);return null}if(naa)K.push({...naa,t});naa=q;return q},
    neste(t){rydd(t);K.sort((a,b)=>b.niv-a.niv||a.t-b.t);return naa=K.shift()||null},
    tom(f=()=>true){K=K.filter(q=>!f(q));const v=!!naa&&f(naa);if(v)naa=null;return v}}}

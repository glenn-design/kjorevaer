// Når skal prikken bli rød, og når er dere ute? Ren utregning, uten skjerm og lyd.
import {vedKm} from './logikk.js?v=13';
export const FOER=3; // minutter kjøring før strekningen
const lik=(a,b)=>a.type===b.type&&a.fra<=b.til+.3&&b.fra<=a.til+.3;
/** A: aktive strekninger, Z: alle strekninger foran, der: {km,min}. Rød til siste aktive strekning er passert. */
export function steg(A,Z,L,der){const om=z=>vedKm(L,z.fra)[3]-der.min;
  const aktive=[];for(const a of A){const m=Z.filter(z=>lik(a,z)).sort((x,y)=>x.fra-y.fra)[0]||a,n={type:m.type,fra:m.fra,til:m.til};if(n.til+.1>der.km&&om(n)<=FOER+5&&!aktive.some(q=>lik(q,n)))aktive.push(n)}
  const nye=[];for(const z of Z)if(z.til>der.km+.1&&om(z)<=FOER&&![...aktive,...nye].some(q=>lik(q,z)))nye.push(z);
  return{aktive:[...aktive,...nye.map(z=>({type:z.type,fra:z.fra,til:z.til}))],nye,ute:A.length>0&&!aktive.length&&!nye.length}}
// Kjøreråd per type. Ingen fartstall: siden kjenner ikke føret, bare varselet.
export const RAAD={ulykke:'Senk farten, hold god avstand og følg ekstra godt med.',
  sno:'Senk farten og hold mye større avstand enn vanlig. Brems tidlig og mykt.',
  glatt:'Regn med glatt vei. Senk farten, hold stor avstand, og unngå brå bremsing og brå rattbevegelser.',
  vind:'Senk farten og hold begge hender på rattet. Vær klar for vindkast på broer og åpne strekninger.',
  take:'Senk farten, øk avstanden og bruk nærlys, ikke fjernlys.',
  regn:'Senk farten og hold større avstand. Mister bilen veigrepet i vann, slipp gassen rolig og hold rattet rett.'};
/** Rådene for det som gjelder nå, uten å gjenta seg: været styrer rådet når det også er ulykkesutsatt. */
export const raad=T=>{const v=['sno','glatt','vind','take','regn'].find(t=>T.includes(t));return v?RAAD[v]+(T.includes('ulykke')?' Følg ekstra godt med.':''):T.includes('ulykke')?RAAD.ulykke:''};

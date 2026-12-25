// Pauser: toalett og drikke omtrent hvert 45. minutt, og lengre hvil etter to timer. Ren utregning.
import {naermest} from './logikk.js?v=21';
export const HVER=45,HVIL=115,VARSEL=6; // minutter
// Rasteplass med adkomst fra én retning må ligge på høyre side i kjøreretningen
const hoyre=(L,km,s)=>{let i=L.findIndex(p=>p[2]>=km);i=Math.max(1,i<0?L.length-1:i);let j=i;while(j>1&&km-L[j-1][2]<.1)j--;const a=L[j-1],b=L[Math.min(L.length-1,i+1)],c=Math.cos(a[0]*Math.PI/180);return(b[1]-a[1])*c*(s[0]-a[0])-(b[0]-a[0])*(s[1]-a[1])*c<0};
/** Steder langs ruten, i kjørerekkefølge. S: [lat,lon,'wc'|'kiosk',navn,tider] */
export function langsRuten(L,S,maks=.2){const la=L.map(p=>p[0]),lo=L.map(p=>p[1]),mm=a=>a.reduce(([x,y],v)=>[Math.min(x,v),Math.max(y,v)],[999,-999]),[a,b]=mm(la),[c,d]=mm(lo),ut=[];const R=new Set();for(const p of L)for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)R.add((Math.round(p[0]*50)+i)+','+(Math.round(p[1]*25)+j));
  for(const s of S){if(s[0]<a-.01||s[0]>b+.01||s[1]<c-.02||s[1]>d+.02||!R.has(Math.round(s[0]*50)+','+Math.round(s[1]*25)))continue;const q=naermest(L,[s[0],s[1]]);if(q.avst<=maks&&!(s[5]&&!hoyre(L,q.km,s)))ut.push({km:+q.km.toFixed(2),min:+q.min.toFixed(1),slag:s[2],navn:s[3],tider:s[4],lat:s[0],lon:s[1]})}
  return ut.sort((x,y)=>x.km-y.km)}
const dato=t=>{const p=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',dateStyle:'short',timeStyle:'short'}).format(t);return{md:p.slice(5,10),time:+p.slice(11,13)+ +p.slice(14,16)/60,dag:new Date(p.slice(0,10)+'T12:00Z').getUTCDay()}};
const HELLIG=['01-01','05-01','05-17','12-25','12-26'];
/** true åpent, false stengt, null ukjent. Røde dager regnes som søndag. */
export function aapent(s,t){const d=dato(t);if(s.slag==='wc'){if(!s.tider)return true;const[f,u]=s.tider;if(!f||!u)return null;return f>u?!(d.md>=f||d.md<=u):!(d.md>=f&&d.md<=u)}
  if(!s.tider)return null;const h=HELLIG.includes(d.md),r=s.tider[h||d.dag===0?2:d.dag===6?1:0];if(!r)return false;const inne=d.time>=r[0]&&d.time<=r[1]-.1;return inne?(h?null:true):false}
/** Neste stopp etter "sist" (minutter ut på ruten). Planlagt stopp går foran når det passer. tid(min) gir klokkeslettet. */
export function nestePause(F,stopp,sist,tid){const p=(stopp||[]).filter(s=>s.minutt>sist+5&&s.minutt<=sist+HVER+30)[0];
  const poeng=f=>{const o=aapent(f,tid(f.min));if(o===false)return 1e9;return Math.abs(f.min-(p?p.minutt:sist+HVER))+(o==null?5:0)+(f.slag==='kiosk'?0:4)};
  const velg=(a,b)=>F.filter(f=>f.min>=a&&f.min<=b).map(f=>[poeng(f),f]).filter(q=>q[0]<1e9).sort((x,y)=>x[0]-y[0])[0];
  const plan=p=>{const n=velg(p.minutt-8,p.minutt+8);return{...(n?n[1]:{km:p.km,min:p.minutt,slag:'stopp',navn:p.navn||''}),planlagt:true,etter:Math.max(p.minutt,n?n[1].min:0)}};
  if(p)return plan(p);
  const v=velg(sist+HVER-12,sist+HVER+15)||velg(sist+HVER+15,sist+HVER+60);const q=v&&(stopp||[]).find(s=>s.minutt>=v[1].min-8&&s.minutt-v[1].min<=20);return q?plan(q):v?v[1]:null}

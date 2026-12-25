// Stengte veier langs ruten, fra Statens vegvesens trafikkmeldinger. Ren utregning, ingen posisjon sendes.
import {hav} from './logikk.js?v=21';
export const KILDE='https://traffic-info.atlas.vegvesen.no/traffic-information/messages?lang=no&include=geometry';
export const HODE={'X-System-ID':'kjorevaer',Accept:'application/vnd.svv.v1+geo+json'};
const tett=(L,steg)=>{const ut=[];for(let i=0;i<L.length;i++){if(i){const a=L[i-1],b=L[i],n=Math.min(400,Math.floor(hav(a,b)/steg));for(let j=1;j<=n;j++){const f=j/(n+1);ut.push(a.map((v,k)=>v+f*(b[k]-v)))}}ut.push(L[i])}return ut};
const rute=(p)=>Math.floor(p[0]*100)+','+Math.floor(p[1]*50);
/** Rutenett over ruten, så hver melding kan sjekkes raskt. */
export function nett(L){const N=new Map();for(const p of tett(L,.04)){const k=rute(p);N.has(k)?N.get(k).push(p):N.set(k,[p])}return N}
const naer=(N,p)=>{let b=null,d=.045;const y=Math.floor(p[0]*100),x=Math.floor(p[1]*50);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of N.get((y+i)+','+(x+j))||[]){const e=hav(p,q);if(e<d){d=e;b=q}}return b};
/** Hvor på ruten ligger meldingen? null når den gjelder en annen vei. */
export function paaRuten(N,g){if(!g)return null;const S=g.type==='Point'?[[g.coordinates]]:g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];let alle=0,treff=[],lengde=0;
  for(const s of S){const P=s.map(c=>[c[1],c[0]]);for(let i=1;i<P.length;i++)lengde+=hav(P[i-1],P[i]);for(const p of tett(P,.05)){alle++;const q=naer(N,p);if(q)treff.push(q[2])}}
  if(!treff.length)return null;const punkt=lengde<.15,andel=treff.length/alle;if(!punkt&&andel<.6&&treff.length*.05<.4)return null;
  treff.sort((a,b)=>a-b);return{fra:treff[0],til:treff.at(-1),punkt}}
const HEND=/accident|collision|incident|broken|obstruct|object|fallen|animalsOnTheRoad|avalanche|landslide|rockfall|mudslide|flood|slippery|snow|ice|wind|visibility|convoy|rescue|police|fire|spill|congest|queue|emergency/i,ARB=/work|event|timetable|permanent|overnight/i;
/** Hva slags hendelse er dette? */
export function veislag(q){const e=(q.trafficEvent||{}).trafficEventType||'',t=q.descriptionOfTrafficMessage||'',R=q.trafficRegulations||[];if(/accident|collision/i.test(e)||/ulykke|kollisjon|utforkjøring/i.test(t))return'ulykke';if(/kolonne/i.test(t)||R.some(r=>/convoy/i.test(r.type||'')))return'kolonne';if(/slippery|snow|ice|wind|visibility/i.test(e)&&!/debris/i.test(e))return'fore';if(HEND.test(e)&&!ARB.test(e))return'hindring';return'annet'}
/** Er meldingen av et slag som kan bety noe? «relevant» brukes også av serveren, så bare slike sendes til bilen. */
const obs=q=>veislag(q)!=='annet'||/stengt|ferje|risiko|fare for/i.test(q.descriptionOfTrafficMessage||'')||(q.trafficRegulations||[]).some(r=>/closed|closure/i.test(r.type||''))||['large','very_large'].includes(q.trafficImpact);
export const relevant=q=>q.trafficStatus==='RoadClosed'||(q.nextTrafficStatus||{}).trafficStatus==='RoadClosed'||obs(q);
/** Meldinger som betyr noe for turen. naar(km) gir tidspunktet dere er der. */
export function veimeldinger(j,L,naar,na){const N=nett(L),ut=[];
  for(const f of j.features){const q=f.properties,loc=q.location||{},R=q.trafficRegulations||[],T=t=>t?Date.parse(t):null;
    const lukket=q.trafficStatus==='RoadClosed',neste=q.nextTrafficStatus||{},obsT=obs(q);
    if(!lukket&&neste.trafficStatus!=='RoadClosed'&&!obsT)continue;const p=paaRuten(N,loc.geometry||f.geometry);if(!p)continue;const der=naar(p.fra);if(der==null)continue;
    const start=T(q.startTime),slutt=T(q.estimatedEndTime),bytte=T(neste.nextChangeTime);if(slutt&&slutt<na)continue;
    let niv=null,naarT='',tid=null;
    if(q.isActiveNow&&lukket){const aapner=neste.trafficStatus&&neste.trafficStatus!=='RoadClosed'?bytte:slutt;if(aapner&&aapner<der){niv='obs';naarT='Stengt nå, ventes åpnet';tid=aapner}else{niv='stengt';naarT='Stengt nå'}}
    else if(neste.trafficStatus==='RoadClosed'&&bytte&&bytte<=der+18e5){niv='stengt';naarT='Stenger';tid=bytte}
    else if(!q.isActiveNow&&lukket&&!bytte&&start&&start<=der){niv='obs';naarT='Kan være stengt når dere kommer'}
    else if(q.isActiveNow&&obsT){niv='obs'}else continue;
    const bare=R.some(r=>r.vehicleRestrictions&&r.vehicleRestrictions.length),sted=(q.locationDescriptionDetails||{}).simpleLocationDescription||q.descriptionOfLocation||'';
    const slag=veislag(q),hendt=slag!=='annet'&&!lukket&&neste.trafficStatus!=='RoadClosed',usikker=(p.punkt&&!hendt)||bare||/retning/i.test(sted);if(usikker&&niv==='stengt')niv='obs';
    ut.push({id:q.id,slag:niv==='stengt'?'stengt':slag,km:p.fra,til:p.til,niv,naarT,tid,usikker,sted,tekst:(q.descriptionOfTrafficMessage||'').replace(/\|/g,' ')})}
  return ut.sort((a,b)=>(a.niv==='stengt'?0:1)-(b.niv==='stengt'?0:1)||a.km-b.km)}

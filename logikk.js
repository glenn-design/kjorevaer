// Utregninger uten skjerm: rute, avstand, passeringstid, vær og utsatte strekninger.
export const hav=(a,b)=>{const p=Math.PI/180,x=Math.sin((b[0]-a[0])*p/2)**2+Math.cos(a[0]*p)*Math.cos(b[0]*p)*Math.sin((b[1]-a[1])*p/2)**2;return 12742*Math.asin(Math.sqrt(x))};
export const NAVN={sno:'Snø eller sludd',glatt:'Kan være glatt',vind:'Sterk vind',take:'Tåke',regn:'Kraftig regn'};

/** OSRM-svar -> linje [lat,lon,km,min] med minst 40 m mellom punktene, og fergene på veien. */
export function lagLinje(r){let km=0,min=0;const refs=new Set();const L=[],ferger=[];
  for(const l of r.legs)for(const s of l.steps){if(s.ref)refs.add(s.ref);const c=s.geometry.coordinates.map(q=>[q[1],q[0]]);let S=0;for(let i=1;i<c.length;i++)S+=hav(c[i-1],c[i]);
    if(s.mode==='ferry')ferger.push({lat:c[0][0],lon:c[0][1],navn:s.name||''});
    const k0=km,m0=min;let d=0;c.forEach((q,i)=>{if(i)d+=hav(c[i-1],q);const f=S?d/S:0;L.push([q[0],q[1],k0+f*s.distance/1000,m0+f*s.duration/60])});km=k0+s.distance/1000;min=m0+s.duration/60}
  const T=L.filter((q,i)=>!i||i===L.length-1);let sist=L[0];const ut=[L[0]];for(const q of L){if(q[2]-sist[2]>=.04){ut.push(q);sist=q}}if(ut.at(-1)!==L.at(-1))ut.push(T.at(-1));
  return{L:ut.map(q=>[+q[0].toFixed(5),+q[1].toFixed(5),+q[2].toFixed(3),+q[3].toFixed(3)]),ferger,refs:[...refs]}}

/** Nærmeste sted på linja. Går ruten to ganger samme vei, velges det som ligger nærmest forrige km. */
export function naermest(L,pos,hint=null){const kx=111.32*Math.cos(pos[0]*Math.PI/180),ky=110.57;const K=[];let best=1e9;
  for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],ax=(a[1]-pos[1])*kx,ay=(a[0]-pos[0])*ky,dx=(b[1]-a[1])*kx,dy=(b[0]-a[0])*ky,n=dx*dx+dy*dy,f=n?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/n)):0,d=Math.hypot(ax+f*dx,ay+f*dy);
    if(d<best+.06){best=Math.min(best,d);K.push([d,a[2]+f*(b[2]-a[2]),a[3]+f*(b[3]-a[3])])}}
  const G=K.filter(q=>q[0]<=best+.06),v=hint==null?G.reduce((x,y)=>y[0]<x[0]?y:x):G.reduce((x,y)=>Math.abs(y[1]-hint)<Math.abs(x[1]-hint)?y:x);
  return{avst:v[0],km:v[1],min:v[2]}}
export const vedKm=(L,km)=>{let a=0,b=L.length-1;while(b-a>1){const m=(a+b)>>1;L[m][2]<=km?a=m:b=m}const p=L[a],q=L[b],f=q[2]>p[2]?Math.max(0,Math.min(1,(km-p[2])/(q[2]-p[2]))):0;return p.map((v,i)=>v+f*(q[i]-v))};
export const utvalg=(L,hver=10)=>{const T=L.at(-1)[2],ut=[];for(let k=0;k<T-3;k+=hver)ut.push(vedKm(L,k));ut.push(L.at(-1));return ut.map(q=>({lat:+q[0].toFixed(4),lon:+q[1].toFixed(4),km:q[2],min:q[3]}))};

/** Når passeres et punkt? Under kjøring regnes det fra nå og her, ellers fra planlagt avreise. Stopp som ikke er passert legges til. */
export function passering(tur,na,der){const her=der&&der.pa&&der.km>=2,t0=her?na:Math.max(na,tur.avgang),km0=her?der.km:0,m0=her?der.min:0;
  return p=>p.km<km0-.05?null:t0+60000*(p.min-m0+(tur.stopp||[]).filter(s=>s.km<p.km-.05&&s.km>km0+.3).reduce((a,s)=>a+s.min,0))}

/** Været i en tidsserie fra Yr på tidspunktet t (ms). Samme regler som værsiden. */
export function vaer(ts,t){let i=-1;for(let j=0;j<ts.length&&ts[j].tid<=t;j++)i=j;if(i<0||i+1>=ts.length)return null;const a=ts[i],b=ts[i+1],w=(t-a.tid)/(b.tid-a.tid);if(!a.h)return null;
  const o={};for(const k of['t','v','g','tk','rh','t10'])o[k]=a[k]==null?null:b[k]==null?a[k]:a[k]+w*(b[k]-a[k]);if(a.h===6)o.g=o.tk=null;
  const s=a.s||'',mm=a.mm||0;const c=/snow|sleet/.test(s)?'sno':o.t<=0||(o.t10!=null&&o.t10<=0&&o.rh>=85)?'glatt':o.tk>=50||s==='fog'?'take':mm/a.h>=.5?'regn':mm>0?'lett':'fint';
  return{...o,c,mm,h:a.h,s,fare:c==='sno'||c==='glatt'?c:o.g>=15?'vind':c==='take'?c:mm/a.h>=2?'regn':null}}
export const krymp=(j,fra,til)=>j.properties.timeseries.map(q=>{const d=q.data.instant.details,h=q.data.next_1_hours?1:q.data.next_6_hours?6:0,n=h&&q.data[`next_${h}_hours`];return{tid:Date.parse(q.time),t:d.air_temperature,t10:d.air_temperature_percentile_10,v:d.wind_speed,g:d.wind_speed_of_gust,tk:d.fog_area_fraction,rh:d.relative_humidity,h,s:n?n.summary.symbol_code:null,mm:n?n.details.precipitation_amount??0:null}}).filter(q=>q.tid>fra-36e5*7&&q.tid<til);

/** Sammenhengende utsatte strekninger. P: punkter med km, tid og w (vær). */
export function utsatt(P){const Z=[];P.forEach((p,i)=>{const f=p.w&&p.w.fare;if(!f)return;const z=Z.at(-1),fra=i?(P[i-1].km+p.km)/2:p.km,til=i<P.length-1?(P[i+1].km+p.km)/2:p.km;
  if(z&&z.type===f&&z.sisteI===i-1){z.til=til;z.sisteI=i;z.P.push(p)}else Z.push({type:f,fra,til,sisteI:i,P:[p]})});return Z}
export const inni=(x,y,g)=>!!g&&(g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]).some(q=>{let n=false;const r=q[0];for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>y)!==(r[j][1]>y)&&x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0])n=!n;return n});

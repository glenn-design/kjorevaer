// Briefing: hva venter den neste timen? Rene regler og tegning. Alt kommer fra det appen alt har hentet; ingenting hentes herfra.
export const TIME=36e5,MAKS=4;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const n0=v=>String(Math.round(v)).replace('-','−').replace(/^−0$/,'0'),n1=v=>v.toFixed(1).replace('.',','),km=k=>k<10?n1(k):n0(k);
const om=(m,avreise)=>m<1?(avreise?'fra start':'nå'):avreise?`${n0(m)} min etter avreise`:`om ${n0(m)} min`;
/** Vekt i overskriften: stengt vei, meldt ulykke, fare her og nå, andre meldinger, vær, ulykkesstrekning, sol, pause, annet. */
const vekt=e=>e.slag==='stengt'?0:e.slag==='hendelse'?(e.alvor?1:e.vaer&&e.naa?2:e.lav?6.5:3):e.slag==='vaer'?(e.naa?2:4):{ulykke:5,sol:6,pause:7}[e.slag]??8;
/** s: {t0, slutt, km0, km1, P:[{w}], hull, E:[{slag,tit,sub,raad,t,til,km,kmTil,alvor,usikker}], kilder:[{navn,st,tekst}], pos} -> det som vises. */
export function briefing(s){const K=s.kilder||[],venter=K.filter(k=>k.st==='venter'),feil=K.filter(k=>k.st==='feil');
  if(!s.pos)return{klar:false,E:[],flere:0,K,tit:s.sent?'Finner ikke posisjonen':'Finner posisjonen',sub:s.sent?'Uten den vet ikke siden hva som venter den neste timen.':'Så regnes den neste timen ut.',hoyt:false,M:null,venter:true};
  const alle=(s.E||[]).filter(e=>e.slag==='stengt'||e.t<s.t0+TIME).map(e=>({...e,min:Math.max(0,(e.t-s.t0)/6e4),naa:e.t-s.t0<3e4})).map(e=>({...e,v:vekt(e)}));
  const E=[...alle].sort((a,b)=>a.v-b.v||a.t-b.t).slice(0,MAKS).sort((a,b)=>a.t-b.t).map((e,i)=>({...e,nr:i+1})),topp=[...E].sort((a,b)=>a.v-b.v||a.t-b.t)[0],fare=topp&&topp.v<=6.5;
  const W=(s.P||[]).map(p=>p.w).filter(Boolean),tall=(f,g)=>{const A=W.map(f).filter(v=>v!=null&&!isNaN(v));return A.length?g(...A):null};
  const M=W.length?{tMin:tall(w=>w.t,Math.min),tMaks:tall(w=>w.t,Math.max),kast:tall(w=>w.g,Math.max),vind:tall(w=>w.v,Math.max),mm:tall(w=>w.mm/(w.h||1),Math.max)}:null;
  const mangler=feil.map(k=>k.navn).concat(s.hull&&!feil.some(k=>k.navn==='Vær')?['Vær for deler av timen']:[]),huller=mangler.length?`Mangler: ${mangler.join(', ').toLowerCase()}.`:'';
  let tit,sub;if(fare){tit=`${topp.usikker?'Kan gjelde dere: '+topp.tit.toLowerCase():topp.tit}${topp.fast?'':' '+(topp.t>=s.t0+TIME?`om ${km(topp.km-s.km0)} km`:om(topp.min,s.avreise))}`;sub=topp.raad||''}
  else if(venter.length){tit='Kildene svarer';sub=`Venter på: ${venter.map(k=>k.navn).join(', ').toLowerCase()}.`}
  else if(huller){tit='Vet ikke nok om den neste timen';sub='Følg ekstra godt med.'}
  else{tit='Ingen meldte farer den neste timen';sub='Kjør etter forholdene. Det kan være glatt uten at det er meldt.'}
  return{klar:!venter.length,avreise:!!s.avreise,E,flere:alle.length-E.length,K,tit,sub,huller:venter.length&&!fare?'':huller,hoyt:!!fare,rod:!!topp&&(topp.v<=2||topp.v===4),topp:fare?topp:null,M,venter:venter.length>0}}
/** Én kort opplesing. Bare det viktigste, og aldri at det er trygt. */
export function tale(b,en,navnE=e=>e.titE||e.tit){if(!b.M&&!b.E.length&&!b.klar)return'';const T=b.E.filter(e=>e.v<=6.5).sort((a,c)=>a.v-c.v||a.t-c.t).slice(0,2).sort((a,c)=>a.t-c.t),m=e=>Math.max(1,Math.round(e.min)),A=b.avreise,g=x=>x<0?`minus ${-x}`:String(x);
  const k=b.M&&b.M.tMin!=null?Math.round(b.M.tMin):null;
  if(en)return['Briefing for the next hour.',...(T.length?T.map(e=>`${e.usikker?'Possibly on your road: ':''}${navnE(e)}${e.fast?'':' '+(e.naa?(A?'from the start':'here now'):e.langt?'further ahead':A?`about ${m(e)===1?'one minute':m(e)+' minutes'} after departure`:`in about ${m(e)===1?'one minute':m(e)+' minutes'}`)}.`):[b.huller?'Some data is missing, so pay extra attention.':'No hazards reported. Conditions can still change.']),k==null?'':`Lowest temperature ${g(k)} ${Math.abs(k)===1?'degree':'degrees'}.`,T.length&&b.huller?'Some data is missing.':''].filter(Boolean).join(' ');
  return['Dette venter den neste timen.',...(T.length?T.map(e=>`${e.usikker?'Kan gjelde dere: ':''}${e.tit}${e.fast?'':' '+(e.naa?(A?'fra start':'her nå'):e.langt?'lenger framme':A?`cirka ${m(e)===1?'ett minutt':m(e)+' minutter'} etter avreise`:`om cirka ${m(e)===1?'ett minutt':m(e)+' minutter'}`)}.`):[b.huller?'Noen data mangler, så følg ekstra godt med.':'Ingen farer er meldt. Forholdene kan likevel endre seg.']),k==null?'':`Kaldest ${g(k)} ${Math.abs(k)===1?'grad':'grader'}.`,T.length&&b.huller?'Noen data mangler.':''].filter(Boolean).join(' ')}

/** Kartet: den ekte ruten den neste timen. L: [lat,lon,km], merker hvert 15. minutt, koordinatnett i ekte grader. */
export function sporkart({L,E,merker,B=360,H=250}){if(!L||L.length<2)return'';const c=Math.cos(L[0][0]*Math.PI/180),xs=L.map(p=>p[1]*c),ys=L.map(p=>-p[0]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),pad=46,k=Math.min((B-2*pad)/Math.max(x1-x0,.002),(H-2*pad)/Math.max(y1-y0,.002)),dx=(B-k*(x1-x0))/2,dy=(H-k*(y1-y0))/2;
  const X=p=>[dx+k*(p[1]*c-x0),dy+k*(-p[0]-y0)],r=q=>q.map(v=>v.toFixed(1)).join(' '),ved=v=>{let i=1;while(i<L.length-1&&L[i][2]<v)i++;const a=L[i-1],b=L[i],f=b[2]>a[2]?Math.max(0,Math.min(1,(v-a[2])/(b[2]-a[2]))):0;const p=X([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])]);
      const u=X(L[Math.max(0,i-4)]),w=X(L[Math.min(L.length-1,i+3)]),d=Math.hypot(w[0]-u[0],w[1]-u[1])||1;return{p,n:[-(w[1]-u[1])/d,(w[0]-u[0])/d]}};
  const bane=(a,b)=>'M'+[ved(a).p,...L.filter(q=>q[2]>a&&q[2]<b).map(X),ved(b).p].map(r).join('L'),k0=L[0][2],k1=L.at(-1)[2];
  // koordinatnett: ekte lengde- og breddegrader
  const spenn=H/k,steg=[.02,.05,.1,.2,.5,1].find(s=>spenn/s<=5)||1,G=[];const la=v=>dy+k*(-v-y0),lo=v=>dx+k*(v*c-x0);
  for(let v=Math.ceil((-y0-(H-dy)/k)/steg)*steg;la(v)>0;v+=steg)if(la(v)<H)G.push(`<path d="M0 ${la(v).toFixed(1)}H${B}"/><text x="6" y="${(la(v)-4).toFixed(1)}">${v.toFixed(2)}° N</text>`);
  const st2=steg*2;for(let v=Math.ceil((x0-dx/k)/c/st2)*st2;lo(v)<B;v+=st2)if(lo(v)>0)G.push(`<path d="M${lo(v).toFixed(1)} 0V${H}"/><text x="${(lo(v)+4).toFixed(1)}" y="${H-6}">${v.toFixed(2)}° Ø</text>`);
  // målestokk: 1 breddegrad er 111 km
  const kmPx=k/111.2,mk=[1,2,5,10,20,50].filter(q=>q*kmPx<=B*.28).at(-1)||1;
  const lagt=[],vei=L.map(X),ledig=(p,n,start)=>{for(const krav of[15,0])for(const f of[start,-start,start*1.5,-start*1.5,start*2.2,-start*2.2,start*3,-start*3]){const q=[Math.max(16,Math.min(B-16,p[0]+n[0]*f)),Math.max(16,Math.min(H-20,p[1]+n[1]*f))];if(lagt.every(l=>Math.hypot(l[0]-q[0],l[1]-q[1])>30)&&vei.every(l=>Math.hypot((l[0]-q[0])/(krav?1.7:1),l[1]-q[1])>=krav)){lagt.push(q);return q}}const q=[Math.max(16,Math.min(B-16,p[0]+n[0]*start)),Math.max(16,Math.min(H-20,p[1]+n[1]*start))];lagt.push(q);return q};
  const inne=E.filter(e=>e.km<=k1&&!e.langt),strek=inne.filter(e=>e.kmTil!=null).map(e=>`<path class="fare ${e.slag==='ulykke'?'gul':'rod'}" d="${bane(Math.max(k0,e.km),Math.max(Math.min(k1,e.kmTil),Math.max(k0,e.km)+.4))}"/>`).join('');
  const naa=ved(k0).p;lagt.push(naa);
  const funn=inne.map(e=>{const{p,n}=ved(Math.max(k0,e.km)),q=ledig(p,n,30),rod=['stengt','vaer','hendelse'].includes(e.slag);return`<g class="funn ${rod?'rod':e.slag==='ulykke'||e.slag==='sol'?'gul':''}${e.topp?' topp':''}" style="--d:${(.5+e.min/60).toFixed(2)}s">${e.topp?`<circle class="ring" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="9"/>`:''}<path d="M${r(p)}L${r(q)}"/><circle class="pkt" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4"/><circle class="nr" cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="13"/><text x="${q[0].toFixed(1)}" y="${(q[1]+5).toFixed(1)}">${e.nr}</text></g>`}).join('');
  const tid=(merker||[]).map(m=>{const{p,n}=ved(m.km),q=ledig(p,[-n[0],-n[1]],20);return`<g class="tid"><path d="M${r([p[0]-n[0]*6,p[1]-n[1]*6])}L${r([p[0]+n[0]*6,p[1]+n[1]*6])}"/><text x="${q[0].toFixed(1)}" y="${(q[1]+4).toFixed(1)}">${esc(m.tekst)}</text></g>`}).join('');
  return`<svg viewBox="0 0 ${B} ${H}" aria-hidden="true"><g class="nett">${G.join('')}</g><path class="kant" d="${bane(k0,k1)}"/>${strek}<path class="rute" pathLength="1" d="${bane(k0,k1)}"/>${tid}${funn}<g class="her"><circle class="ring" cx="${naa[0].toFixed(1)}" cy="${naa[1].toFixed(1)}" r="8"/><circle cx="${naa[0].toFixed(1)}" cy="${naa[1].toFixed(1)}" r="7"/></g><g class="skala"><path d="M${B-12-mk*kmPx} 12v6h${(mk*kmPx).toFixed(1)}v-6"/><text x="${B-12}" y="32">${mk} km</text></g></svg>`}

/** Måler med fast skala. merke er grensen appen selv varsler ved. */
const maaler=(tit,fra,til,a,b,merke,mtekst,farlig)=>{const x=v=>(100*Math.max(0,Math.min(1,(v-a)/(b-a)))).toFixed(1),v=Math.max(3,x(til)-x(fra));return`<div class="maaler${farlig?' rod':''}"><b>${esc(tit)}</b><i><s style="left:${Math.min(97,x(fra))}%;width:${v}%"></s><u style="left:${x(merke)}%"></u></i><small style="--x:${x(merke)}%"><span>${esc(mtekst)}</span></small></div>`};
export function maalere(M){if(!M)return'<p class="tomt">Ingen værtall for den neste timen ennå.</p>';const t=[];
  if(M.tMin!=null)t.push(maaler(Math.round(M.tMin)===Math.round(M.tMaks)?`${n0(M.tMin)} grader hele veien`:`${n0(M.tMin)} til ${n0(M.tMaks)} grader`,M.tMin,M.tMaks,-20,20,0,'0°',M.tMin<=0));
  const g=M.kast??M.vind;if(g!=null)t.push(maaler(M.kast!=null?`Vindkast opptil ${n0(g)} m/s`:`Vind opptil ${n0(g)} m/s, kast ukjent`,0,g,0,30,15,'sterk 15',g>=15));
  if(M.mm!=null)t.push(maaler(M.mm<.05?'Ingen nedbør meldt':`Nedbør opptil ${n1(M.mm)} mm i timen`,0,M.mm,0,4,2,'kraftig 2',M.mm>=2));return t.join('')}
export const funnliste=(b,kl)=>b.E.map(e=>`<li class="${['stengt','vaer','hendelse'].includes(e.slag)?'rod':e.slag==='ulykke'||e.slag==='sol'?'gul':''}"><em>${e.nr}</em><div><b>${esc((e.usikker?'Kan gjelde dere: ':'')+e.tit)}</b><span>${esc(e.sub)}</span></div><p><b>${e.naa?'Nå':e.langt?`${km(e.avst)} km`:n0(e.min)+' min'}</b><span>${e.langt?'lenger fram':`kl. ${kl(e.t)}`}</span></p></li>`).join('')+(b.flere>0?`<li class="til">${b.flere} til i lista under kartet</li>`:'');
export const kilder=K=>K.map(k=>`<li class="${k.st}"><i></i><b>${esc(k.navn)}</b> ${esc(k.tekst)}</li>`).join('');

import {hav,NAVN,lagLinje,naermest,vedKm,utvalg,passering,vaer,krymp,utsatt,inni} from './logikk.js?v=13';import {hentUlykker,utsatteUlykker} from './ulykker.js?v=13';import {steg,FOER,raad} from './alarm.js?v=13';import {KILDE,HODE,veimeldinger} from './vei.js?v=13';import {langsRuten,nestePause,aapent,VARSEL,HVIL} from './pause.js?v=13';import {BILDER,bildeFor,motSol} from './bilder.js?v=13';import {lagGrok,AARSAK} from './grok.js?v=13';
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const lagre=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}},les=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const kl=t=>new Intl.DateTimeFormat('nb-NO',{timeZone:'Europe/Oslo',hour:'2-digit',minute:'2-digit'}).format(t).replace(':','.'),dag=t=>new Intl.DateTimeFormat('nb-NO',{timeZone:'Europe/Oslo',weekday:'long'}).format(t);
const n0=v=>String(Math.round(v)).replace('-','−'),kmt=k=>k<10?k.toFixed(1).replace('.',','):n0(k),varighet=m=>m<1?'under 1 min':m<60?`${n0(m)} min`:`${Math.floor(Math.round(m)/60)} t ${Math.round(m)%60} min`;
let sim=null;const na=()=>sim?sim.t:Date.now(); // under simulering går klokka etter turen
async function hent(u,ms=20000,headers){const r=await fetch(u,{signal:AbortSignal.timeout(ms),headers});if(!r.ok)throw Error('Svar '+r.status);return r.json()}
const flere=async(L,n,f)=>{const ut=[];let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<L.length){const j=i++;ut[j]=await f(L[j],j)}}));return ut};

// Yr tåler ikke mange oppslag på en gang: høyst åtte i sekundet, og nytt forsøk med lengre pause
let nesteYr=0;const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function yr(u,gjelder){for(let i=0;;i++){const t=Math.max(Date.now(),nesteYr);nesteYr=t+125;await pause(t-Date.now());if(!gjelder())throw Error('avbrutt');try{return await hent(u)}catch(e){if(i>=2)throw e;nesteYr=Math.max(nesteYr,Date.now()+1500*(i+1))}}}
// --- turer: den planlagte turen kommer i lenken etter # og lagres bare på mobilen
let turer=les('turer')||[],valgt=les('valgt')||0,tur=null,der=null,utenfor=0,folg=true,stemme=false,vakt=null,laas=null,sagt=[],kjor=0;
const GROKTJENER='https://grok-production-d742c9db.up.railway.app';let bil=!!les('bil')||/tesla|qtcarbrowser/i.test(navigator.userAgent),visEtter=null;
function nyeTurer(){valgt=0;lagre('valgt',0);lagre('turer',turer);if(turer[0]&&turer[0].folk)lagre('folk',turer[0].folk);if(turer[0]&&turer[0].grok)lagre('grok',turer[0].grok);lagre('egen',null);for(const i of[0,1,2,3,4,5])lagre('rute'+i,null)}
const tjener=async(sti,b)=>{const r=await fetch(GROKTJENER+sti,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b),signal:AbortSignal.timeout(9000)});if(!r.ok)throw Object.assign(Error('svar'),{kode:r.status});return r.json()};
// engangslenken Grok åpner i bilens nettleser
const es=location.hash.match(/^#s=([a-f0-9]{32})$/);if(es){history.replaceState(null,'',location.pathname);try{const p=await tjener('/engang',{k:es[1]});if(JSON.stringify(p.turer)!==JSON.stringify(turer)){turer=p.turer;nyeTurer()}bil=true;lagre('bil',true)}catch{if(!turer.length)$('melding').textContent='Lenken er brukt eller gått ut. Koble til med koden under.'}}
try{const m=location.hash.match(/^#(tur|z)=(.+)/);if(m){const b=Uint8Array.from(atob(m[2].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));turer=JSON.parse(m[1]==='z'?await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).text():new TextDecoder().decode(b));valgt=0;nyeTurer();history.replaceState(null,'',location.pathname)}}catch{$('melding').textContent='Lenken til turen kunne ikke leses.'}

const kart=L.map('kart',{zoomControl:false,attributionControl:false,center:[60.2,7.6],zoom:7});L.control.zoom({position:'topleft',zoomInTitle:'Zoom inn',zoomOutTitle:'Zoom ut'}).addTo(kart);
L.tileLayer('https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png',{maxZoom:18,crossOrigin:true}).addTo(kart);
const lagR=L.layerGroup().addTo(kart),lagM=L.layerGroup().addTo(kart),lagP=L.layerGroup().addTo(kart);kart.on('zoomend',()=>{lagM.eachLayer(l=>l.setRadius&&l.setRadius(kart.getZoom()<10?3:7))});kart.on('dragstart',()=>{folg=false;knapper()});
const farge=k=>getComputedStyle(document.documentElement).getPropertyValue('--'+k)&&{sno:'#9c1481',glatt:'#d4311c',vind:'#8a5a00',take:'#6f6489',regn:'#1458b8',lett:'#4aa3dd',fint:'#2e9152'}[k]||'#565d61';

// --- henting
async function rute(P){const j=await hent('https://router.project-osrm.org/route/v1/driving/'+P.map(p=>`${(+p.lon).toFixed(4)},${(+p.lat).toFixed(4)}`).join(';')+'?overview=false&steps=true&geometries=geojson',30000);if(j.code!=='Ok')throw Error('ingen rute');
  // en rute som starter eller slutter langt fra stedet, finnes ikke på vei
  if(j.waypoints.some((w,i)=>hav([w.location[1],w.location[0]],[P[i].lat,P[i].lon])>5))throw Error('ingen vei');return lagLinje(j.routes[0])}
async function lagTur(def){const r=await rute(def.pts),T={navn:def.navn,avgang:def.avgang,til:def.pts.at(-1),L:r.L,id:na()};
  const paa=(p,maks)=>{const q=naermest(r.L,[p.lat,p.lon]);return q.avst<=maks?q.km:null};
  T.stopp=(def.stopp||[]).map(s=>({...s,km:paa(s,1)})).filter(s=>s.km!=null);T.alleNotat=def.notat||[];
  T.notat=(def.notat||[]).map(s=>({...s,km:paa(s,1)})).filter(s=>s.km!=null);
  for(const f of r.ferger)if(!T.notat.some(q=>q.ferge&&hav([q.lat,q.lon],[f.lat,f.lon])<8))T.notat.push({...f,km:paa(f,1)??0,ferge:true,fet:'Ferge '+f.navn,tekst:'Sjekk avgangene. Ventetid er ikke med i tidene.'});
  T.P=utvalg(r.L);T.kjente=[...def.pts,...(def.stopp||[])].filter(q=>q.navn&&q.navn!=='her');try{const q=[];for(let i=0;i<T.P.length;i+=50){const j=await hent('https://ws.geonorge.no/hoydedata/v1/punkt?koordsys=4258&punkter='+encodeURIComponent(JSON.stringify(T.P.slice(i,i+50).map(p=>[p.lon,p.lat]))));q.push(...j.punkter)}T.P.forEach((p,i)=>{if(q[i]&&q[i].z!=null)p.z=Math.max(0,Math.round(q[i].z))})}catch{}
  return T}
async function vaerFor(T){const fra=na(),til=Math.max(fra,T.avgang)+36e5*24;let feil=0;
  await flere(T.P,3,async p=>{try{const j=await yr(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${p.lat}&lon=${p.lon}`+(p.z==null?'':`&altitude=${p.z}`),()=>tur===T);p.ts=krymp(j,fra,til)}catch{feil++}});
  try{const a=await hent('https://api.met.no/weatherapi/metalerts/2.0/current.json');T.fare=a.features.filter(f=>f.properties.geographicDomain==='land').map(f=>{const iv=f.when&&f.when.interval||[],q=f.properties;return{navn:q.eventAwarenessName||q.event,tekst:(q.area||'')+'. '+(q.description||''),fra:Date.parse(iv[0]),til:Date.parse(iv[1]),i:T.P.map((p,i)=>inni(p.lon,p.lat,f.geometry)?i:-1).filter(i=>i>=0)}}).filter(f=>f.i.length)}catch{T.fareFeil=true}
  if(feil<T.P.length)T.hentet=na();T.mangler=feil;T.prov=na();return feil}
async function stedsnavn(T,p){if(p.sted!==undefined)return;p.sted=null;const nær=(T.kjente||[]).filter(q=>hav([q.lat,q.lon],[p.lat,p.lon])<4)[0];if(nær){p.sted=nær.navn;return}try{const j=await hent(`https://ws.geonorge.no/stedsnavn/v1/punkt?nord=${p.lat}&ost=${p.lon}&koordsys=4258&radius=4000&utkoordsys=4258&treffPerSide=500`),V=['By','Tettsted','Tettbebyggelse','Bygdelag (bygd)','Grend','Boligfelt','Fjellovergang','Fjellområde','Vann','Innsjø','Dal','Fjell'];
  const R=(j.navn||[]).filter(q=>V.includes(q.navneobjekttype)).map(q=>({n:q.stedsnavn[0].skrivemåte,s:[0,0,0,1,2.5,3,2,3.5,4,4,4,4.5][V.indexOf(q.navneobjekttype)]+q.meterFraPunkt/1000})).sort((a,b)=>a.s-b.s);if(R[0]){p.sted=R[0].n;husk();tegn()}}catch{p.sted=undefined}}
// Ulykker hentes én gang per rute. Mangler de, sier siden fra og prøver igjen.
async function ulykkerFor(T){if(T.ul&&!T.ul.feil||T.ulTravel)return;T.ulTravel=true;T.ulProv=na();try{const g=()=>{if(tur!==T)throw Error('avbrutt')},h=async u=>{g();for(let i=0;;i++)try{return await hent(u,25000)}catch(e){if(i>=1)throw e;await pause(1500);g()}};
  const{U,feil}=await hentUlykker(T.L,h),Z=await utsatteUlykker(T.L,U,h);if(tur!==T)return;T.ul={Z,feil}}catch{if(tur===T)T.ul=T.ul||{Z:[],feil:-1}}finally{delete T.ulTravel}
  if(tur===T){husk();tegn()}}
const husk=()=>{if(tur)lagre(tur.egen?'egen':'rute'+valgt,tur)};
const forvarm=T=>{for(const z of[8,10,11]){const S=new Set(T.P.map(p=>{const n=2**z,r=p.lat*Math.PI/180;return Math.floor((p.lon+180)/360*n)+'/'+Math.floor((1-Math.asinh(Math.tan(r))/Math.PI)/2*n)}));flere([...S],4,async q=>{const[x,y]=q.split('/');try{await fetch(`https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/${z}/${y}/${x}.png`)}catch{}})}};

// --- stengte veier: sjekkes når dere starter, og hvert tiende minutt underveis
const naarTid=t=>t?` ${dag(t)} kl. ${kl(t)}`:'',veiTit=m=>m.usikker&&m.naarT?`Kan gjelde dere: ${m.naarT.toLowerCase()}${naarTid(m.tid)}`:(m.naarT||'Trafikkmelding')+naarTid(m.tid);
async function veisjekk(si=true){const T=tur;if(!T||T.veiTravel)return;T.veiTravel=true;$('veier').hidden=false;if(!T.vei)$('veitit').textContent='Sjekker om veiene er åpne …';
  const klokke=Date.now(),kjent=new Set(((T.vei&&T.vei.M)||[]).map(m=>m.id+m.niv));
  try{const j=await hent(KILDE,30000,HODE);if(!Array.isArray(j.features)||!j.features.length)throw Error('tomt svar');if(tur!==T)return;const f=passering(T,klokke,sim?null:der);T.vei={M:veimeldinger(j,T.L,k=>{const p=vedKm(T.L,k);return f({km:k,min:p[3]})},klokke),tid:klokke}}
  catch{if(tur!==T)return;T.vei={...(T.vei||{M:[]}),feil:klokke}}finally{delete T.veiTravel}
  visVei();husk();if(!sim)tegn();
  if(!si||!stemme)return;const M=T.vei.M,S=M.filter(m=>m.niv==='stengt'),nyS=S.filter(m=>!kjent.has(m.id+m.niv));
  if(T.vei.feil)snakk('Jeg fikk ikke sjekket om veiene er åpne. Ring 1 7 5 før dere kjører.');
  else if(nyS.length)snakk(`Stopp. ${nyS.map(m=>`${m.naarT}${naarTid(m.tid)}: ${m.sted}`).join('. ')}. Sjekk en annen vei før dere kjører.`);
  else if(!kjent.size&&si==='start')snakk(S.length?'Det er meldt stengt vei på ruten.':`Ingen ${M.length?'sikre ':''}meldinger om stengt vei på ruten.${M.length?` ${M.length===1?'Én melding':M.length+' meldinger'} bør du lese før dere kjører.`:''}`)}
function visVei(){const v=tur&&tur.vei;$('veier').hidden=!v;if(!v)return;const S=v.M.filter(m=>m.niv==='stengt');$('veier').className=S.length?'stengt':v.feil||v.M.length?'obs':'';
  $('veitit').textContent=v.feil?`Fikk ikke sjekket veiene kl. ${kl(v.feil)}. Ring 175 før dere kjører.`:S.length?`Stengt vei på ruten (sjekket kl. ${kl(v.tid)})`:`Ingen ${v.M.length?'sikre ':''}meldinger om stengt vei på ruten (sjekket kl. ${kl(v.tid)})`;
  $('veiliste').innerHTML=v.M.map(m=>`<li><b>${esc(veiTit(m))}</b>${esc(m.sted)}. ${esc(m.tekst)} <span>Ca. ${kmt(m.km)} km fra start.</span></li>`).join('')}

// --- visning
let Zn=[],feste=[];
function regn(){const t=na(),her=der&&der.pa,f=passering(tur,t,der);tur.P.forEach(p=>{let q=f(p);if(q==null&&her&&der.km-p.km<10)q=t;p.tid=q;p.w=q!=null&&p.ts?vaer(p.ts,q):null});
  const k0=her?der.km:0;Zn=utsatt(tur.P).filter(z=>z.til>k0);feste=tur.notat.filter(q=>q.km>=k0-1);
  const N=[...Zn.map(z=>({...z,km:Math.max(k0,z.fra)})),...feste.map(q=>({...q,note:true})),...((tur.ul&&tur.ul.Z)||[]).filter(z=>z.til>k0).map(z=>({...z,ul:true,type:'ulykke',note:true,km:Math.max(k0,z.fra),fet:'Ulykkesutsatt strekning'+(z.sted?', '+z.sted:''),tekst:`${z.n} ulykker med personskade siden ${z.siden}${z.glatt?`, ${z.glatt} på snø, is eller glatt vei`:''}. ${kmt(z.til-Math.max(k0,z.fra))} km lang.`})),...((tur.vei&&tur.vei.M)||[]).filter(m=>m.til>k0-.2).map(m=>({note:true,vei:m,km:Math.max(k0,m.km),fet:veiTit(m),tekst:`${m.sted}. ${m.tekst}`})),...(()=>{const p=PS.id===tur.id&&her?PS.neste:tur.F&&!her?nestePause(tur.F,stoppMin(tur),0,m=>Math.max(t,tur.avgang)+6e4*m):null;return p&&p.km>k0?[{note:true,km:p.km,fet:'Pause: '+pauseNavn(p),tekst:(p.slag==='wc'?'Toalett.':p.slag==='kiosk'?'Bensinstasjon, som regel med toalett og drikke.':'Planlagt stopp.')+(p.slag!=='wc'?' Sjekk at det er åpent.':'')}]:[]})(),...(tur.fare||[]).filter(q=>q.i.some(i=>tur.P[i].tid!=null&&tur.P[i].tid>=q.fra&&tur.P[i].tid<=q.til)).map(q=>({note:true,far:true,km:Math.max(k0,tur.P[q.i[0]].km),fet:'Farevarsel: '+q.navn,tekst:q.tekst}))];
  return N.sort((a,b)=>a.km-b.km).map((q,i)=>({...q,nr:i+1,avst:q.km-k0,tid:f({km:q.km,min:vedKm(tur.L,q.km)[3]})??t}))}
const maal=z=>{const W=z.P.map(p=>p.w).filter(Boolean);if(!W.length)return'';const a=Math.min(...W.map(w=>w.t)),b=Math.max(...W.map(w=>w.t)),g=Math.max(...W.map(w=>w.g||0));return`${n0(a)===n0(b)?n0(a):n0(a)+' til '+n0(b)} ${n0(a)===n0(b)&&Math.abs(Math.round(a))===1?'grad':'grader'}`+(g>=8?`, kast ${n0(g)} m/s`:'')};
const stedFor=z=>{const a=z.P[0].sted,b=z.P.at(-1).sted;return a&&b&&a!==b?`${a}–${b}`:a||b||''};
let N=[],popp=null;
function tegn(){if(!tur)return;N=regn();const her=der&&der.pa,neste=N.find(q=>!q.note),T=tur.L.at(-1)[2],slutt=tur.P.at(-1).tid,hull=tur.P.filter(p=>p.tid!=null&&!p.w).length;
  const uls=her&&N.find(q=>q.ul&&(q.avst<.1||vedKm(tur.L,q.fra)[3]-der.min<=FOER)),inn=neste&&her&&neste.avst<.1;$('innhold').hidden=false;
  const sl=slutt==null?'':`Fremme ${dag(slutt)} ca. ${kl(slutt)}`;
  $('tit').textContent=neste?(inn?`${NAVN[neste.type]} her, i ${kmt(neste.til-der.km)} km til`:her?`${NAVN[neste.type]} om ${kmt(neste.avst)} km`:neste.km<1?`${NAVN[neste.type]} fra start`:`${NAVN[neste.type]} ${n0(neste.km)} km ut på turen`):!tur.hentet?'Henter været …':hull?'Været mangler for deler av ruten':'Ingen utsatte strekninger foran dere';
  $('und').textContent=[neste&&!inn?`${her?`Ca. ${varighet((neste.tid-na())/6e4)}, k`:'K'}l. ${kl(neste.tid)}${stedFor(neste)?', '+stedFor(neste):''}`:neste?stedFor(neste):'',her?`${kmt(T-der.km)} km igjen`:tur.navn,sl].filter(Boolean).join('. ')+'.';
  $('liste').innerHTML=N.map((q,i)=>`<li><button data-i="${i}"><span class="nr${q.ul?' ul':''}">${q.nr}</span><span><b>${esc(q.note?q.fet:NAVN[q.type]+(stedFor(q)?', '+stedFor(q):''))}</b><small>${q.note?esc(q.tekst):`${maal(q)}. ${kmt(q.til-Math.max(q.fra,her?der.km:0))} km lang`}</small></span><span class="km">${q.avst<.1&&her?'Her':kmt(q.avst)+' km'}<small>kl. ${kl(q.tid)}</small></span></button></li>`).join('')||(hull||!tur.hentet?'':'<li><p>Ingen utsatte strekninger på resten av ruten.</p></li>');
  const gml=tur.hentet?(na()-tur.hentet)/6e4:null;$('alder').textContent=(gml==null?'Været er ikke hentet ennå.':`Været ble hentet kl. ${kl(tur.hentet)}${gml>120?', og er gammelt. Sjekk dekningen':''}.`)+(tur.hentet&&hull?` Været mangler for ${hull} av ${tur.P.length} steder, grå strek på kartet. Der kan det være utsatt uten at siden sier fra.`:tur.mangler?` ${tur.mangler} steder har eldre vær.`:'')+(tur.fareFeil?' Farevarsler ble ikke hentet.':'');
  if(uls){$('tit').textContent=uls.avst<.1?'Ulykkesutsatt strekning her':`Ulykkesutsatt strekning om ${kmt(uls.avst)} km`;$('und').textContent=uls.tekst+(neste?` ${inn?'Her: ':'Senere: '}${NAVN[neste.type].toLowerCase()}${inn?'':` om ${kmt(neste.avst)} km`}.`:'')}
  $('alder').textContent+=!tur.ul?' Henter ulykkesdata …':tur.ul.feil?' Ulykkesdata mangler for hele eller deler av ruten.':'';
  lagR.clearLayers();lagM.clearLayers();const linje=(a,b)=>[vedKm(tur.L,a),...tur.L.filter(q=>q[2]>a&&q[2]<b),vedKm(tur.L,b)].map(q=>[q[0],q[1]]);
  L.polyline(tur.L.map(q=>[q[0],q[1]]),{color:'#fff',weight:11,interactive:false}).addTo(lagR);
  tur.P.forEach((p,i)=>{const a=i?(tur.P[i-1].km+p.km)/2:0,b=i<tur.P.length-1?(tur.P[i+1].km+p.km)/2:T;L.polyline(linje(a,b),{color:p.w?farge(p.w.fare||p.w.c):'#8b9194',weight:7,interactive:false}).addTo(lagR);
    if(p.w)L.circleMarker([p.lat,p.lon],{radius:kart.getZoom()<10?3:7,color:'#14181a',weight:2,fillColor:'#fff',fillOpacity:1}).bindPopup(()=>!p.w?'Passert':`<b>${esc(p.sted||kmt(p.km)+' km')}</b>, kl. ${kl(p.tid)}<br>${n0(p.w.t)}°, nedbør ${p.w.mm.toFixed(1).replace('.',',')} mm${p.w.h===6?' på seks timer':''}, vind ${n0(p.w.v)} m/s${p.w.g==null?'':', kast '+n0(p.w.g)}`).addTo(lagM)});
  N.forEach((q,i)=>{const p=vedKm(tur.L,q.note&&!q.ul?q.km:(Math.max(q.fra,q.km)+q.til)/2);if(q.ul)L.polyline(linje(q.km,q.til),{color:'#ffd21a',weight:15,opacity:.95,interactive:false}).addTo(lagR).bringToBack();L.marker([p[0],p[1]],{icon:L.divIcon({className:'',html:`<span class="nr${q.ul?' ul':''}">${q.nr}</span>`,iconSize:[30,30]}),title:q.note?q.fet:NAVN[q.type],zIndexOffset:500}).on('click',()=>vis(i)).addTo(lagM)});
  Zn.forEach(z=>z.P.forEach(p=>stedsnavn(tur,p)));for(const z of(tur.ul&&tur.ul.Z)||[]){if(z.lat==null){const p=vedKm(tur.L,(z.fra+z.til)/2);z.lat=+p[0].toFixed(4);z.lon=+p[1].toFixed(4)}stedsnavn(tur,z)}knapper();si();alarmer()}
function vis(i){const q=N[i];if(!q)return;folg=false;const a=vedKm(tur.L,q.km),b=vedKm(tur.L,q.note&&!q.ul?q.km:q.til),B=L.latLngBounds([[a[0],a[1]],[b[0],b[1]]]);kart.fitBounds(B,{maxZoom:13,padding:[40,40]});const m=vedKm(tur.L,q.note&&!q.ul?q.km:(q.km+q.til)/2);
  L.popup({maxWidth:270}).setLatLng([m[0],m[1]]).setContent(`<b>${q.nr}. ${esc(q.note?q.fet:NAVN[q.type])}</b><br>${esc(q.note?q.tekst:[stedFor(q),maal(q)].filter(Boolean).join('. '))}<br>Om ${kmt(q.avst)} km, kl. ${kl(q.tid)}`).openOn(kart);$('kart').scrollIntoView({block:'nearest'});knapper()}
function hele(){folg=false;if(tur)kart.fitBounds(tur.L.map(q=>[q[0],q[1]]),{padding:[24,24]});knapper()}
function knapper(){$('pos').setAttribute('aria-pressed',vakt!=null);$('pos').textContent=vakt==null?'Start turen':der&&!folg?'Følg oss på kartet':'Stopp turen';$('stemme').setAttribute('aria-pressed',stemme);$('plan').hidden=!(tur&&tur.egen&&turer.length);$('hele').hidden=!tur;$('simuler').hidden=!tur;$('simuler').textContent=sim?'Stopp simuleringen':'Simuler nå';
  $('turvalg').hidden=turer.length<2||!!(tur&&tur.egen);$('turvalg').innerHTML=turer.map((t,i)=>`<button data-t="${i}" aria-pressed="${i===valgt}">${esc(t.kort||t.navn)}</button>`).join('')}

// --- stemme: 20 km før, og når dere kjører inn i strekningen
// All tale går gjennom snakk(). En annen stemme, for eksempel Grok, kan kobles på med kjorevaer.brukStemme().
let annenStemme=null,grok=null;const ti=()=>{window.speechSynthesis&&speechSynthesis.cancel();if(grok)grok.ti()};const snakk=(t,slag='beskjed')=>{dispatchEvent(new CustomEvent('kjorevaer:beskjed',{detail:{slag,tekst:t,simulering:!!sim}}));if(annenStemme){try{Promise.resolve(annenStemme(t,slag)).then(ok=>{if(ok===false)mobilstemme(t)},()=>mobilstemme(t));return}catch{}}mobilstemme(t)};
const mobilstemme=t=>{if(!('speechSynthesis'in window))return;const u=new SpeechSynthesisUtterance(t);u.lang='nb-NO';const v=speechSynthesis.getVoices().find(v=>/^(nb|no)/i.test(v.lang));if(v)u.voice=v;speechSynthesis.speak(u)};
// Tre myke pling: varme og dype når det blir rødt, lette og stigende når dere er ute.
let lyd=null,stille=false;const aapneLyd=()=>{try{lyd=lyd||new(window.AudioContext||window.webkitAudioContext)();lyd.resume()}catch{}};
const pling=ute=>{if(!lyd||!stemme)return;lyd.resume();(ute?[784,988,1175]:[523,523,523]).forEach((f,i)=>{const t=lyd.currentTime+.05+i*(ute?.3:.6),l=ute?.7:1.1;[[1,ute?.16:.42],[2,ute?.03:.1]].forEach(([m,v])=>{const o=lyd.createOscillator(),g=lyd.createGain();o.frequency.value=f*m;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+l);o.connect(g).connect(lyd.destination);o.start(t);o.stop(t+l+.02)})})};
// Tidlig beskjed om vær, 20 km før. Bare tale.
function si(){if(!stemme||!(der&&der.pa)||der.km<1)return;const z=tidlig();if(z){if(sim)sim.stopp='tidlig';snakk(tidligTekst(z))}}
function tidlig(){for(const z of N.filter(q=>!q.note)){if(z.avst>20||vedKm(tur.L,z.fra)[3]-der.min<=FOER+1||sagt.some(s=>s.id===tur.id&&s.type===z.type&&Math.abs(s.til-z.til)<25))continue;
  sagt.push({id:tur.id,type:z.type,til:z.til});return z}}
const tidligTekst=z=>(`Om ${n0(z.avst)} kilometer, cirka ${n0(Math.max(1,(z.tid-na())/6e4))} minutter: ${NAVN[z.type]}. `+tale(maal(z)));
const tale=t=>t.replace('m/s','meter i sekundet').replace(/−/g,'minus ');

// --- rød prikk: tre pling, zoom inn på stedet, og rød til dere er ute. Så grønn, tre lette pling og zoom ut.
const lagA=L.layerGroup().addTo(kart);let akt=[],aktTur=null,prikk=null,foerZoom=11,viserTil=0,visTm=null,gronnTm=null,taleTm=null,strek='';
const flyttTil=(p,z)=>{if(!kart._animatingZoom)kart.setView(p,z)};
const hvor=z=>z.ul?(z.sted?`, ved ${z.sted}`:''):(t=>!t?'':t.includes('–')?`, mellom ${t.replace('–',' og ')}`:`, ved ${t}`)(stedFor(z)),lengde=z=>{const k=z.til-Math.max(z.fra,der?der.km:z.fra);return k<1.5?'omtrent én kilometer':`omtrent ${n0(k)} kilometer`};
const varselTekst=(nye,A)=>nye.map(z=>{const d=der?Math.max(0,z.fra-der.km):0,naar=d<.15?'Nå':d<1?`Om ${n0(Math.max(1,d*10))*100} meter`:`Om ${kmt(d)} kilometer`;return`${naar}${hvor(z)}: ${z.ul?`Ulykkesutsatt strekning, ${lengde(z)} lang. ${z.n} ulykker med personskade siden ${z.siden}${z.glatt?`, ${z.glatt} av dem på glatt vei`:''}`:`${NAVN[z.type]}, i ${lengde(z)}. ${tale(maal(z))}`}.`}).join(' ')+' '+raad((nye.some(z=>!z.ul)?nye:A).map(z=>z.type));
const farlige=()=>N.filter(z=>z.fra!=null&&z.til!=null&&(z.ul||!z.note));
const GJENTA=18e4;let sistPling=0; // de tre plingene gjentas hvert tredje minutt så lenge prikken er rød
// en zoom som kommer mens kartet alt zoomer, går tapt i kartet: vent til det står stille
let roNr=0;const iRo=(f,nr=++roNr,n=0)=>{if(nr!==roNr)return;if((!n||kart._animatingZoom)&&n<12)setTimeout(()=>iRo(f,nr,n+1),120);else f()};
const tittel=z=>z.type==='ulykke'?'Ulykkesutsatt strekning':NAVN[z.type];
// Værvarsel over hele skjermen. Legger seg oppå kartet, som i mellomtiden viser stedet.
const BILDETID=7000;let bildeTm=null;
function lukkBilde(){clearTimeout(bildeTm);$('bilde').hidden=true}
function visBilde(b,t,r){$('bilde').className=b;$('bilde').style.backgroundImage=b?`url(bilder/${b}.jpg)`:'none';$('btit').textContent=t;$('braad').textContent=r;$('bilde').hidden=false;clearTimeout(bildeTm);bildeTm=setTimeout(lukkBilde,BILDETID)}
$('bilde').onclick=lukkBilde;addEventListener('keydown',e=>{if(e.key==='Escape')lukkBilde()});
const omTekst=z=>{const d=der?z.fra-der.km:0;return d<.15?`${tittel(z)} her`:`${tittel(z)} om ${kmt(d)} km`};
// Lav sol rett imot, høyst hver halvtime. Regnes ut fra klokka, retningen og skyene.
const SOLTIT='Lav sol rett imot',SOLRAAD='Sola kan blende. Senk farten, øk avstanden og bruk solskjermen.';let solSist=0;
function solSteg(){if(!(der&&der.pa)||der.km<1||akt.length||na()-solSist<18e5)return false;const P=tur.P.filter(p=>p.w).reduce((a,p)=>!a||Math.abs(p.km-der.km)<Math.abs(a.km-der.km)?p:a,null);if(!P)return false;const T=tur.L.at(-1)[2];if(der.km+3>T||!motSol(na(),[der.lat,der.lon],[1,3].map(k=>vedKm(tur.L,der.km+k)),P.w.s))return false;solSist=na();return true}
function solVarsel(){if(!solSteg())return;if(sim)sim.stopp=sim.stopp||'sol';visBilde('sol',SOLTIT,SOLRAAD);if(stemme)snakk(`${SOLTIT}. ${SOLRAAD}`)}
function slukk(){lukkBilde();akt=[];strek='';prikk=null;lagA.clearLayers();clearTimeout(visTm);clearTimeout(gronnTm);clearTimeout(taleTm);viserTil=0;$('alarm').hidden=true}
function alarmer(){if(!tur)return;if(aktTur!==tur.id){slukk();aktTur=tur.id}
  // av ruten: ingen vet om dere er ute, så prikken slukkes uten å bli grønn
  if(!(der&&der.pa)){if(akt.length)slukk();return}
  if(der.km<2&&tur.avgang>na())return;
  const r=steg(akt,farlige(),tur.L,der),var_=akt.length;let ekstra=0;akt=r.aktive;if(r.nye.length||r.ute)forrige=0;if(r.nye.length)PS.rod=na();
  if(r.nye.length){const mest=r.nye.find(z=>z.ul)||r.nye[0];clearTimeout(gronnTm);if(!var_)foerZoom=Math.min(12,Math.max(9,kart.getZoom()));pling(false);sistPling=na();
    const vz=r.nye.find(z=>!z.ul);if(vz){ekstra=BILDETID;visBilde(bildeFor(vz)||'',omTekst(vz),raad(r.nye.map(z=>z.type)))}if(sim)sim.stopp=vz?'bilde':'rod';const nye=r.nye;clearTimeout(taleTm);if(stemme)taleTm=setTimeout(()=>{if(akt.length)snakk(varselTekst(nye,akt))},2100);
    // først stedet, så følger kartet dere mens strekningen er merket
    folg=true;viserTil=na()+7000+ekstra;kart.closePopup();const a=vedKm(tur.L,Math.max(mest.fra,der.km)),b=vedKm(tur.L,Math.min(mest.til,Math.max(mest.fra,der.km)+3));iRo(()=>kart.fitBounds([[a[0],a[1]],[b[0],b[1]]],{maxZoom:14,padding:[50,60]}));
    clearTimeout(visTm);visTm=setTimeout(()=>{viserTil=0;if(folg&&der&&akt.length)iRo(()=>der&&kart.setView([der.lat,der.lon],sim?11:13))},7000+ekstra);$('kart').scrollIntoView({block:'nearest'})}
  if(r.ute){lukkBilde();if(sim)sim.stopp='gronn';lagA.clearLayers();strek='';prikk=null;clearTimeout(visTm);viserTil=0;pling(true);const p=[der.lat,der.lon];prikk=L.marker(p,{icon:L.divIcon({className:'',html:'<div class="prikk gronn"></div>',iconSize:[56,56]}),interactive:false,zIndexOffset:900}).addTo(lagA);
    $('alarm').hidden=false;$('alarm').className='gronn';$('atekst').textContent='Dere er ute av det utsatte området';if(folg){viserTil=na()+1500;iRo(()=>kart.setView(p,foerZoom))}gronnTm=setTimeout(()=>{if(!akt.length)slukk()},9000);$('araad').textContent='';knapper();return}
  if(akt.length&&!sim&&!r.nye.length&&na()-sistPling>=GJENTA){sistPling=na();pling(false)}
  if(!akt.length){if(prikk)prikk.setLatLng([der.lat,der.lon]);return}
  const s=akt.map(z=>z.fra+'-'+z.til).join();if(s!==strek){strek=s;lagA.clearLayers();prikk=null;for(const z of akt)L.polyline([vedKm(tur.L,z.fra),...tur.L.filter(q=>q[2]>z.fra&&q[2]<z.til),vedKm(tur.L,z.til)].map(q=>[q[0],q[1]]),{color:'#e0211b',weight:20,opacity:.45,interactive:false}).addTo(lagA)}
  // prikken står der strekningen begynner, og følger dere når dere er inne i den
  const inne=akt.filter(z=>z.fra<=der.km),foran=akt.filter(z=>z.fra>der.km).sort((a,b)=>a.fra-b.fra),v=foran[0]||inne.find(z=>z.type==='ulykke')||inne[0],m=foran[0]?vedKm(tur.L,v.fra):[der.lat,der.lon];
  if(prikk)prikk.setLatLng([m[0],m[1]]);else prikk=L.marker([m[0],m[1]],{icon:L.divIcon({className:'',html:'<div class="prikk"></div>',iconSize:[56,56]}),interactive:false,zIndexOffset:900}).addTo(lagA);
  $('alarm').hidden=false;$('alarm').className='';const nyTekst=foran[0]?`${tittel(v)} om ${kmt(v.fra-der.km)} km`:`${tittel(v)}, ${kmt(Math.max(0,v.til-der.km))} km igjen`;if($('atekst').textContent!==nyTekst)$('atekst').textContent=nyTekst;const rd=raad(akt.map(z=>z.type));if($('araad').textContent!==rd)$('araad').textContent=rd;knapper()}

// --- pauser: toalett og drikke omtrent hvert 45. minutt
let STEDER=null,folk=les('folk')||[],PS={};
const hentSteder=async()=>{if(!STEDER)STEDER=await hent('steder.json?v=13');return STEDER};
async function pauserFor(T){if(T.F)return;try{const S=await hentSteder();if(tur!==T)return;T.F=langsRuten(T.L,S);husk();tegn()}catch{if(tur===T)T.Ffeil=true}}
const stoppMin=T=>(T.stopp||[]).map(q=>({...q,minutt:vedKm(T.L,q.km)[3]})),navnListe=()=>folk.length<2?folk[0]||'':folk.slice(0,-1).join(', ')+' eller '+folk.at(-1);
const pauseNavn=p=>p.navn||(p.slag==='wc'?'toalett langs veien':'pausested');
const nyPS=()=>({id:tur.id,sist:der.km<5?0:der.min,hvil:der.km<5?0:der.min,rod:0,hvilSagt:-99});
/** Ett steg: gir beskjeden som skal sies nå, eller null. Samme regel i kjøring og simulering. */
function pauseSteg(){if(!tur.F||!(der&&der.pa))return null;if(PS.id!==tur.id||der.min<PS.sist-60)PS=nyPS();const S=stoppMin(tur),naa=der.min;if(sim)for(const s of S)if(s.minutt<=naa&&s.minutt>PS.hvil)PS.hvil=s.minutt;const tid=m=>na()+6e4*(m-der.min);
  let p=nestePause(tur.F,S,PS.sist,tid);for(let i=0;p&&p.min<=der.min+.8&&i<9;i++){PS.sist=p.etter??p.min;p=nestePause(tur.F,S,PS.sist,tid)}
  PS.neste=p;const lenge=der.min-PS.hvil>=HVIL-VARSEL;
  if(p&&p.min-der.min<=VARSEL&&(na()-PS.rod>2e4||p.min-der.min<2)){PS.sist=p.etter??p.min;const o=p.slag==='stopp'?null:aapent(p,tid(p.min)),m=Math.max(1,Math.round(p.min-der.min)),hvem=navnListe();
    const tekst=`${p.slag==='wc'?'Da nærmer vi oss et toalett.':'Da nærmer vi oss muligheter for å tisse eller få påfyll av drikke.'} Om cirka ${m===1?'ett minutt':m+' minutter'}${p.navn?', '+(p.slag==='stopp'?'ved ':'')+p.navn:''}. ${p.planlagt?'Her har dere planlagt en pause. ':''}${o==null?'Jeg vet ikke om det er åpent. ':''}${lenge&&!p.planlagt?'Dere har kjørt i nesten to timer, så ta gjerne en lengre pause. ':''}Er det noen her som trenger å tisse${hvem?', '+hvem:''}?`;
    if(lenge)PS.hvilSagt=der.min;if(sim&&lenge)PS.hvil=p.min;return{p,tekst,tit:`Pause: ${pauseNavn(p)}`}}
  if(der.min-PS.hvil>=HVIL+12&&der.min-PS.hvilSagt>=45&&!(p&&p.min-der.min<25)){PS.hvilSagt=der.min;return{p:null,tekst:'Dere har kjørt i over to timer uten lengre pause. Stopp på neste trygge sted, og bytt sjåfør om dere kan.',tit:'Tid for hvil'}}
  return null}
function pauser(){if(!tur)return;const b=pauseSteg();if(b){if(sim)sim.stopp=sim.stopp||'pause';if(stemme)snakk(b.tekst,'pause');visPause=b.p&&{...b.p,id:tur.id}}
  if(visPause&&(visPause.id!==tur.id||!(der&&der.pa)||der.min>visPause.min+.5))visPause=null;$('pausefelt').hidden=!visPause;if(visPause)$('pausefelt').textContent=`Pause om ${n0(Math.max(1,visPause.min-der.min))} min: ${pauseNavn(visPause)}`}
let visPause=null,anker=null;
// Står dere stille i fem minutter, regnes det som pause, og tiden telles på nytt
function sto(){if(sim||!der||!tur)return;const p=[der.lat,der.lon];if(!anker||hav(anker.p,p)>.15){anker={p,t:Date.now()};return}if(Date.now()-anker.t>3e5&&der.pa&&PS.id===tur.id&&der.km>1){PS.sist=Math.max(PS.sist,der.min);PS.hvil=der.min}}

// --- vakt: sier høyt fra når varslene ikke virker
let tjenerTid=0,fixTid=0,mistet=false,spor=false,gammelSagt=false,skjultFra=0;
const vaktTekst=t=>{$('vakt').hidden=!t;$('vakt').textContent=t||''};
function mist(){spor=false;if(bil&&Date.now()-tjenerTid<2e4)return;if(vakt==null||sim||mistet||Date.now()-fixTid<12e4)return;mistet=true;vaktTekst('Mistet posisjonen. Varslene virker ikke før den er tilbake. Det er normalt i en lang tunnel.');if(stemme)snakk('Jeg har mistet posisjonen. Varslene virker ikke før den er tilbake. I en lang tunnel er det normalt.','vakt')}
function funnet(){fixTid=Date.now();spor=false;if(mistet){mistet=false;vaktTekst('');if(stemme)snakk('Posisjonen er tilbake. Varslene virker igjen.','vakt')}}
function sjekkVakt(){if(vakt==null||sim)return;if(Date.now()-fixTid>9e4&&!spor){spor=true;navigator.geolocation.getCurrentPosition(g=>egen_(g),mist,{enableHighAccuracy:true,maximumAge:0,timeout:25000})}
  const g=tur&&(!tur.hentet||Date.now()-tur.hentet>108e5);if(g&&!gammelSagt){gammelSagt=true;if(!mistet)vaktTekst('Værmeldingen er over tre timer gammel. Får ikke hentet ny.');if(stemme)snakk('Værmeldingen er over tre timer gammel. Jeg får ikke hentet en ny, så stol på det dere ser ute.','vakt')}else if(!g&&gammelSagt){gammelSagt=false;if(!mistet)vaktTekst('')}}
setInterval(sjekkVakt,10000);

// --- posisjon
let forrige=0;
function flytt(g,fraSim){if(sim&&!fraSim)return;if(!fraSim)funnet();const c=g.coords,p=[c.latitude,c.longitude];der={...(der||{}),lat:p[0],lon:p[1],noy:c.accuracy,tid:na(),pa:false};if(tur){const q=naermest(tur.L,p,der.km??null),slakk=.4+Math.min(c.accuracy,1000)/1000;der.avst=q.avst;if(q.avst<=slakk){utenfor=0;der.pa=true;der.km=q.km;der.min=q.min}else if(c.accuracy<300&&++utenfor<3&&der.km!=null)der.pa=true}
  lagP.clearLayers();L.circle(p,{radius:c.accuracy,color:'#1458b8',weight:1,fillOpacity:.1,interactive:false}).addTo(lagP);L.marker(p,{icon:L.divIcon({className:'',html:'<div class="meg"></div>',iconSize:[26,26]}),title:'Her er dere',zIndexOffset:1000}).addTo(lagP);if(folg&&na()>viserTil)flyttTil(p,sim?11:Math.max(kart.getZoom(),akt.length?13:9));
  const ute=tur&&utenfor>=3;$('varsel').hidden=!ute;if(ute)$('vtekst').textContent=`Dere er ${kmt(der.avst)} km fra ruten. Tider og avstander under gjelder den gamle ruten.`;
  $('melding').textContent=c.accuracy>500?`Posisjonen er usikker (${kmt(c.accuracy/1000)} km).`:'';if(na()-forrige>5000||!forrige){forrige=na();tegn()}else alarmer();if(tur)solVarsel();pauser();sto();knapper()}
const posFeil=e=>{if(bil&&vakt!=null){$('melding').textContent=e.code===1?'Nettleseren gir ikke posisjon. Kartet følger det Grok vet. Tillat posisjon i adressefeltet for bedre varsler.':'Finner ikke posisjonen. Kartet følger det Grok vet.';return}$('melding').textContent=e.code===1?'Siden får ikke bruke posisjonen. Slå på posisjon for nettleseren i innstillingene på mobilen.':'Finner ikke posisjonen akkurat nå. Prøver videre.';if(e.code===1)stopp()};
// Nettleseren i Tesla kan fryse når posisjonen følges fast. Der spørres det hvert fjerde sekund i stedet.
let egenTid=0,spoerTm=null;const egen_=g=>{egenTid=Date.now();flytt(g)};
function foelg(){if(!bil)return navigator.geolocation.watchPosition(egen_,posFeil,{enableHighAccuracy:true,maximumAge:5000,timeout:30000});let opptatt=0;const spoer=()=>{if(Date.now()-opptatt<15000)return;opptatt=Date.now();navigator.geolocation.getCurrentPosition(g=>{opptatt=0;egen_(g)},e=>{opptatt=0;posFeil(e)},{enableHighAccuracy:true,maximumAge:2000,timeout:12000})};spoerTm=setInterval(spoer,4000);spoer();return 'bil'}
function slipp(){clearInterval(spoerTm);if(vakt!=='bil')navigator.geolocation.clearWatch(vakt)}
const stopp=()=>{if(vakt!=null)slipp();vakt=null;der=null;utenfor=0;anker=null;mistet=false;vaktTekst('');visPause=null;$('pausefelt').hidden=true;lagP.clearLayers();slukk();$('varsel').hidden=true;laas&&laas.release().catch(()=>{});laas=null;tegn();knapper()};
const vaaken=async()=>{try{if(vakt!=null)laas=await navigator.wakeLock.request('screen')}catch{if(vakt!=null&&!bil)$('melding').textContent='Mobilen kan låse seg selv, og da stopper varslene. Slå av autolås i innstillingene før dere kjører.'}};
$('pos').onclick=()=>{if(vakt!=null){if(der&&!folg){folg=true;kart.setView([der.lat,der.lon],Math.max(kart.getZoom(),11));knapper()}else stopp();return}if(!navigator.geolocation){$('melding').textContent='Denne nettleseren gir ikke posisjon.';return}folg=true;fixTid=Date.now();PS={};$('melding').textContent='Finner posisjonen …';kart.setZoom(Math.max(kart.getZoom(),11),{animate:false});if(!stemme&&!stille){stemme=true;aapneLyd();snakk('Varsler er på.')}vakt=foelg();vaaken();knapper();veisjekk('start')};
$('stemme').onclick=()=>{stemme=!stemme;stille=!stemme;if(stemme){aapneLyd();if(!('speechSynthesis'in window))$('melding').textContent='Nettleseren kan ikke lese opp, men siden plinger.';pling(false);snakk('Varsler er på.')}else ti();if(stemme&&vakt==null)$('melding').textContent='Trykk «Start turen» også, ellers vet siden ikke når den skal si fra.';knapper();if(stemme)si()};

// --- simulering: kjører hele ruten med de samme reglene og viser hva dere ville fått beskjed om
let simHull=0;const STEG=.5,tidVed=(km,min,t0)=>t0+6e4*(min+(tur.stopp||[]).filter(s=>s.km<km-.05).reduce((a,s)=>a+s.min,0));
const stedVed=(km,t0)=>{const p=vedKm(tur.L,km);return{der:{pa:true,km:p[2],min:p[3],lat:p[0],lon:p[1]},t:tidVed(km,p[3],t0)}};
/** Alle varsler på turen, regnet ut uten lyd og kart. */
function varsler(t0){const g={der,sagt,N,PS,akt,solSist},ut=[],T=tur.L.at(-1)[2];sagt=[];PS={};solSist=0;let A=[];sim={t:t0};try{for(let km=0;km<=T;km=Math.min(T,km+STEG)){const q=stedVed(km,t0);der=q.der;sim.t=q.t;N=regn();if(!km)simHull=tur.P.filter(p=>!p.w).length;
    if(km>=1){const z=tidlig();if(z)ut.push({slag:'tidlig',km,t:q.t,z,tit:`Tidlig beskjed: ${NAVN[z.type].toLowerCase()} om ${n0(z.avst)} km`,tekst:tidligTekst(z)})}
    const r=steg(A,farlige(),tur.L,der);A=r.aktive;if(r.nye.length){PS.rod=q.t;const z=r.nye.find(q=>q.ul)||r.nye[0];ut.push({slag:'rod',km,t:q.t,z,tit:r.nye.map(tittel).join(' og ')+hvor(z).replace(/^, /,', '),tekst:varselTekst(r.nye,A)})}
    if(r.ute)ut.push({slag:'gronn',km,t:q.t});akt=A;if(solSteg())ut.push({slag:'sol',km,t:q.t,z:{fra:km,til:Math.min(T,km+3)},tit:SOLTIT,tekst:SOLRAAD});const b=pauseSteg();if(b)ut.push({slag:'pause',km,t:q.t,p:b.p,tit:b.tit,tekst:b.tekst});if(km>=T)break}}finally{akt=g.akt;solSist=g.solSist;der=g.der;sagt=g.sagt;N=g.N;PS=g.PS;sim=null}return ut}
let simV=[];
function visSimliste(t0){const R=simV.filter(v=>v.slag!=='gronn'),hull=simHull;$('simliste').hidden=false;$('simtit').textContent=`${R.length} ${R.length===1?'varsel':'varsler'} på denne turen`;
  $('simom').textContent=`Med avreise ${dag(t0)} kl. ${kl(t0)} og været slik det er meldt nå. Trykk på et varsel for å se stedet. Lyden gjentas hvert tredje minutt i rødt område.`+(hull?` Været mangler for ${hull} av ${tur.P.length} steder, så det kan bli flere varsler.`:'')+(tur.ul&&!tur.ul.feil?'':' Ulykkesdata mangler for hele eller deler av ruten.');
  $('simol').innerHTML=simV.map((v,i)=>v.slag==='gronn'?'':`<li><button data-v="${i}"><i class="${v.slag}"></i><span><b>${esc(v.tit)}</b><small>${esc(v.tekst)}</small></span><span class="km">${kmt(v.km)} km<small>kl. ${kl(v.t)}</small></span></button></li>`).join('')||'<li><p>Ingen varsler med været slik det er meldt nå.</p></li>'}
let simNr=0,simGml=null;
function avslutt(){if(!simGml)return;simNr++;sim=null;der=simGml.der;sagt=simGml.sagt;PS=simGml.PS;solSist=simGml.solSist;visPause=null;$('pausefelt').hidden=true;stemme=simGml.stemme;folg=simGml.folg;simGml=null;ti();slukk();lagP.clearLayers();$('simfelt').hidden=true;$('melding').textContent='';if(tur)tegn();knapper()}
async function simuler(){if(simGml){avslutt();return}if(!tur)return;if(vakt!=null&&der&&der.pa&&der.km>=2){$('melding').textContent='Simulering er slått av mens dere kjører, så de ekte varslene ikke forstyrres.';return}
  if(!tur.hentet||!tur.ul||tur.ulTravel||tur.travel||!(tur.F||tur.Ffeil)){$('melding').textContent='Vent litt, vær og ulykkesdata hentes fortsatt.';return}
  const T=tur,t0=Math.max(tur.avgang||0,Date.now()),maks=T.L.at(-1)[2];aapneLyd();simV=varsler(t0);visSimliste(t0);veisjekk(false);
  const nr=++simNr;simGml={der,sagt,stemme,folg,PS,solSist};slukk();solSist=0;sagt=[];PS={};visPause=null;stemme=true;folg=true;sim={t:t0};$('simfelt').hidden=false;kart.closePopup();kart.setView([T.L[0][0],T.L[0][1]],11,{animate:false});knapper();$('kart').scrollIntoView({block:'center'});snakk('Simulering starter.');
  const ferdig=()=>nr!==simNr,tale_=()=>window.speechSynthesis&&(speechSynthesis.speaking||speechSynthesis.pending);
  for(let km=0;;km=Math.min(maks,km+STEG)){if(ferdig())return;const q=stedVed(km,t0);sim.t=q.t;sim.stopp=null;sim.hopp=false;forrige=0;der={...q.der};flytt({coords:{latitude:q.der.lat,longitude:q.der.lon,accuracy:5}},true);
    $('simtekst').textContent=`Simulering: ${n0(km)} av ${n0(maks)} km, kl. ${kl(q.t)}`;
    if(sim.stopp){const s=Date.now(),min={rod:7500,bilde:14500,sol:7200,gronn:2600,tidlig:1500,pause:2500}[sim.stopp];while(!ferdig()&&!sim.hopp&&(Date.now()-s<min||(tale_()&&Date.now()-s<30000)))await pause(120);if(ferdig())return;if(sim.hopp){clearTimeout(taleTm);ti();lukkBilde()}if(akt.length&&folg){viserTil=0;clearTimeout(visTm)}}
    if(km>=maks)break;await pause(35)}
  if(!ferdig()){avslutt();$('melding').textContent='Simuleringen er ferdig. Alle varslene står i lista under.';hele()}}
$('simuler').onclick=simuler;$('simstopp').onclick=avslutt;$('simneste').onclick=()=>{if(sim)sim.hopp=true};$('simskjul').onclick=()=>{$('simliste').hidden=true};
$('simol').onclick=e=>{const b=e.target.closest('button');if(!b)return;avslutt();const v=simV[+b.dataset.v];if(!v.z){const m=v.p?[v.p.lat??vedKm(tur.L,v.p.km)[0],v.p.lon??vedKm(tur.L,v.p.km)[1]]:vedKm(tur.L,v.km);folg=false;kart.setView([m[0],m[1]],14);L.popup({maxWidth:270}).setLatLng([m[0],m[1]]).setContent(`<b>${esc(v.tit)}</b><br>Du får beskjed ${kmt(v.km)} km ut på turen, kl. ${kl(v.t)}.`).openOn(kart);$('kart').scrollIntoView({block:'center'});knapper();return}const z=v.z,a=vedKm(tur.L,z.fra),c=vedKm(tur.L,z.til),m=vedKm(tur.L,(z.fra+z.til)/2);folg=false;kart.fitBounds(tur.L.filter(q=>q[2]>=z.fra&&q[2]<=z.til).map(q=>[q[0],q[1]]).concat([[a[0],a[1]],[c[0],c[1]]]),{maxZoom:14,padding:[40,40]});L.popup({maxWidth:270}).setLatLng([m[0],m[1]]).setContent(`<b>${esc(v.tit)}</b><br>Du får beskjed ${kmt(v.km)} km ut på turen, kl. ${kl(v.t)}.`).openOn(kart);$('kart').scrollIntoView({block:'center'});knapper()};

// --- bytte og lage ruter
async function sett(T){avslutt();$('simliste').hidden=true;tur=T;visVei();utenfor=0;$('varsel').hidden=true;if(der){der.km=null;const q=naermest(T.L,[der.lat,der.lon]);der.pa=q.avst<1;if(der.pa){der.km=q.km;der.min=q.min}der.avst=q.avst}
  kart.closePopup();if(!der||!folg)hele();tegn();ulykkerFor(T);pauserFor(T);if(!T.hentet||T.mangler||na()-T.hentet>36e5)await frisk(T)}
async function frisk(T=tur){if(!T||T.travel)return;T.travel=true;$('melding').textContent='Henter været …';try{await vaerFor(T)}finally{delete T.travel}if(tur===T){$('melding').textContent='';husk();tegn();forvarm(T)}}
async function velg(i){const k=++kjor;valgt=i;lagre('valgt',i);lagre('egen',null);avslutt();tur=null;visVei();knapper();let T=les('rute'+i);if(!T){$('melding').textContent='Lager ruten …';try{T=await lagTur(turer[i])}catch{if(k===kjor)$('melding').textContent='Fikk ikke laget ruten. Sjekk dekningen og last siden på nytt.';return}}if(k!==kjor)return;$('melding').textContent='';tur=T;husk();await sett(T)}
const sok={fra:null,til:null,via:null};
for(const id of['fra','til','via']){let tm,nr=0;$(id).oninput=()=>{sok[id]=null;clearTimeout(tm);const s=$(id).value.trim();$('f-'+id).innerHTML='';if(s.length<2)return;tm=setTimeout(()=>finn(id,s,++nr,()=>nr),300)};
  $('f-'+id).onclick=e=>{const b=e.target.closest('button');if(!b)return;sok[id]=JSON.parse(b.dataset.s);$(id).value=sok[id].navn;$('f-'+id).innerHTML=''}}
const VEKT={By:0,Tettsted:1,Tettbebyggelse:1,'Bygdelag (bygd)':2,Grend:3,Kommune:4,Boligfelt:5};
async function steder(s){const j=await hent(`https://ws.geonorge.no/stedsnavn/v1/navn?sok=${encodeURIComponent(s)}*&fuzzy=true&utkoordsys=4258&treffPerSide=100`);return j.navn.filter(q=>q.representasjonspunkt).map(q=>({navn:q.skrivemåte,sted:(q.kommuner||[]).map(k=>k.kommunenavn).join(', '),type:q.navneobjekttype,lat:q.representasjonspunkt.nord,lon:q.representasjonspunkt['øst']})).map((q,i)=>({...q,v:(q.navn.toLowerCase()===s.toLowerCase()?0:10)+(VEKT[q.type]??8)+i/1000})).sort((a,b)=>a.v-b.v).filter((q,i,A)=>A.findIndex(r=>r.navn===q.navn&&r.sted===q.sted)===i).slice(0,5)}
async function finn(id,s,nr,siste){try{const R=await steder(s);if(nr!==siste())return;$('f-'+id).innerHTML=R.map(q=>`<button type="button" data-s="${esc(JSON.stringify({navn:q.navn,lat:q.lat,lon:q.lon}))}">${esc(q.navn)} <small>${esc(q.type)}, ${esc(q.sted)}</small></button>`).join('')||'<p class="dim">Fant ikke stedet.</p>'}catch{if(nr===siste())$('f-'+id).innerHTML='<p class="dim">Fikk ikke søkt. Sjekk dekningen.</p>'}}
const lokal=t=>{const d=new Date(t-new Date(t).getTimezoneOffset()*6e4);return d.toISOString().slice(0,16)};
function apne(){const her=!!der;$('dt').textContent=her?'Ny rute herfra':'Ny rute';$('fraTekst').textContent=her?'Fra der dere er nå, med avreise nå.':'Slå på posisjonen for å starte der dere er.';$('fraBoks').hidden=$('nårBoks').hidden=her;$('naar').value=lokal(na());$('dfeil').textContent='';sok.fra=sok.via=null;$('fra').value=$('via').value='';sok.til=tur?tur.til:null;$('til').value=sok.til?sok.til.navn||'':'';for(const i of['fra','til','via'])$('f-'+i).innerHTML='';$('dlg').showModal()}
$('ny').onclick=$('vny').onclick=apne;$('avbryt').onclick=()=>$('dlg').close();
$('skjema').onsubmit=async e=>{e.preventDefault();const feil=t=>{$('dfeil').textContent=t};if($('via').value.trim()===''){sok.via=null}const her=!!der;if(!her&&!sok.fra)return feil('Velg startsted fra lista.');if(!sok.til)return feil('Velg reisemål fra lista.');if($('via').value.trim()&&!sok.via)return feil('Velg stedet dere skal innom fra lista.');
  const avg=her?na():new Date($('naar').value).getTime();if(!avg)return feil('Velg avreise.');$('lag').disabled=true;feil('Lager ruten …');const k=++kjor;
  try{const fra=her?{lat:der.lat,lon:der.lon,navn:'her'}:sok.fra,pl=turer[valgt]||{};const T=await lagTur({navn:`Ny rute til ${sok.til.navn}`,avgang:avg,pts:[fra,sok.via,sok.til].filter(Boolean),notat:(pl.notat||[])});T.egen=true;if(k!==kjor)return;tur=T;husk();$('dlg').close();sett(T)}
  catch(x){feil(/ingen/.test(x.message)?'Fant ingen vei dit. Prøv et annet sted i nærheten.':'Fikk ikke laget ruten. Den gamle er beholdt. Sjekk dekningen og prøv igjen.')}finally{$('lag').disabled=false}};
$('plan').onclick=()=>velg(valgt);$('hele').onclick=hele;$('liste').onclick=e=>{const b=e.target.closest('button');if(b)vis(+b.dataset.i)};$('turvalg').onclick=e=>{const b=e.target.closest('button');if(b)velg(+b.dataset.t)};
setInterval(()=>{if(!tur||sim)return;if(vakt!=null&&na()-Math.max((tur.vei||{}).tid||0,(tur.vei||{}).feil||0)>(tur.vei&&tur.vei.feil?12e4:6e5))veisjekk();tegn();if((!tur.ul||tur.ul.feil)&&na()-(tur.ulProv||0)>12e4)ulykkerFor(tur);if((na()-(tur.hentet||0)>36e5||tur.mangler)&&na()-(tur.prov||0)>12e4)frisk()},30000);
document.addEventListener('visibilitychange',()=>{if(document.hidden){skjultFra=Date.now();return}if(vakt!=null&&!sim&&skjultFra&&Date.now()-skjultFra>6e4){const m=n0((Date.now()-skjultFra)/6e4);$('melding').textContent=`Siden var skjult i ${m} min. Da virket ikke varslene.`;if(stemme)snakk(`Siden var skjult i ${m} minutter. Da virket ikke varslene.`,'vakt')}skjultFra=0;vaaken();lyd&&lyd.resume();if(tur&&!sim){tegn();if(na()-(tur.hentet||0)>36e5)frisk()}});
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
const egen=les('egen');if(egen){tur=egen;sett(egen)}else if(turer.length)velg(Math.min(valgt,turer.length-1));else knapper();

// --- hvem er med: lagres bare på mobilen
$('folk').value=folk.join(', ');$('folk').onchange=()=>{folk=$('folk').value.split(/[,;]| og /).map(q=>q.trim()).filter(Boolean).slice(0,6);lagre('folk',folk.length?folk:null);$('folk').value=folk.join(', ')};

// --- nød: hvor dere er, og numrene
let nodPos=null;async function nod(){$('noddlg').showModal();const vis=p=>{nodPos=p;$('nodpos').textContent=`${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`;$('nodinfo').textContent=`Nøyaktig på ca. ${n0(p.noy||0)} meter, målt kl. ${kl(p.tid)}.`;$('nodkopi').hidden=false;stedNod(p)};
  $('nodpos').textContent='Finner posisjonen …';$('nodsted').textContent=$('nodinfo').textContent='';$('nodkopi').hidden=true;const siste=!sim&&der&&der.lat?{lat:der.lat,lon:der.lon,noy:der.noy,tid:der.tid}:null;if(siste)vis(siste);
  if(navigator.geolocation)navigator.geolocation.getCurrentPosition(g=>vis({lat:g.coords.latitude,lon:g.coords.longitude,noy:g.coords.accuracy,tid:Date.now()}),()=>{if(!siste)$('nodpos').textContent='Fikk ikke posisjonen. Ring likevel, og si hvilken vei dere kjører og hva dere sist passerte.'},{enableHighAccuracy:true,maximumAge:0,timeout:20000});else if(!siste)$('nodpos').textContent='Mobilen gir ikke posisjon her.'}
async function stedNod(p){const D=[];try{const v=await hent(`https://nvdbapiles.atlas.vegvesen.no/posisjon?lat=${p.lat.toFixed(5)}&lon=${p.lon.toFixed(5)}&srid=4326&maks_avstand=60&maks_antall=1`,8000);const k=v[0]&&v[0].vegsystemreferanse&&v[0].vegsystemreferanse.kortform;if(k)D.push('Vei: '+k.split(' ')[0].replace(/^([EFRKPS])V?(\d+)/,(m,a,b)=>a==='E'?'E'+b:({F:'Fv. ',R:'Rv. ',K:'Kv. ',P:'Pv. ',S:'Sv. '}[a]||a)+b))}catch{}
  try{const q={lat:p.lat,lon:p.lon};await stedsnavn({kjente:[]},q);if(q.sted)D.push('Nær '+q.sted)}catch{}try{const k=await hent(`https://ws.geonorge.no/kommuneinfo/v1/punkt?nord=${p.lat}&ost=${p.lon}&koordsys=4258`,8000);if(k.kommunenavn)D.push(k.kommunenavn+' kommune')}catch{}if(nodPos===p)$('nodsted').textContent=D.join('. ')}
$('nod').onclick=nod;$('nodlukk').onclick=()=>$('noddlg').close();$('nodkopi').onclick=async()=>{try{await navigator.clipboard.writeText(`${$('nodpos').textContent} ${$('nodsted').textContent}`);$('nodkopi').textContent='Kopiert'}catch{$('nodkopi').textContent='Marker og kopier selv'}setTimeout(()=>{$('nodkopi').textContent='Kopier posisjonen'},2500)};

// --- inngang for en stemmeassistent, for eksempel Grok. Se OVERLEVERING.md. Ingenting sendes ut herfra av seg selv.
const kort=q=>({hva:q.note?q.fet:NAVN[q.type],sted:q.note?q.tekst:stedFor(q),omKm:+q.avst.toFixed(1),kl:kl(q.tid),lengdeKm:q.til?+(q.til-Math.max(q.fra??q.km,q.km)).toFixed(1):null});
window.kjorevaer={versjon:13,
  status:()=>({kjorer:!!(der&&der.pa),simulering:!!sim,tur:tur?tur.navn:null,kmIgjen:tur&&der&&der.pa?+(tur.L.at(-1)[2]-der.km).toFixed(1):null,framme:tur&&tur.P.at(-1).tid?kl(tur.P.at(-1).tid):null,utsattNaa:akt.map(z=>({hva:tittel(z),igjenKm:der?+(z.til-der.km).toFixed(1):null})),raad:raad(akt.map(z=>z.type)),varslerVirker:vakt!=null&&!mistet,vaerHentet:tur&&tur.hentet?kl(tur.hentet):null}),
  foran:(antall=5)=>N.slice(0,antall).map(kort),
  veier:()=>tur&&tur.vei?{sjekket:tur.vei.tid?kl(tur.vei.tid):null,feil:!!tur.vei.feil,meldinger:tur.vei.M.map(m=>({hva:veiTit(m),sted:m.sted,tekst:m.tekst,km:+m.km.toFixed(1),sikker:!m.usikker}))}:null,
  sjekkVeier:async()=>{await veisjekk(false);return window.kjorevaer.veier()},
  nestePause:()=>PS.neste?{navn:pauseNavn(PS.neste),omMinutter:der?Math.round(PS.neste.min-der.min):null}:null,
  brukStemme:f=>{annenStemme=typeof f==='function'?f:null},
  verktoy:[['status','Hvor turen er nå, om dere er i et utsatt område, og kjøreråd',{}],['foran','De neste utsatte stedene, veimeldingene og pausene på ruten',{antall:{type:'integer',description:'Hvor mange, standard 5'}}],['veier','Siste sjekk av stengte veier',{}],['sjekkVeier','Sjekk stengte veier på nytt nå',{}],['nestePause','Neste sted med toalett eller drikke',{}]].map(([name,description,properties])=>({type:'function',name,description,parameters:{type:'object',properties}})),
  kall:async(navn,arg={})=>['status','foran','veier','sjekkVeier','nestePause'].includes(navn)?window.kjorevaer[navn](...(navn==='foran'?[arg.antall]:[])):{feil:'Ukjent verktøy'}};

// --- Grok
let grokTm;const grokOppsett=()=>les('grok');
grok=lagGrok({oppsett:grokOppsett,lydkort:()=>{aapneLyd();return lyd},verktoy:()=>window.kjorevaer.verktoy,kall:(n,a)=>window.kjorevaer.kall(n,a),vis:({paa,tekst})=>{$('spor').setAttribute('aria-pressed',paa);$('spor').textContent=paa?'Avslutt Grok':'Spør Grok';$('grokfelt').hidden=!tekst;$('groktekst').textContent=tekst||'';clearTimeout(grokTm);if(!paa&&tekst)grokTm=setTimeout(()=>{$('grokfelt').hidden=true},9000)}});
const grokLeser=paa=>{lagre('grokles',paa||null);$('grokles').checked=!!paa;window.kjorevaer.brukStemme(paa?t=>grok.les(t):null)};
if(grokOppsett()){$('spor').hidden=$('grokvalg').hidden=false;grokLeser(!!les('grokles'))}
$('spor').onclick=()=>grok.start();$('grokles').onchange=()=>grokLeser($('grokles').checked);
$('grokprov').onclick=async()=>{$('grokprovut').textContent='Henter stemmen …';const ok=await grok.les('Om to kilometer, mellom Reinedalen og Steinsholt: Kan være glatt. Senk farten og hold stor avstand. Er det noen her som trenger å tisse?');$('grokprovut').textContent=ok?'Dette var Grok. Var den lett å forstå?':(AARSAK[grok.feil()]||AARSAK.nett)};
addEventListener('kjorevaer:beskjed',e=>grok.demp(2500+e.detail.tekst.length*75));

// --- Grok i bilen: siden melder inn turen til den private serveren, bare mens «Start turen» er på
let meldt=0,meldtFeil=false;const deler=()=>!!(grokOppsett()&&grokOppsett().b&&les('bildel')!=='nei');
const meld=async b=>{const g=grokOppsett();const r=await fetch(g.u+'/stilling',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json','X-Kode':g.k},body:JSON.stringify(b),signal:AbortSignal.timeout(9000)});if(!r.ok)throw new Error('svar')};
async function delTur(){if(!deler()||sim)return;if(vakt==null){if(meldt){meldt=0;$('delut').textContent='';meld({slutt:true}).catch(()=>{})}return}
  if(!der||mistet||Date.now()-egenTid>3e4||Date.now()-meldt<(meldtFeil?2e4:bil?1e4:6e4))return;const K=window.kjorevaer;meldt=Date.now();try{await meld({status:K.status(),foran:K.foran(8),veier:K.veier(),nestePause:K.nestePause()});meldtFeil=false;$('delut').textContent=`Meldt inn kl. ${kl(Date.now())}.`}catch{meldtFeil=true;$('delut').textContent='Fikk ikke meldt inn turen. Prøver igjen.'}}
if(grokOppsett()&&grokOppsett().b){$('delvalg').hidden=false;$('del').checked=deler()}
$('del').onchange=()=>{lagre('bildel',$('del').checked?null:'nei');if(!$('del').checked&&grokOppsett()){meldt=0;$('delut').textContent='';meld({slutt:true}).catch(()=>{$('delut').textContent='Fikk ikke slettet det siste som ble meldt. Det forsvinner av seg selv etter 12 timer.'})}};
setInterval(delTur,5000);

// --- skjermen i bilen: Grok bestemmer turen og hva som vises, og kartet gir Grok posisjonen når nettleseren har den
let bilTm=null,sistTur=les('biltur'),sistVis=null,autoStart=null,bilOpptatt=false;
const kobleknapp=()=>{const har=!!(grokOppsett()&&grokOppsett().b);$('koble').hidden=har;if(!har&&bil)kobleTil()};
async function kobleTil(){const id=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');$('koblefelt').hidden=false;$('koblekode').textContent='…';$('kobleinfo').textContent='Henter koden.';clearInterval(bilTm);
  try{const{kode}=await tjener('/koble',{id});$('koblekode').textContent=kode.slice(0,3)+' '+kode.slice(3);$('kobleinfo').textContent=`Si til Grok: «Spør Kjørevær: koble skjermen, kode ${[...kode].join(' ')}». Koden virker i ti minutter.`}catch{$('koblekode').textContent='';$('kobleinfo').textContent='Fikk ikke hentet koden. Trykk «Koble til Grok» for å prøve igjen.';return}
  bilTm=setInterval(async()=>{try{const p=await tjener('/koblet',{id});if(p.venter)return;clearInterval(bilTm);lagre('bil',true);turer=p.turer;nyeTurer();location.reload()}catch(e){if(e.kode===404){clearInterval(bilTm);$('koblekode').textContent='';$('kobleinfo').textContent='Koden er gått ut. Trykk «Koble til Grok» for en ny.'}}},3000)}
$('koble').onclick=kobleTil;
async function bilSteg(){const g=grokOppsett();if(!bil||!g||!g.b||sim||document.hidden||bilOpptatt)return;bilOpptatt=true;
  try{const r=await fetch(g.u+'/skjerm',{method:'POST',headers:{'Content-Type':'application/json','X-Kode':g.k},body:'{}',signal:AbortSignal.timeout(9000)});if(!r.ok)throw Error('svar');const j=await r.json();$('bilstatus').hidden=false;$('bilstatus').textContent='Koblet til Grok.';
    if(j.tur.id!==sistTur){const i=j.tur.nr-1;if(j.tur.def){const T=await lagTur(j.tur.def);T.egen=T.fraGrok=true;kjor++;tur=T;husk();sett(T)}else if(turer[i]&&!(tur&&!tur.egen&&valgt===i&&tur.avgang===j.tur.avgang)){turer[i]={...turer[i],avgang:j.tur.avgang};lagre('turer',turer);const c=les('rute'+i);if(c)lagre('rute'+i,{...c,avgang:j.tur.avgang});velg(i)}sistTur=j.tur.id;lagre('biltur',sistTur)}
    const vet=j.pos.kjorer&&(j.tur.bestemt||j.pos.sikker);
    if(vet&&vakt==null&&autoStart!==j.tur.id){autoStart=j.tur.id;$('pos').onclick()}
    // uten egen posisjon følger kartet det Grok vet
    if(vakt!=null&&vet&&Date.now()-egenTid>2e4&&tur&&(!tur.egen||tur.fraGrok)){tjenerTid=Date.now();flytt({coords:{latitude:j.pos.lat,longitude:j.pos.lon,accuracy:50}},true);$('bilstatus').textContent=`Koblet til Grok. Posisjonen er ${j.pos.sikker?'oppgitt til Grok':'beregnet, ikke målt'}.`}
    if(j.vis&&j.vis.id!==sistVis){sistVis=j.vis.id;visSted(j.vis)}}
  catch{$('bilstatus').hidden=false;$('bilstatus').textContent='Får ikke kontakt med Grok-tjenesten. Varslene på skjermen virker som før.'}finally{bilOpptatt=false}}
function visSted(v){viserTil=na()+12000;kart.closePopup();iRo(()=>{kart.setView([v.lat,v.lon],13);L.popup({maxWidth:270}).setLatLng([v.lat,v.lon]).setContent(`<b>${esc(v.hva)}</b>`).openOn(kart)});$('kart').scrollIntoView({block:'nearest'});setTimeout(()=>{if(folg&&der&&!akt.length){kart.closePopup();iRo(()=>der&&kart.setView([der.lat,der.lon],11))}},12500)}
kobleknapp();if(bil){document.body.classList.add('bil');new ResizeObserver(()=>document.documentElement.style.setProperty('--bunn',$('bunn').offsetHeight+10+'px')).observe($('bunn'));setInterval(bilSteg,4000);setTimeout(bilSteg,1500)}
// hentes i ro og mak, så bildene er klare når dekningen er dårlig
setTimeout(()=>BILDER.forEach(b=>{new Image().src=`bilder/${b}.jpg`}),4000);

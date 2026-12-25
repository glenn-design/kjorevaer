// Grok fra xAI: opplesing av varsler og samtale. Nøkkelen ligger på en egen server, aldri her.
export const AARSAK={nokkel:'Nøkkelen til Grok er feil eller mangler tilgang.','mangler-nokkel':'Grok er ikke ferdig satt opp. Nøkkelen mangler på serveren.',betaling:'Grok-kontoen er tom eller har nådd grensen.',tak:'Grok er brukt så mye nå at sperren slo inn. Prøv igjen senere.',kode:'Lenken mangler riktig kode for Grok. Skann QR-koden på nytt.',mikrofon:'Siden får ikke bruke mikrofonen. Tillat det i nettleseren.',nett:'Får ikke kontakt med Grok nå.'};
const INSTRUKS=`Du er Grok, medpassasjer og hjelper på en biltur i Norge om vinteren. Snakk alltid norsk bokmål.
Svar kort, helst én eller to setninger, for sjåføren kjører. Ikke still oppfølgingsspørsmål uten at det trengs.
Bruk verktøyene til alt som gjelder turen: vær, utsatte steder, stengte veier, pauser og ankomst. Gjett aldri. Mangler opplysningen, si det.
Si aldri at en vei er trygg eller åpen. Si «ingen meldinger om stengt vei» når det er det du vet.
Du kan ikke slå av varsler. Ved ulykke eller fare: be dem ringe 113, 112 eller 110, og trykke på Nød på skjermen.`;
export const b64=i=>{const b=new Uint8Array(i.buffer,i.byteOffset,i.byteLength);let s='';for(let k=0;k<b.length;k+=8192)s+=String.fromCharCode(...b.subarray(k,k+8192));return btoa(s)};
export const fraB64=s=>{const r=atob(s),n=r.length>>1,f=new Float32Array(n);for(let i=0;i<n;i++){let v=r.charCodeAt(2*i)|r.charCodeAt(2*i+1)<<8;if(v>32767)v-=65536;f[i]=v/32768}return f};
const vent=(l,ms)=>Promise.race([l,new Promise((_,n)=>setTimeout(()=>n(Object.assign(new Error('tid'),{aarsak:'nett'})),ms))]);

export function lagGrok({oppsett,engelsk=()=>true,lydkort,verktoy,kall,vis,stille=45e3,maks=3e5}){
  const instruks=()=>engelsk()?INSTRUKS.replace('Snakk alltid norsk bokmål.','Always speak English, even when you are spoken to in Norwegian or a tool answers in Norwegian. Keep Norwegian place names as they are.').replace('Si «ingen meldinger om stengt vei» når det er det du vet.','Say "no reports of closed roads" when that is what you know.'):INSTRUKS;
  const post=async(sti,kropp,ms)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(oppsett().u+sti,{method:'POST',headers:{'Content-Type':'application/json','X-Kode':oppsett().k},body:JSON.stringify(kropp||{}),signal:c.signal});
      if(!r.ok){const j=await r.json().catch(()=>({}));throw Object.assign(new Error('svar'),{aarsak:AARSAK[j.feil]?j.feil:'nett'})}return sti==='/tale'?await r.arrayBuffer():await r.json()}catch(e){throw e.aarsak?e:Object.assign(e,{aarsak:'nett'})}finally{clearTimeout(t)}};
  const vaken=async()=>{const a=lydkort();if(!a)return null;if(a.state!=='running')await Promise.race([a.resume().catch(()=>{}),new Promise(r=>setTimeout(r,500))]);return a.state==='running'?a:null};
  // --- opplesing. Svarer false når mobilens stemme må ta over.
  const minne=new Map();let klipp=null,klippProv=0;let ko=Promise.resolve(),taleNr=0,kilde=null,sisteFeil=null;
  // Hentes bare når valget er på, så en feil der aldri kan stoppe appen.
  let E=null,Ehent=null;const egneOrd=()=>Ehent||(Ehent=import('./egneord.js?v=21').then(m=>{E=m.lagEgneOrd({sesjon:async()=>(await post('/sesjon',{},5000)).token,fraB64})}).catch(()=>{Ehent=null}));
  /** egne: la Grok si det med egne ord. Den faste teksten hentes samtidig, og brukes hvis Grok ikke svarer riktig i tide. */
  const les=(tekst,egne=false)=>{const nr=taleNr;if(E)E.avbryt(); // en ny beskjed skal aldri vente på Groks egne ord
const hentLyd=async()=>{const a=await vaken();if(!a)throw Object.assign(new Error('lyd'),{aarsak:'nett'});const k=minne.get(tekst);if(k)return k;const b=await a.decodeAudioData(await post('/tale',{tekst},7000));minne.set(tekst,b);if(minne.size>12)minne.delete(minne.keys().next().value);return b};
    // ett nytt forsøk ved dårlig dekning, men ikke når kontoen eller koden er årsaken
    const fast=hentLyd().catch(e=>{if(e.aarsak!=='nett')throw e;return hentLyd()});let lyd=fast;
    if(egne&&!E)egneOrd(); // ikke klar ennå: les den faste teksten nå, og ha den klar til neste gang
    if(egne&&E&&!S){fast.catch(()=>{});lyd=E.si(tekst).then(({lyd:f})=>{const a=lydkort(),b=a.createBuffer(1,f.length,24000);b.copyToChannel(f,0);return b}).catch(()=>fast)}const klar=vent(lyd,12000);klar.catch(()=>{});lyd.catch(()=>{});
    const min=ko.then(async()=>{try{const b=await klar;if(nr!==taleNr)return true;const a=lydkort();await new Promise(r=>{kilde=a.createBufferSource();kilde.buffer=b;kilde.connect(a.destination);kilde.onended=()=>{kilde=null;r()};kilde.start();setTimeout(r,b.duration*1000+1500)});kilde=null;sisteFeil=null;return true}catch(e){sisteFeil=e.aarsak||'nett';return nr!==taleNr}});ko=min.then(()=>{},()=>{});return min};
  const ti=()=>{taleNr++;if(E)E.avbryt();try{kilde&&kilde.stop()}catch{}kilde=null};
  // Et ferdig hentet varsel i Groks stemme, til steder uten dekning.
  const klargjor=async()=>{if(klipp||Date.now()-klippProv<6e4)return;klippProv=Date.now();try{const a=await vaken();if(a)klipp=await a.decodeAudioData(await post('/tale',{tekst:engelsk()?'Important alert. Slow down and pay extra attention.':'Viktig varsel. Senk farten og følg ekstra godt med.'},9000))}catch{}};
  const reserve=()=>{const a=lydkort();if(!klipp||!a||a.state!=='running')return false;kilde=a.createBufferSource();kilde.buffer=klipp;kilde.connect(a.destination);kilde.start();return true};
  // --- samtale
  let S=null;
  const stoppLyd=s=>{for(const k of s.K){try{k.stop()}catch{}}s.K.clear();s.slutt=0};
  function lukk(hvorfor=''){const s=S;if(!s)return;S=null;clearInterval(s.klokke);stoppLyd(s);try{s.node&&s.node.disconnect();s.mik&&s.mik.disconnect()}catch{}s.str&&s.str.getTracks().forEach(t=>t.stop());try{s.ws&&s.ws.close()}catch{}try{if(navigator.audioSession)navigator.audioSession.type='auto'}catch{}vis({paa:false,tekst:hvorfor})}
  const spill=(s,d)=>{const a=lydkort(),f=fraB64(d);if(!f.length||Date.now()<s.dempet)return;const b=a.createBuffer(1,f.length,24000);b.copyToChannel(f,0);const k=a.createBufferSource();k.buffer=b;k.connect(a.destination);s.slutt=Math.max(a.currentTime+.05,s.slutt);k.start(s.slutt);s.slutt+=b.duration;s.K.add(k);k.onended=()=>s.K.delete(k);s.sist=Date.now()};
  async function start(){if(S)return lukk();const s=S={K:new Set(),slutt:0,dempet:0,sist:Date.now(),kall:[],fra:Date.now(),svar:''};vis({paa:true,tekst:'Kobler til Grok …'});
    try{const a=await vaken();if(!a)throw Object.assign(new Error('lyd'),{aarsak:'nett'});if(!navigator.mediaDevices)throw Object.assign(new Error('mik'),{aarsak:'mikrofon'});
      const nokkel=post('/sesjon',{},12000);nokkel.catch(()=>{});try{if(navigator.audioSession)navigator.audioSession.type='play-and-record'}catch{}
      let str;try{str=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}catch{throw Object.assign(new Error('mik'),{aarsak:'mikrofon'})}
      if(S!==s){str.getTracks().forEach(t=>t.stop());return}s.str=str;const{token}=await nokkel;if(!a.mikKlar)a.mikKlar=a.audioWorklet.addModule('mik.js?v=21');await a.mikKlar.catch(e=>{a.mikKlar=null;throw e});if(S!==s)return;
      const ws=s.ws=new WebSocket('wss://api.grok.com/v1/realtime?model=grok-voice-latest',['xai-client-secret.'+token]),send=o=>{if(ws.readyState===1)ws.send(JSON.stringify(o))};
      const frist=setTimeout(()=>{if(S===s&&!s.klar)lukk(AARSAK.nett)},10000);
      ws.onopen=()=>send({type:'session.update',session:{instructions:instruks(),voice:'eve',reasoning:{effort:'none'},turn_detection:{type:'server_vad'},tools:verktoy(),audio:{input:{format:{type:'audio/pcm',rate:16000}},output:{format:{type:'audio/pcm',rate:24000}}}}});
      ws.onclose=()=>{clearTimeout(frist);if(S===s)lukk(s.klar?'Samtalen med Grok er slutt.':AARSAK.nett)};ws.onerror=()=>{};
      ws.onmessage=async m=>{if(S!==s||typeof m.data!=='string')return;let e;try{e=JSON.parse(m.data)}catch{return}
        if(e.type==='session.updated'&&!s.klar){s.klar=true;clearTimeout(frist);s.sist=Date.now();s.mik=a.createMediaStreamSource(str);s.node=new AudioWorkletNode(a,'mik',{numberOfOutputs:0});s.node.port.onmessage=q=>{if(Date.now()>=s.dempet)send({type:'input_audio_buffer.append',audio:b64(q.data)})};s.mik.connect(s.node);vis({paa:true,tekst:'Grok hører deg. Snakk nå.'})}
        else if(e.type==='input_audio_buffer.speech_started'){s.sist=Date.now();stoppLyd(s);vis({paa:true,tekst:'Grok lytter …'})}
        else if(e.type==='response.created')s.svar='';
        else if(e.type==='response.output_audio.delta'||e.type==='response.audio.delta')spill(s,e.delta||'');
        else if(e.type==='response.output_audio_transcript.delta'||e.type==='response.audio_transcript.delta'){s.svar+=e.delta||'';vis({paa:true,tekst:s.svar})}
        else if(e.type==='response.function_call_arguments.done'){s.sist=Date.now();s.kall.push((async()=>{let ut;try{ut=await vent(Promise.resolve(kall(e.name,JSON.parse(e.arguments||'{}'))),25000)}catch{ut={feil:'Fikk ikke hentet opplysningen'}}if(S===s)send({type:'conversation.item.create',item:{type:'function_call_output',call_id:e.call_id,output:JSON.stringify(ut??null)}})})())}
        else if(e.type==='response.done'&&s.kall.length){const K=s.kall;s.kall=[];await Promise.all(K);const v=(s.slutt-a.currentTime)*1000;if(v>0)await new Promise(r=>setTimeout(r,Math.min(v,15000)));if(S===s){s.sist=Date.now();send({type:'response.create'})}}
        else if(e.type==='error'&&!s.klar)lukk(AARSAK.nett)};
      s.klokke=setInterval(()=>{if(S!==s)return;if(s.K.size)s.sist=Date.now();if(Date.now()-s.sist>stille)lukk('Grok la på fordi det var stille.');else if(Date.now()-s.fra>maks)lukk('Samtalen ble avsluttet etter fem minutter.')},1000);
    }catch(e){if(S===s)lukk(AARSAK[e.aarsak]||AARSAK.nett)}}
  /** Et varsel går foran samtalen: Grok tier, og mikrofonen sender ikke mens varselet leses. */
  const demp=ms=>{if(!S)return;S.dempet=Math.max(S.dempet,Date.now()+ms);S.sist=Date.now();stoppLyd(S)};
  return{egneKlar:egneOrd,egneFeil:()=>E?E.sist():'lastes',glem:()=>{klipp=null;klippProv=0;klargjor()},les,ti,klargjor,reserve,leser:()=>!!kilde,start,lukk,demp,feil:()=>sisteFeil,aktiv:()=>!!S}}

// Prøve: Grok sier tidlige værbeskjeder og toalettpauser med egne ord. Beskjeder med kjøreråd leses alltid ordrett. Koden kontrollerer det Grok sa FØR det spilles. Er noe galt, leses den faste teksten som før.
// Rød fare, stengte veier og «varslene virker ikke» går aldri hit.
const INSTRUKS=`You are Grok, a calm and friendly passenger on a winter road trip in Norway. Always speak English.
Each message is an alert for the people in the car. Tell them at once, naturally, as a passenger would, in one to three short sentences.
Keep every number, unit, place name, person's name and piece of advice, in the same order as given. Say numbers as given. Never add facts, warnings or places. Never say that a road is safe, clear or open. If the alert says something is uncertain, say so. If the alert asks a question, ask it. Do not mention the alert or the system.`;
const EN={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19},TI={twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
/** Teksten med små bokstaver, tall som siffer og minus foran tallet: «minus two to one degree» blir «-2 to 1 degree». */
export function norm(t){const ut=[];let n=null,h=false,minus=false;const ferdig=()=>{if(n!=null)ut.push(String(minus?-n:n));else if(minus)ut.push('minus');n=null;h=minus=false};
  for(const o of t.toLowerCase().replace(/’/g,"'").replace(/(\d)[,\s](?=\d{3}\b)/g,'$1').replace(/(^|[\s(])[-−–](?=\d)/g,'$1minus ').replace(/[-–]/g,' ').match(/\d+(?:\.\d+)?|[a-zæøåäöéü']+|[.,;:?!]/g)||[]){
    if(/^\d/.test(o)){if(n!=null)ferdig();n=+o;ferdig()}else if(o==='minus'||o==='negative'){ferdig();minus=true}
    else if(o in TI){if(n!=null&&!h)ferdig();n=(n||0)+TI[o]}else if(o in EN){if(n!=null&&!(h&&n%100===0)&&!(n%10===0&&n%100>=20&&EN[o]>0&&EN[o]<10))ferdig();n=(n||0)+EN[o]}
    else if(o==='hundred'&&n!=null){n*=100;h=true}else if(o==='and'&&h){}else{ferdig();ut.push(o)}}
  ferdig();return ut}
/** Tallene i rekkefølge. 1 er utelatt, fordi «one» ofte ikke er et tall. */
export const tall=t=>norm(t).filter(x=>/^-?\d/.test(x)).map(Number).filter(x=>x!==1);
const grader=N=>[...N.join(' ').matchAll(/(-?\d+)(?: (?:to|and|or) (-?\d+))? degrees?/g)].map(m=>m[1]+'/'+(m[2]||'')).join();
// Ord Grok får legge til. Alt annet må stå i den faste teksten, ellers leses den i stedet. Ingen «ikke», ingen råd og ingen farer her.
const FYLL=new Set(`a an the and or of in on at to for from with by near around about roughly approximately just so now then here there there's that that's this it it's is are be been was we we're we've we'll you you're you've you'll your our us i i'm i'd i'll me hey hi hello heads up okay ok alright folks everyone everybody all guys friends quick quickly update know ahead straight front right coming next soon shortly away further along way out into trip road roads kilometre kilometres km minute minutes degree degrees metre metres meter meters per second between looks look looking like expect expected expecting forecasting will get getting reach reaching hit see seeing some bit a little temperature temperatures gust gusts gusting has have had changed change forecast weather could might may possible possibly maybe chance watch careful please ease off more longer much lot extra room space leave increase using use it'll they're would as well also too around who anybody anyone does do need needs want wants somewhere almost nearly over than spot flip pull swap switch drivers driver if can when dazzle blind temporarily low sleet snowy icy ice slippery bathroom restroom toilet pee drink grab upcoming point time moment there'll that'll keep proper good let's hour hours down`.split(/\s+/));
const TEMA=[/\bsnow|\bsleet/,/\bic(e|y)\b|slipp/,/\bwind|\bgust/,/\bfog/,/\brain/,/\bsun\b/,/accident|crash|collision/,/\bclosed\b|\bclosing\b|closure/,/landslide|avalanche/];
const MAA=[/slow|ease off/,/distance|room|space/,/\bvisor/,/toilet|restroom|bathroom/,/\bpee\b/,/break|rest\b/,/switch|swap/,/-\d|\bminus/,/wheel/,/brak/,/beams?\b/,/browser/,/steer/,/early/,/gently/,/\bmay\b|might|could|possib|maybe|chance/];
const NEI=/\b(not|no|never|don't|doesn't|isn't|aren't|won't|can't|unsure)\b/g;
/** Tom streng når det Grok sa kan spilles, ellers grunnen til at det ikke kan. Streng med vilje: er noe ukjent, leses den faste teksten. */
export function kontroll(fasit,sagt){const A=norm(fasit),B=norm(sagt||''),F=A.join(' '),S=B.join(' ');if(S.length<8)return'tomt';if(S.length>F.length*2+80)return'for langt';
  if(tall(fasit).join()!==tall(sagt).join()||grader(A)!==grader(B))return'tall';
  if(/\bmiles?\b|fahrenheit/.test(S))return'enhet';for(const e of[/kilomet|\bkm\b/,/\bminutes?\b/,/\bdegrees?\b/,/met(re|er)s per second/])if(e.test(F)!==e.test(S))return'enhet';
  // hvert tall skal høre til samme enhet som i den faste teksten
  const par=s=>[...s.matchAll(/(-?\d+) (?:more )?(kilomet|km|minute|hour|met)/g)].map(m=>m[1]+m[2].replace('km','kilomet')).join();if(par(F)!==par(S))return'enhet';
  if(/\bmay be icy|\bmay\b/.test(F)&&/\b(is|are|it's|gets?|getting|will be|now) (very |really |quite )?(icy|slippery)/.test(S))return'usikkerhet';
  for(const r of TEMA)if(r.test(F)!==r.test(S))return'tema';for(const r of MAA)if(r.test(F)&&!r.test(S))return'råd';
  const usikker=/not know if it is open/.test(F),lov=new Set(A);if(usikker)for(const o of["don't",'not','sure','unsure','whether','open'])lov.add(o);
  if((S.match(NEI)||[]).length>(F.match(NEI)||[]).length)return'nektelse';if(usikker&&(S.match(/\bopen\b/g)||[]).length!==1)return'usikkerhet';if(usikker&&!/(not sure|unsure|n't know|not know) (if |whether )?(it's |it is |they're |it'll be )?open/.test(S))return'usikkerhet';
  for(const o of B)if(!/^[-\d.,;:?!]/.test(o)&&!lov.has(o)&&!FYLL.has(o))return'ord: '+o;
  // stedsnavn og navn: ord med stor bokstav inne i en setning, alle med og i samme rekkefølge
  let fra=0;for(const m of fasit.matchAll(/([a-zæøåA-ZÆØÅ\d,–-][ –-])([A-ZÆØÅ][\wæøåäöéüÆØÅ]*)/g)){const o=m[2].toLowerCase();if(o==='i')continue;const i=B.indexOf(o,fra);if(i<0)return'navn';fra=i+1}
  return''}
const I_TIMEN=6,I_DOGNET=40;
export function lagEgneOrd({sesjon,fraB64,minne=()=>localStorage,na=()=>Date.now(),WS=(...a)=>new WebSocket(...a)}){
  let pause=0,sist='',stopp=null;
  const plass=()=>{let L;try{L=JSON.parse(minne().getItem('egneordtak'))}catch{}L=(Array.isArray(L)?L:[]).filter(t=>na()-t<864e5&&t<=na());if(L.length>=I_DOGNET||L.filter(t=>na()-t<36e5).length>=I_TIMEN)return false;L.push(na());try{minne().setItem('egneordtak',JSON.stringify(L))}catch{return false}return true};
  /** Gir lyden (24 kHz) først når hele svaret er mottatt og godkjent. Feiler ellers. */
  const si=(tekst,ms=6500)=>new Promise((ok,nei)=>{let ws=null,ute=false,sagt='';const biter=[];
    const slutt=(f,v)=>{if(ute)return;ute=true;clearTimeout(tm);if(stopp===avbrutt)stopp=null;try{ws&&ws.close()}catch{}f(v)},feil=(g,vent=0)=>{if(ute)return;sist=g;if(vent)pause=na()+vent;slutt(nei,new Error(g))},avbrutt=()=>feil('avbrutt');
    const tm=setTimeout(()=>feil('tid',6e5),ms);
    stopp&&stopp();stopp=avbrutt;if(na()<pause)return feil('pause');if(!plass())return feil('tak');
    sesjon().then(token=>{if(ute)return;ws=WS('wss://api.grok.com/v1/realtime?model=grok-voice-latest',['xai-client-secret.'+token]);const send=o=>{if(ws.readyState===1)ws.send(JSON.stringify(o))};
      ws.onopen=()=>send({type:'session.update',session:{instructions:INSTRUKS,voice:'eve',reasoning:{effort:'none'},turn_detection:{type:null},audio:{output:{format:{type:'audio/pcm',rate:24000}}}}});
      ws.onerror=()=>feil('nett',6e5);ws.onclose=()=>feil('nett',6e5);
      let spurt=false;ws.onmessage=m=>{if(ute||typeof m.data!=='string')return;let e;try{e=JSON.parse(m.data)}catch{return}
        if(e.type==='session.updated'&&!spurt){spurt=true;send({type:'conversation.item.create',item:{type:'message',role:'user',content:[{type:'input_text',text:tekst}]}});send({type:'response.create'})}
        else if(/^response\.(output_)?audio\.delta$/.test(e.type))biter.push(fraB64(e.delta||''));
        else if(/^response\.(output_)?audio_transcript\.delta$/.test(e.type))sagt+=e.delta||'';
        else if(e.type==='error')feil('svar',6e5);
        else if(e.type==='response.done'){const st=e.response&&e.response.status;if(st&&st!=='completed')return feil('svar',6e5);const g=kontroll(tekst,sagt);if(g)return feil(g);
          const f=new Float32Array(biter.reduce((s,x)=>s+x.length,0));let i=0;for(const x of biter){f.set(x,i);i+=x.length}if(f.length<12000)return feil('lyd');sist='';slutt(ok,{lyd:f,sagt})}}
    }).catch(()=>feil('nett',6e5))});
  return{si,sist:()=>sist,avbryt:()=>{stopp&&stopp()}}}

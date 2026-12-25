// Driftsstatus: hva virker, hva virker ikke, og hva kan dere gjøre? Rene regler. niv: 0 i orden, 1 gul, 2 oransje, 3 rød.
const siden=m=>m<1.5?'nå nettopp':m<90?`for ${Math.round(m)} minutter siden`:`for ${Math.round(m/60)} timer siden`;
/** s: se app.js. Alder er i minutter, null betyr aldri hentet. */
export function drift(s){const R=[],l=(navn,niv,tekst,gjor='')=>R.push({navn,niv,tekst,gjor});
  if(!s.nett)l('Nett',s.gaar?2:1,'Ingen nettdekning. Varsler som alt er hentet, virker fortsatt.','Vent på dekning. Følg ekstra godt med.');else l('Nett',0,'Tilkoblet.');
  if(!s.tur)l('Rute',1,'Ingen rute er valgt.','Trykk «Ny rute» eller velg en tur.');
  if(!s.gaar)l('Posisjon',s.posNei?2:0,s.posNei?'Siden får ikke bruke posisjonen.':'Slås på når turen starter.',s.posNei?'Tillat posisjon for siden i nettleseren.':'');
  else if(s.mistet||s.posAlder>2)l('Posisjon',3,'Posisjonen er borte. Varslene virker ikke.','Vent til dere er ute av tunnelen. Last siden på nytt hvis det varer.');
  else if(s.utenfor)l('Posisjon',2,'Dere er utenfor ruten. Varslene gjelder bare ruten.','Trykk «Ny rute herfra».');
  else if(s.beregnet)l('Posisjon',1,'Posisjonen kommer fra Grok, ikke fra bilen.','Tillat posisjon for siden i nettleseren.');else l('Posisjon',0,'Følger bilen.');
  if(s.tur){const v=s.vaerAlder;if(v==null)l('Vær fra Yr',s.henter?1:3,s.henter?'Henter været nå.':'Været er ikke hentet. Værvarsler virker ikke.',s.henter?'':'Sjekk nettet, og last siden på nytt.');else if(v>180)l('Vær fra Yr',3,`Hentet ${siden(v)}. For gammelt til å stole på.`,'Stol på det dere ser ute.');else if(v>90)l('Vær fra Yr',2,`Hentet ${siden(v)}. Får ikke hentet nytt.`,'Siden prøver igjen selv.');else if(s.vaerHull)l('Vær fra Yr',1,'Været mangler noen steder på ruten.','Siden prøver igjen selv.');else l('Vær fra Yr',0,`Hentet ${siden(v)}.`);
    if(s.fareFeil)l('Farevarsler',2,'Får ikke hentet farevarsler fra Meteorologisk institutt.','Siden prøver igjen selv.');
    const e=s.veiAlder;if(e==null&&!s.veiFeil)l('Vegvesenet',s.gaar?1:0,s.gaar?'Sjekker veiene nå.':'Sjekkes når turen starter.');else if(s.veiFeil||(s.gaar&&e>25))l('Vegvesenet',s.gaar?(e==null||e>60?3:2):1,e==null?'Fikk ikke sjekket om veiene er åpne.':`Sist sjekket ${siden(e)}. Får ikke hentet nytt.`,'Ring 175 ved tvil.');else l('Vegvesenet',0,`Sjekket ${siden(e)}.`);
    if(s.gaar&&s.grok&&e!=null)l('Politiet',s.politi?0:1,s.politi?'Meldinger om ulykker følges.':'Får ikke hentet politiets meldinger nå.',s.politi?'':'Siden prøver igjen selv.');
    if(s.ulFeil)l('Ulykkessteder',1,'Ulykkesdata mangler for hele eller deler av ruten.','Siden prøver igjen selv.');else l('Ulykkessteder',s.ul?0:1,s.ul?'Hentet.':'Hentes nå.');
    if(s.pauseFeil)l('Pausesteder',1,'Lista over bensinstasjoner og toaletter ble ikke hentet.','Last siden på nytt.')}
  if(s.kart){const k=s.kart,p=Math.floor(100*k.n/k.av);if(!k.alt)l('Kart uten dekning',0,'Bare oversiktskartet er lagret.');else if(k.n>=k.av)l('Kart uten dekning',0,'Hele ruten er lagret.');else if(k.full)l('Kart uten dekning',1,`Det er ikke plass til mer enn ${p} % av kartet.`,'Kartet kan bli blankt uten dekning. Varslene virker likevel.');else l('Kart uten dekning',k.gaar||!k.feil?0:1,`${p} % av kartet er lagret.`,k.gaar?'':'Siden prøver igjen selv.')}
  if(!s.grok)l('Grok',s.bil?2:1,'Skjermen er ikke koblet til Grok.','Trykk «Koble til Grok».');else if(s.tjenesteFeil)l('Grok',s.gaar?2:1,'Får ikke kontakt med Grok-tjenesten. Varslene på skjermen virker.','Siden prøver igjen selv.');else l('Grok',0,'Tilkoblet.');
  if(!s.stemme)l('Lyd og stemme',s.gaar?2:0,s.gaar?'Varslene er uten lyd.':'Slås på når turen starter.',s.gaar?'Trykk på knappen for varsler med lyd.':'');else if(!s.lyd)l('Lyd og stemme',2,'Nettleseren slipper ikke lyden til ennå.','Trykk ett sted på skjermen.');else if(s.grok&&s.grokFeil)l('Lyd og stemme',2,'Grok-stemmen svarer ikke. '+s.grokFeil,'Følg med på skjermen.');else l('Lyd og stemme',0,'På.');
  if(s.jsFeil)l('Siden',1,'Teknisk feil: '+s.jsFeil,'Last siden på nytt når dere står stille.');
  return{niv:Math.max(...R.map(r=>r.niv)),R:R.sort((a,b)=>b.niv-a.niv)}}
export const ORD=['Alt er i orden','Liten feil','Noe viktig mangler','Varsler virker ikke'],FARGE=['gronn','gul','oransje','rod'];

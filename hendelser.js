// Politiets meldinger (politiloggen, NLOD 2.0) og hva slags veihendelse noe er. Rene regler, uten nett og skjerm.
export const HVA={stengt:'Stengt vei',ulykke:'Trafikkulykke',kolonne:'Kolonnekjøring',brann:'Brann',redning:'Redningsaksjon',hindring:'Hindring i veien',fore:'Vanskelige kjøreforhold',trafikk:'Trafikkhendelse'};
export const RAAD={stengt:'Sjekk en annen vei.',ulykke:'Senk farten, se etter mennesker på veien og gi plass til utrykningsbiler.',kolonne:'Regn med å vente. Ha nok strøm og varme klær, og følg brøytebilen.',brann:'Gi plass til utrykningsbiler. Lukk vinduene ved røyk.',redning:'Gi plass til utrykningsbiler.',hindring:'Senk farten og vær klar til å stoppe.',fore:'Senk farten og hold stor avstand.',trafikk:'Senk farten og regn med kø.'};
const KAT={Trafikk:1,Ulykke:1,Brann:1,Redning:1,'Vær':1,Dyr:1,'Andre hendelser':1};
/** Veinumre i en tekst: «Fv775 ved X», «rv. 82», «E 134; 40» → fv775, 82 … Europaveier får E foran. */
export const veinr=s=>[...String(s||'').matchAll(/\b(E|ev|europave[ig]|rv|riksve[ig]|fv|fylkesve[ig])\.?\s?(\d{1,4})\b/gi)].map(m=>(/^e/i.test(m[1])?'E':'')+m[2]);
/** Veinumrene på en rute, slik rutetjenesten skriver dem. */
export const ruteVeier=R=>[...new Set(R.flatMap(r=>String(r||'').split(/[;,]/)).map(s=>s.trim().replace(/\s+/g,'')).filter(s=>/^E?\d+$/i.test(s)).map(s=>s.toUpperCase()))];
export const kommune=s=>String(s||'').split(' - ')[0].replace(/\s*\(.*\)/,'').trim().toLowerCase();
export function slagPoliti(kat,t){t=String(t||'').toLowerCase();
  if(/ve[ig]en? (er|blir|holdes) (helt )?(stengt|sperret)|stengt i begge|helt stengt/.test(t))return'stengt';if(/kolonne/.test(t))return'kolonne';
  if(/ulykke|kollisjon|kollider|utforkjøring|utfor vei|i grøft|påkjør(t|sel)|møteulykke/.test(t)&&kat!=='Dyr')return'ulykke';if(kat==='Brann')return'brann';if(/\bras\b|jordskred|steinsprang|snøskred|\btrær? over|gjenstand/.test(t))return'hindring';if(kat==='Redning')return'redning';if(/glatt|snøføre|uvær|sterk vind|flom/.test(t))return'fore';if(/dyr|elg|rein|hjort|sau|ku\b|hest/.test(t)&&/ve[ig]/.test(t))return'hindring';return'trafikk'}
/** Aktive politimeldinger i kommunene dere kjører gjennom. K: Map kommune → {fra,til} i km. V: veinumre på ruten. */
export function politi(T,K,V,na){const ut=[];for(const h of T||[]){if(!h||!h.isActive||!KAT[h.category])continue;const M=(h.messages||[]).filter(m=>m&&m.text);if(!M.length)continue;const sist=Date.parse(h.lastMessageOn||h.updatedOn);if(!(na-sist<8*36e5))continue;
    const kom=K.get(kommune(h.municipality));if(!kom)continue;const alt=M.map(m=>m.text).join(' '),slag=slagPoliti(h.category,alt);
    if(/promille|alkotest|førerkort|førekort|beslag|kontroll|ruspåvirk/i.test(alt)&&!['stengt','ulykke','kolonne'].includes(slag))continue;
    if(['Dyr','Andre hendelser'].includes(h.category)&&slag==='trafikk'&&!/ve[ig]|trafikk/i.test(alt))continue;
    const nr=veinr(h.area+' '+alt).map(s=>s.toUpperCase()),treff=V.length&&nr.length?nr.some(n=>V.includes(n)):null,siste=M.reduce((a,b)=>Date.parse(b.createdOn)>Date.parse(a.createdOn)?b:a);
    ut.push({id:'p-'+String(h.id).slice(0,20),slag,kom,kommune:String(h.municipality),omraade:String(h.area||'').slice(0,80),nr,treff,tid:sist,tekst:siste.text.replace(/\s+/g,' ').slice(0,400)})}return ut}
/** Stedsnavnet i «Fv775 Nord For Gartland» er Gartland. Gir opptil to navn å slå opp. */
export const stedsord=s=>String(s||'').split(/[,/]| ved | mellom | og | i /i).map(d=>d.replace(/\b(E|ev|rv|fv|riksve[ig]|fylkesve[ig]|europave[ig])\.?\s?\d+/gi,' ').replace(/\b(nord|sør|øst|vest|nordover|sørover|for|av|ved|mot|retning|nær|like|sentrum|krysset|avkjøring(en)?)\b|\d+/gi,' ').replace(/[^\p{L} -]/gu,' ').replace(/\s+/g,' ').trim()).filter(d=>d.length>2).slice(0,2);
/** Politimeldingen som linje i veilista. q: nærmeste punkt på ruten {km,avst}, eller null når stedet ikke ble funnet. */
export function politiLinje(h,q){if(q&&q.avst>15)return null;const naer=!!q&&q.avst<=2.5;if(!naer&&h.treff===false)return null;if(q&&!naer&&!h.treff)return null;
  // en brann i et hus ved ruten angår sjelden trafikken: den står i lista, men sies ikke høyt
  const fjern=['brann','redning'].includes(h.slag)&&!h.treff&&!(q&&q.avst<=.3),sikker=naer&&h.treff!==false&&!fjern,sted=[h.omraade,h.kommune].filter(Boolean).join(', ');return{id:h.id,politi:true,slag:h.slag,niv:'obs',naarT:'',tid:null,usikker:!sikker,mulig:!sikker&&!fjern&&(naer||!!h.treff),km:q?q.km:h.kom.fra,til:q?q.km+.5:h.kom.til,sted,tekst:h.tekst,meldt:h.tid}}

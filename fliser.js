// Hvilke kartbiter trengs langs ruten, så kartet virker uten dekning? Ren utregning.
export const KARTURL='https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/';
export const DYPEST=13; // siden zoomer aldri lenger inn enn dette av seg selv
const LAG=[[8,3,2],[9,3,2],[10,3,2],[11,3,1],[13,2,1],[12,2,1]]; // zoom, og hvor mange biter til siden og opp/ned. Bilens skjerm er bred
/** L: [[lat,lon,km],...]. fra: km dere alt har kjørt. Oversikten først, så nærbildene i kjørerekkefølge. */
export function fliser(L,fra=0){const S=new Set(),P=L.filter(p=>p[2]>=fra-5);
  for(const[z,mx,my]of LAG){const n=2**z;for(const p of P){const r=p[0]*Math.PI/180,x=Math.floor((p[1]+180)/360*n),y=Math.floor((1-Math.asinh(Math.tan(r))/Math.PI)/2*n);for(let i=-mx;i<=mx;i++)for(let j=-my;j<=my;j++)S.add(`${z}/${y+j}/${x+i}`)}}
  return[...S]}

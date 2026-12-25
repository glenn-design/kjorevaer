# Kjørevær: overlevering til Grok

Siden varsler i bil om vær, ulykkesutsatte strekninger, stengte veier og pauser. Alt regnes ut på mobilen. Det finnes ingen server og ingen brukerkonto.

## Slik kobles Grok på

Siden har én inngang: `window.kjorevaer`.

| Kall | Svar |
|---|---|
| `status()` | Hvor turen er, om de er i et utsatt område, kjøreråd, og om varslene virker |
| `foran(antall)` | De neste utsatte stedene, veimeldingene og pausene |
| `veier()` / `sjekkVeier()` | Siste sjekk av stengte veier / sjekk på nytt |
| `nestePause()` | Neste sted med toalett eller drikke |
| `verktoy` | Verktøybeskrivelsene, klare for en modell med funksjonskall |
| `kall(navn, argumenter)` | Kjører ett av verktøyene over |
| `brukStemme(funksjon)` | Bytter ut mobilens stemme. Funksjonen får `(tekst, slag)`. Svarer den `false`, eller feiler, leser mobilen opp selv |

Hver beskjed sendes også som hendelsen `kjorevaer:beskjed` med `{slag, tekst, simulering}`.

Eksempel:

```js
kjorevaer.brukStemme(async tekst => grok.si(tekst));      // Grok snakker
grok.verktoy = kjorevaer.verktoy;                          // Grok kan spørre
grok.vedKall = (navn, arg) => kjorevaer.kall(navn, arg);
```

xAI dokumenterer et stemmegrensesnitt over WebSocket med egne funksjoner: https://docs.x.ai/developers/model-capabilities/audio/voice-agent

Det som mangler for å bruke det:

1. En xAI-konto med egen nøkkel. Nøkkelen skal aldri ligge i denne koden eller i nettleseren.
2. En liten server som lager korttidsnøkler til nettleseren.
3. Et valg på siden der brukeren slår på Grok, og får vite at lyd og turdata da sendes til xAI.

Dette gjelder ikke Grok som er innebygd i bilen. Vi har ikke funnet dokumentasjon på at den kan kobles til en nettside.

## Regler som må beholdes

- Varslene avgjøres av reglene i koden, ikke av en språkmodell. Grok formulerer og svarer, men skal ikke kunne slå av et varsel.
- Faller Grok ut, skal mobilens stemme ta over.
- Manglende data skal sies høyt. Det skal aldri se ut som «trygt».
- Si «ingen meldinger om stengt vei», ikke «veien er åpen».
- Grønt betyr bare at den merkede strekningen er passert.
- Enkeltulykker vises ikke. En strekning må ha minst fire personskadeulykker på en kilometer siste ti år, og klart flere enn trafikken tilsier.
- Tur, navn og posisjon skal ikke inn i koden. Turen kommer i lenken etter `#`, og lagres bare på mobilen.

## Filene

- `logikk.js` rute, tider og vær. `alarm.js` rød og grønn prikk, kjøreråd. `ulykker.js` ulykkesstrekninger. `vei.js` stengte veier. `pause.js` pauser. Disse er rene utregninger.
- `app.js` skjerm, kart, lyd, posisjon og simulering.
- `steder.json` toaletter og bemannede bensinstasjoner i Norge.
- `sw.js` gjør at siden åpner uten dekning. Øk versjonsnummeret (`?v=` og navnet i `sw.js`) ved hver endring.

## Kilder

Vær: MET Norge (Yr). Ulykker, trafikkmengde, toaletter og veimeldinger: Statens vegvesen. Kart og stedsnavn: Kartverket. Rute: OSRM. Bensinstasjoner: © OpenStreetMap-bidragsytere (ODbL).

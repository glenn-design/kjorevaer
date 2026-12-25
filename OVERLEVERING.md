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

Koblingen er bygget i `grok.js`:

- «Spør Grok» starter en samtale der Grok bruker verktøyene over. Den avsluttes etter 45 sekunder stillhet eller fem minutter.
- «La Grok lese opp varslene» bytter stemmen. Svarer ikke Grok innen seks sekunder, leser mobilen.
- Et varsel går alltid foran samtalen.

En egen, privat server holder xAI-nøkkelen, krever en tilgangskode og har tak per time og døgn. Adressen og koden kommer i den private lenken, aldri i denne koden.

Norsk står ikke på xAIs liste over støttede språk, så uttalen må høres før Grok får lese varslene.

Grok i Teslaen bruker en kobling (MCP) på den private serveren. Serveren regner ut turen selv med de samme reglene som siden: vær, ulykkesstrekninger, veimeldinger og pauser. Den trenger ikke mobilen.

Siden kan også være skjermen i bilen. Den kobles til med en kode som sjåføren sier til Grok, eller med en engangslenke Grok åpner i nettleseren. Da spør siden serveren hvert fjerde sekund hvilken tur som gjelder og hva som skal vises, og melder inn hvor langt bilen er kommet. Har nettleseren ikke posisjon, følger kartet det Grok vet, og sier fra om det.

Når et værvarsel starter, vises et bilde av føret over hele skjermen i sju sekunder. `bilder.js` velger bildet. Vind har ikke eget bilde, og vises som tekst på svart. Lav sol rett imot varsles høyst hver halvtime, ut fra klokka, retningen og skyene.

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

## Versjon 14 (25.12.2026)
- `vekt.js`: hva som er viktigst, store værskifter, og når siden starter turen selv (avreisetid, bilen kjører langs ruten, eller siden åpnes igjen underveis). «Stopp turen» overstyrer.
- `hendelser.js`: politiloggen (NLOD 2.0) kobles til ruten med kommune, veinummer og stedsnavn. `vei.js` kjenner nå ulykke, kolonne, hindring og føre.
- Serveren (`strom.mjs`, `/hendelser`) henter Vegvesenet hvert 45. sekund og politiet hvert 20. sekund, bare når noen spør. Uten server: Vegvesenet direkte hvert tiende minutt.
- `engelsk.js`: alt Grok sier høyt. Skjermen er på norsk. Valget ligger under «La Grok lese opp varslene».
- Robotstemmen brukes bare når Grok ikke er koblet til, eller som siste utvei ved fare.
- `status.js`: lampa øverst til høyre. Gul: liten feil. Oransje: noe viktig mangler. Rød: varsler virker ikke.
- Fast bokmerke for bilen: `/fast` på serveren. Lenken gir tilgang, så den skal ikke deles.
- Nye verktøy for boten: `meldVarsel` og `turlogg`.
- En nettside kan ikke åpne nettleseren i bilen eller legge seg foran bilens kart.

## Versjon 15 (25.12.2026)
- «Satellitt» på kartet: Sentinel-2 fra EOX, uten nøkkel. CC BY-NC-SA 4.0, bare ikke-kommersiell bruk, og kilden må vises på kartet. Skyfritt årsbilde fra 2025, ikke dagens føre. Grovt når man zoomer langt inn.
- Google: satellittfliser fra Map Tiles API er stengt for kunder i EØS. Maps JavaScript API kan være et alternativ, men krever nøkkel og betalingskort.

## Versjon 16 (25.12.2026)
- Fire nye bilder: ulykke (ulykkesutsatt strekning), mat (planlagt eller lang pause), stasjon (ukjent om det er åpent, eller tid for hvil) og drikke (kort pause, åpent). Toalett langs veien har fortsatt blå flate.
- Bildet ligger over tekstfeltet (`#bmotiv`), ikke bak det.

## Versjon 17 (25.12.2026)
- Kartet langs ruten lagres på forhånd (`fliser.js`), ca. 1700 biter og 150 MB. I bilen av seg selv, på mobilen med knappen «Lagre kartet». Framdriften står under statuslampen. Mangler noe, prøver siden igjen hvert 45. sekund.
- Automatisk zoom stopper på 13, så den aldri går dypere enn det som er lagret.

## Versjon 18 (25.12.2026)
- På mobilen avsluttes viktige varsler med en bønn til passasjeren om å åpne nettleseren i bilen. En nettside kan ikke åpne den selv, og kan ikke avbryte lyden i bilen.

## Versjon 19 (25.12.2026), etter feilprøve
- «Henter nå»-merkene ble lagret med turen. Ble siden lukket eller turen valgt på nytt midt i en henting, ble vær og ulykker aldri hentet igjen. Merkene fjernes nå når turen leses inn.
- Siden bytter ikke til neste planlagte tur mens dere kjører, selv om dere er mer enn tre timer forsinket.
- Er turene borte fra nettleseren i bilen, hentes de på nytt fra bokmerket.
- Skrifttypen lastes ved siden av, så siden starter selv om Google Fonts henger.

## Versjon 20 (25.12.2026)
- Beskjeder om at varslene ikke virker (`slag` = `vakt`) leses av mobilens stemme når Grok ikke svarer, for eksempel i en tunnel uten dekning.
- Kjører dere av ruten, sier siden høyt at varslene ikke virker, og sier fra når dere er tilbake.

## Versjon 21 (25.12.2026), på egen gren til Glenn har sagt ja
- **Briefing for den neste timen** (`brief.js`): åpnes ved start, når siden åpnes igjen underveis, etter fem minutters stans og når siden har vært skjult i over ti minutter. Knappen «Neste time» viser den igjen. Den bruker bare det appen alt har hentet, og sier hva som mangler. Rød fare lukker den. Starter turen inne i et rødt område, kommer den etter varselet, med det røde feltet øverst (versjon 22). Kan den ikke vises, kommer den gamle «Turen er i gang»-meldingen.
- **Valg: Grok bruker egne ord** (`egneord.js`), av som standard. Gjelder tidlige værbeskjeder og toalettpauser på engelsk. Grok sitt svar kontrolleres mot den faste teksten før det spilles; ellers leses den faste teksten.

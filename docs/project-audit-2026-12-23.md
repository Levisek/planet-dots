# Audit projektu 2026-12-23

Průchod kódem, texty a scénou (headless Chromium, SwiftShader). Navazuje na
`project-audit-2026-09-25.md`.

## Opraveno

### Měsíce se dívaly na planetu špatnou stranou

- K planetě mířila délka 90° západně místo středu přivrácené strany, u všech
  vázaných měsíců. Uranovy měsíce (dráha kolmo k ekliptice) natáčely k planetě
  skoro pól (Miranda šířka 83°), protože rotace počítala se svislou osou.
  Teď `moonOrientation.js`: délka 0 k planetě, pól kolmo k rovině dráhy.
- Osm map má uprostřed odvrácenou stranu (`mapCenterLon: 180`): Io, Europa,
  Ganymede, Callisto, Titan, Rhea, Iapetus, Mimas. Ověřeno podle kráterů
  a skvrn (Pele, Galileo Regio, Valhalla, Xanadu, Inktomi, Herschel).
- Phoebe, Nereid a Sinope vázané nejsou, Ceres, Vesta a Pallas se netočily
  vůbec. Všechny mají skutečnou periodu (`spinHours`).
- Změřeno v běžící aplikaci na všech 26 měsících: délka 0, šířka do 0,1°.

### Skutečné tvary

Phobos, Deimos, Hyperion, Phoebe, Proteus, Vesta a Pallas byly koule zvlněné
šumem. Teď tvarové modely ze sond a dalekohledů (README, Tvary malých těles).
Natočení Phobosu a Deimosu ověřené podle kráterů proti mapě povrchu.
Sinope, Pasiphae a Nereid zůstávají vymyšlené, model neexistuje.

### Scéna

- Kamera u blízkých měsíců stála uvnitř planety (Luna: 4 j. od středu Země
  s poloměrem 8,2) a planeta ležela přes záběr jako pruh. Teď se planeta
  v cestě rozplyne (`veilParent`).
- Velikost teček byla pevná v pixelech a seděla jen na okno vysoké ~745 px.
  Teď se počítá z výšky obrazu. Film o vzniku běží na jemných displejích
  v základním rozlišení, po něm se vrátí plné.
- Telefon na výšku: přehled ukazoval jen planety po Jupiter, teď celou
  soustavu (`overviewPose`). S omezeným pohybem se výchozí záběr nenastavil.
- STÍNY přepnuté v detailu rozsvítily ztlumená tělesa a druhý materiál zůstal
  ztlumený i po návratu do přehledu.
- Pás planetek v detailu kreslil šedé čtverce přes desítky pixelů.
- Popisek měsíce ležel přes jeho kotouč. Dráhy prosvítaly textem panelu,
  nápověda kláves ležela pod časovou lištou, Vesta a Pallas pod okrajem
  seznamu. Seznam těles jde ovládat z klávesnice.

### Údaje v textech

Hyperion (hmotnost 7× vedle), Rhea (prstence Cassini nepotvrdila), Pallas
(„skoro kolmo“ je 35°), Nereid (poloosa vydávaná za maximum), Luna (2,5 km
místo 2 500 km), Merkur (tři otočky na dva roky), Jupiter (skvrna sledovaná od
1831), gravitace Sinope a Pasiphae, rozměry Vesty, hmotnost Protea a Deimosu,
jména Uranových měsíců. Nový test hlídá, že gravitace odpovídá hmotnosti
a průměru.

### Film o vzniku

- Zarážka kamery z přehledu (2 500 j.) držela i ve filmu: záběr na Zemi stál
  třikrát dál, než měl (738), na Slunce při zážehu 1,6× (1 560).
- „Obři se stěhují“ a „Srážka s Theiou“ měly jen popisek. Teď je vidět obojí
  (etapy E a F ve `vznik-plan.md`).
- Po odfouknutí plynu zbudou u kamenných planet jednotlivá tělesa místo
  rozmazaných skvrn větších než planeta. Země doroste, než kamera odjede.
- Přepnutí měřítka uprostřed filmu nechalo prach ve starém měřítku.

### Druhý průchod (celý zdroják)

- Sluneční skvrna přes jinou skvrnu si zapamatovala ztmavený povrch a po
  zániku ho nechala tmavý natrvalo. Ustálené skvrny navíc každý snímek
  posílaly na grafiku 3 MB barev, teď jen při změně.
- Telefon: Merkur a další tělesa v detailu přetékaly přes šířku displeje
  (132 % → 74 %), popisek NEPTUN byl uříznutý. Po otočení displeje se přehled
  znovu přizpůsobí.
- Esc a křížek za příletu propadly, klik na opouštěné těleso taky. Přepnutí
  měřítka za příletu vracelo do přehledu starého měřítka.
- Pás planetek a tečky mizely, když byl střed soustavy mimo záběr.
- Vybraný měsíc v seznamu nebyl žlutý (barva natvrdo v kódu).
- Popisky ovládání času pro čtečky, české texty místo „Edu presety“,
  „Transit“, „real proporce“ a „VSOP87“.
- Osobní e-mail ve `scripts/download-textures.mjs` (repo je veřejné) nahradila
  proměnná `DOTS_KONTAKT`. V historii gitu zůstává.

### Testy

CI bylo červené od poloviny října: test měřil planety během filmu o vzniku,
kde ještě nevyrostly. Teď film přeskočí a zkontroluje ho zvlášť. Slunce
měřil bez zmenšení na 260 j. Výsledek 2026-12-23: 276 jednotkových
testů, 38 těles × 2 módy ve vizuálních a film, vše zelené.

## Zbývá

- Výkon na skutečné televizi a telefonu nezměřený, server nemá GPU pro
  prohlížeč.
- `src/formationTimeline.js` a jeho test nikdo nepoužívá (popisky staré
  verze filmu), dá se smazat.

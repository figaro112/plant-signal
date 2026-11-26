# PlantSignal — mobilná aplikácia a automatické zalievanie

**Aktualizácia: 26. novembra 2026 (dizajn 04).** Tím: Marek Hužvar, Matuš Plško a Richard Sič. ID projektu: `PRJ_999_ST010_ST012_ST024`.

![Základná jednotka, dizajn 04](../assets/product/base-unit.png)

## Čo chceme vyrobiť

Malú základnú jednotku, ktorá stojí vedľa bežného kvetináča a je prepojená s mobilnou aplikáciou. Systém bude sám dávkovať vodu podľa nastavených a overených podmienok. Pri bežnom zalievaní používateľ iba doplní vodu do nádržky.

V aplikácii bude profil rastliny s jej druhom, aktuálne merania, história a upozornenia. Používateľ pridá fotku a otázku; cez backend sa zavolá externé API a zobrazia sa možné príčiny problému a odporúčané kroky starostlivosti. Iné zásahy do starostlivosti zostávajú na človeku.

Na zariadení nie sú žiadne LED kontrolky. Stav a upozornenia budú v aplikácii; hladinu vody ukazuje okienko na prednej strane.

## Ako to má spolupracovať

- Kapacitný snímač vlhkosti pôdy a plavákový spínač v nádržke posielajú údaje do ESP32 DevKit.
- ESP32 cez relé zapína malé ponorné čerpadlo a vykonáva lokálne obmedzené zalievanie.
- Backend ukladá údaje, pripravuje notifikácie a sprostredkuje volania externého API.
- Mobilná aplikácia zobrazuje stav, druh rastliny, fotky, históriu a rady.

Zalievanie nebude závisieť od otvorenej aplikácie. Prázdna nádržka, neplatný snímač alebo prekročený limit dávky zastavia čerpanie. Rada z API nesmie sama prepnúť čerpadlo ani zmeniť limity.

## Fyzický prototyp

Vytlačená základná jednotka má na jednej strane priestor pre kúpenú nádržku (cca 1 l) s čerpadlom a plavákom a za priečkou oddelený priestor pre elektroniku. Veko s viečkom na dolievanie uzatvára obe časti. Do kvetináča vedie iba silikónová hadička a kábel snímača; na snímači je vytlačená krytka, ktorá chráni jeho elektroniku a drží koniec hadičky. Štyri diely sú v [models/](../models/README.md) a generuje ich jeden Python skript; rozmery nádržky a snímača sú zatiaľ odhad a po kúpe ich premeriame.

Súčiastky sú vybraté (jedna objednávka, bez spájkovania): [zoznam, zapojenie a postup](ELECTRONICS.en.md). Teplotu v tejto verzii nemeriame; snímač DHT22 alebo DS18B20 sa dá doplniť neskôr.

## Postup

1. Objednáme súčiastky, kúpime a zmeriame nádržku a snímač, upravíme CAD a vytlačíme diely.
2. Rozchodíme ESP32, snímač vlhkosti a plavák na breadboarde a snímač nakalibrujeme.
3. Zmeriame prietok čerpadla a odladíme dávkovanie, prestávky, zastavenie pri nedostatku vody a to, že voda po vypnutí ďalej netečie (sifón).
4. Pošleme údaje cez Wi-Fi a zobrazíme ich spolu s profilom rastliny.
5. Doplníme backend, históriu, notifikácie a volanie API s fotkami a otázkami; otestujeme aj výpadky a zdokumentujeme výsledky.

Máme aj [päť prvých screenov a klikateľný návrh aplikácie](DESIGN_PREVIEW.en.md). Údaje sú ukážkové; mobilný backend, API ani reálne zalievanie nie sú pripojené. Otvorené ostáva, ako sa údaje dostanú do telefónu (webstránka na ESP32, IoT platforma alebo vlastná aplikácia), mobilný framework, poskytovateľ API, hosting, termíny a rozdelenie úloh. Osobné profily a ST čísla doplnia členovia.

[Projektový dashboard](../content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/index.md) · [Architektúra](ARCHITECTURE.en.md) · [Elektronika](ELECTRONICS.en.md) · [3D modely](../models/README.md)

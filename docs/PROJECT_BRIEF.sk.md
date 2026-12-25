# PlantSignal — stručný opis projektu

**Aktualizované 15. decembra 2026.** Tím: Marek Hužvar, Matuš Plško a Richard Sič. ID projektu: `PRJ_999_ST010_ST012_ST024`.

![Základná jednotka, dizajn 05](../assets/product/jar-unit.png)

## Myšlienka

Na zalievanie rastlín sa ľahko zabudne. PlantSignal je malá jednotka, ktorá stojí vedľa bežného kvetináča, meria vlhkosť pôdy a rastlinu sama zaleje. Používateľ iba občas doplní vodu do nádržky.

Všetko ostatné má v mobilnej aplikácii: stav rastliny, nastavenie zalievania, históriu a upozornenia. Keď sa rastline nedarí, odfotí ju, položí otázku a dostane odporúčanie, čo s ňou.

## Z čoho sa projekt skladá

| Časť | Na čo slúži |
|---|---|
| **Základná jednotka** | Kúpená priehľadná dóza s dreveným vekom (0,85 l) ako nádržka s čerpadlom a plavákovým spínačom. Na nej dva 3D tlačené diely: spodný krúžok, ktorý sa zasunie do hrdla dózy a nesie krabičku s elektronikou vedľa dózy, a vrchný kryt priskrutkovaný štyrmi skrutkami. Káble prechádzajú cez vodotesné vývodky |
| **Elektronika** | ESP32, snímač vlhkosti pôdy, plavákový spínač, relé a čerpadlo. Do kvetináča vedie iba hadička a kábel snímača |
| **Firmvér v ESP32** | Sám rozhoduje o zalievaní a stráži limity. Funguje aj bez internetu |
| **Server** | MQTT broker (Mosquitto), backend (Node.js) a databáza (PostgreSQL). Ukladá údaje a spája jednotku s aplikáciou |
| **Mobilná aplikácia** | Zoznam kvetináčov, zalievanie, štatistiky, upozornenia, zdieľanie kvetináča a asistent starostlivosti |

## Ako to funguje

1. Používateľ naskenuje QR kód na jednotke a cez Bluetooth jej pošle údaje o Wi-Fi.
2. V aplikácii vyberie režim zalievania: **automatický** (podľa vlhkosti), **podľa rozvrhu** alebo **manuálny**.
3. ESP32 meria vlhkosť a v správnom čase pustí malú dávku vody.
4. Údaje posiela na server a aplikácia ich zobrazí.

Čerpadlo sa nespustí, keď je nádržka prázdna, snímač nefunguje alebo sa dosiahol denný limit. Odporúčanie z asistenta nikdy samo nespustí čerpadlo.

## Ako ho vytvárame

| Krok | Stav |
|---|---|
| 1. Návrh jednotky (3D model) a aplikácie (klikateľný prototyp) | ✅ Hotové |
| 2. Nákup súčiastok a test každej z nich na breadboarde | ✅ Hotové |
| 3. Server: databáza, MQTT broker a backend | ✅ Beží lokálne na PC |
| 4. Firmvér so zalievaním | 🔧 Napísaný, zatiaľ so simulovanými snímačmi |
| 5. Prepojenie firmvéru so skutočnými snímačmi a čerpadlom, meranie prietoku | ⏳ Nasleduje |
| 6. Kúpa a zmeranie dózy, úprava modelu a 3D tlač (dizajn 05, 15. 12.) | 🔧 Dóza vybraná, model hotový, čaká na zmeranie a tlač |
| 7. Mobilná aplikácia, notifikácie a asistent starostlivosti | ⏳ Čaká |
| 8. Verejný server, test celého systému a prezentácia | ⏳ Čaká |

Ešte treba vybrať technológiu mobilnej aplikácie, poskytovateľa API pre asistenta a hosting.

## Viac informácií

[Architektúra](ARCHITECTURE.en.md) · [Elektronika a zapojenie](ELECTRONICS.en.md) · [Testy hardvéru](HARDWARE_BENCH_TESTS.en.md) · [Dizajn aplikácie](APP_DESIGN.en.md) · [Server](SERVER_SETUP.en.md) · [3D modely](../models/README.md) · [História zmien](SCOPE_CHANGELOG.en.md) · [Projektový dashboard](../content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/index.md)

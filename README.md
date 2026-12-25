# PlantSignal 🌱 — STHDF 2026–2027

**Mobile-connected plant care with sensor readings, photo-based guidance and automatic watering.**

**Design 05 — printed ring on a bought jar beside the pot · parts delivered and bench-tested · status 15 December 2026.**

![PlantSignal design 05 jar unit](assets/product/jar-unit.png)

*Render of the actual CAD. [CAD, STL and GLB downloads](models/README.md) · [Electronics, wiring and shopping list](docs/ELECTRONICS.en.md).*

## App screens — design 02 (multiple pots, final · 7 December 2026)

![PlantSignal app design 02](assets/app/app-screens-v2.png)

Main screens: **My pots, pot overview, watering mode, statistics, alerts**, a four-step **add-a-pot flow** (scan the QR sticker → Wi-Fi over Bluetooth → plant details → watering mode), the **care assistant**, **settings** with a **user account page** (profile, change password), and **sharing a pot** that already has an owner (request → owner approves in Alerts). Each pot has one of three watering modes: *Automatic* (soil sensor), *Schedule* (optionally skipped above a set moisture) or *Manual*. The [clickable HTML prototype](prototypes/app/index.html) supports navigation, mode changes with simulated device confirmation, *Water now*, week/month statistics, adding and sharing a pot and the account page. [Screens, instructions and verification](docs/APP_DESIGN.en.md). All data and advice are illustrative; the HTML prototype itself is not connected to the hardware, the backend or a provider API. The first single-plant designs are kept as [app-screens-v1.png](assets/app/app-screens-v1.png).

**Team:** Marek Hužvar · Matuš Plško · Richard Sič  
**Project ID:** `PRJ_999_ST010_ST012_ST024`  
**Status (15 December 2026):**

| Part | State |
|---|---|
| Electronics | Ordered and delivered. The ESP32, soil sensor, float switch, and relay with pump each work on the breadboard, [tested one at a time](docs/HARDWARE_BENCH_TESTS.en.md); not yet tested together |
| Watering control | Being implemented. The modes and safety limits are written in the [firmware](firmware/plantsignal/README.md), which still uses simulated sensors and an LED instead of the pump |
| Backend | [Built for local development](server/backend/README.md): accounts, pots, watering, sharing, alerts, live updates. No public server, push notifications or care assistant yet |
| Mobile app | Clickable design prototype only |
| Base unit | Design 05: a bought 0.85 L jar with three printed parts (lower ring with electronics box, upper cover, sensor cap). CAD done; sizes wait for the measured jar and sensor. [Why the design changed](docs/SCOPE_CHANGELOG.en.md) |

**Repository:** [figaro112/plant-signal](https://github.com/figaro112/plant-signal), public at the last GitHub verification.

This repository follows the [official STHDF class template](https://github.com/06-STH-Projects/2026_sthdf_class_template) referenced by [K000119 — class repository setup](https://knifes.systemthinking.sk/sk/knifes/K000119-klon-triedneho-repozitara/). PlantSignal's own history is retained; CAD has evolved into design 05, and earlier designs are kept in Git history. Upstream Git history is not imported.

**[English project dashboard →](content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/index.md)** · **[Slovenský rozcestník →](content/docs/sk/sthdf/PRJ_999_ST010_ST012_ST024/index.md)** · **[Slovenské zhrnutie →](docs/PROJECT_BRIEF.sk.md)**

## Seven required sections

| # | Deliverable | Current state |
|---|---|---|
| 01 | [About Me](content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/students/about-me/index.md) | Three member profiles with ST IDs; personal details pending |
| 02 | [Knowledge Contribution](content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/students/knowledge-contribution/index.md) | Two local KNIFE drafts |
| 03 | [Project Summary](content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/students/project-summary/index.md) | Scope, team, proposed milestones and risks |
| 04 | [Project Outcomes](content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/students/project-outcomes/index.md) | Tested hardware parts, firmware, backend, CAD and app design; limits stated |
| 05 | [Pitch Presentation](content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/students/pitch-presentation/index.md) | Draft outline; no completed slide deck |
| 06 | [Final Presentation](content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/students/final-presentation/index.md) | Not started |
| 07 | [Reflexia / Reflection](content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/students/reflexia/index.md) | Prompts for each member; not started |

## Project work and physical concept

- [7Ds — management and learning](content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/projects/7ds/index.md)
- [SDLC — technical lifecycle](content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/projects/sdlc/index.md)
- [Q12 — product and value perspectives](content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/projects/q12/index.md)
- [Full concept and component list](docs/CONCEPT.en.md)
- [Design 05 3D model and STL downloads](models/README.md)
- [Electronics, wiring and shopping list](docs/ELECTRONICS.en.md)
- [Interactive 3D viewer](prototypes/model/index.html) · [App design](docs/APP_DESIGN.en.md)
- [GLB jar unit](models/jar-unit.glb) · [Parametric CAD script](models/build_model.py)

The target system is a base unit that stands next to any plant pot, linked to a mobile app. It is a bought 0.85 L jar with a wooden lid that holds the water, pump and float switch; a printed lower ring plugs into the jar mouth and carries the electronics box beside the jar, and a printed cover screws onto it. Cables reach the electronics only through cable glands. Only a hose and the soil-sensor cable go into the pot, side by side, where a printed sensor cap holds the hose end. The device automatically doses water; the normal watering task for the owner is refilling the tank. The app stores a plant species/type profile, readings and history, sends notifications and accepts photos/questions for care guidance through an external API. There are no status LEDs; the clear jar shows the water level.

Prototype hardware: an ESP32 DevKit V1 (Wi-Fi), a capacitive soil-moisture sensor, an M8 float switch for low water, and a 3–5 V pump switched by a 5 V relay, all powered from one USB charger and wired on a breadboard without soldering. The backend (Node.js, PostgreSQL) holds the data and will hold push and provider credentials. Watering is controlled locally with calibrated limits, independently of an open phone app or the photo service. Temperature sensing is not part of this build. Data path decided (30 November 2026): each base unit talks MQTT over TLS to a self-hosted Mosquitto broker, which runs on the same server as the backend; the app talks HTTPS + WebSocket to the backend; Bluetooth is used only to set up Wi-Fi. The app will use React Native (Expo) and TypeScript, Android first ([plan](docs/APP_PLAN.en.md)). Hosting, providers and dose parameters are still open.

- [System architecture: MQTT topics, message flows, pairing](docs/ARCHITECTURE.en.md)

![PlantSignal components](assets/architecture/components.png)

- [Watering control and planned tests](docs/WATERING_CONTROL.en.md)
- [Bench test log](docs/HARDWARE_BENCH_TESTS.en.md) · [Firmware](firmware/plantsignal/README.md)
- [Server setup](docs/SERVER_SETUP.en.md) · [Backend](server/backend/README.md)
- [Scope change record](docs/SCOPE_CHANGELOG.en.md)

## KNIFE contributions

- [K-LOCAL-001 — preparing a measurable 3D pot concept](content/docs/en/knifes/K-LOCAL-001-PlantSignal-3D-Concept/index.md)
- [K-LOCAL-002 — adapting an existing project to STHDF](content/docs/en/knifes/K-LOCAL-002-STHDF-Repository-Setup/index.md)

These are repository-local draft identifiers, not allocated global KNIFE numbers. They do not cover the hardware bench tests, and no completed personal contribution is claimed. The original [simple KNIFE template](knives/TEMPLATE.md) is retained for reference.

## Repository layout

```text
content/docs/en/sthdf/PRJ_999_ST010_ST012_ST024/
  index.md              Project dashboard
  students/             Seven sections and member profiles
  projects/7ds/         Management and learning
  projects/sdlc/        Nine-stage technical lifecycle
  projects/q12/         Product and value perspectives
content/docs/en/knifes/ Two local project KNIFEs and upstream reference index
content/docs/sk/sthdf/  Slovak entry point
core/                  Official tools and source templates
config/plant-signal/   Project-specific metadata and generator settings
publishing/docusaurus/ Optional documentation renderer
models/                Design 05 CAD script, three STL parts, GLB files, mesh report
assets/                CAD renders and app screens
prototypes/            Clickable app prototype, 3D viewer and bench-test sketches
app/                   Mobile app (not started)
firmware/              ESP32 base unit firmware
server/                Backend, database and MQTT broker (Docker Compose)
docs/                  Concept, electronics, architecture, Slovak brief, records
```

Imported examples are reference material, not team achievements. Unstarted project sections are explicitly marked as planning placeholders.

## Checks and optional documentation preview

```sh
python tools/check-plant-signal.py
python tools/prepare-plant-signal-site.py
cd publishing/docusaurus
npm ci
npm run build -- --config docusaurus.plant-signal.config.ts
```

The optional configuration renders only this project's documentation and does not deploy a website. Upstream generator instructions are retained in [STHDF_TEMPLATE_README.md](docs/STHDF_TEMPLATE_README.md); its original relative links refer to the upstream repository.

## Next steps

1. Complete personal profiles, agree responsibilities and review project scope.
2. Finish watering control: run the firmware on the ESP32, replace the simulated sensors and LED with the real parts, measure the pump flow and make the [float switch fail-safe](docs/WATERING_CONTROL.en.md#known-risk-broken-float-switch-wire).
3. Order the [design 05 parts](docs/ELECTRONICS.en.md#new-parts-for-design-05-second-order-about-250), measure the jar, its lid and the sensor, update `models/build_model.py` and print the three parts.
4. Build the [mobile app](docs/APP_PLAN.en.md), choose the plant-care API provider, and move Mosquitto + backend to a public server ([architecture](docs/ARCHITECTURE.en.md)).
5. Test the whole system; add real evidence and personal reflections as work progresses.
6. Share the repository link as instructed. The teacher handles class-dashboard integration; this repository does not push to the template or class repository.

No mobile app or external API integration is included yet. GitHub currently reports the repository as public; this migration did not change its visibility. No separate website is published. The source can be cloned with:

```sh
git clone https://github.com/figaro112/plant-signal.git
```

## Provenance

Imported template snapshot: `d30dd1dfe166e97d95ad7ffca26d84ca73fa2b64`. See [migration notes](docs/TEMPLATE_MIGRATION.md). Upstream code retains its [MIT license](LICENSE); documentation attribution is retained with [LICENSE-DOCS](LICENSE-DOCS). The original FM-Core remains unchanged, with separate project metadata settings.

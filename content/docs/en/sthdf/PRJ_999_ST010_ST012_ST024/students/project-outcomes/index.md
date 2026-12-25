---
# 🧩 Versioning – systém dopĺňa automaticky
fm_version: "1.0.1"

# Dátum buildu – generuje skript
fm_build: "2026-10-19T12:19:51.049819+00:00"

# Poznámka k verzii – voliteľné
fm_version_comment: ""


# 🆔 IDENTITY --------------------------------------------------------

# ID generuje CLI / skript

# Unikátne UUID – generuje skript
guid: "741f3a71-c44e-4ccf-8964-a50c97208da9"


# 🧭 CONTEXT ---------------------------------------------------------

# DAO / doména (knife, sdlc, q12, 7ds...) dopĺňa skript
dao: "sthdf"

# Názov zápisu – dopĺňa používateľ
title: "Project Outcomes"

# Krátky popis – dopĺňa používateľ (voliteľné)
description: "PlantSignal: automatic plant watering with an ESP32 base unit, a server and a mobile app; parts bench-tested, integration in progress."


# 👥 AUTHORSHIP ------------------------------------------------------

# Hlavný autor – z globálneho configu
author: "Marek Hužvar; Matuš Plško; Richard Sič"

# Zoznam autorov – generuje skript
authors:
  - "Marek Hužvar"
  - "Matuš Plško"
  - "Richard Sič"


# 🗂 CLASSIFICATION ---------------------------------------------------

# Nadradená kategória – môže doplniť používateľ
category: ""

# Typ dokumentu (guide, case, tutorial...) – používateľ (voliteľné)
type: ""

# Priorita (low/medium/high) – voliteľné
priority: ""

# Tagy – odporúča sa 2–6 tagov.
# Typy tagov:
#   - rámce: knife, 7ds, sdlc, q12
#   - účel: tutorial, guide, pattern, case-study
#   - téma: git, backup, ai, communication
#   - úroveň: beginner, intermediate, advanced
tags: []


# 🌍 LOCALIZATION -----------------------------------------------------

# Jazyk dokumentu – doplní skript podľa štruktúry
locale: "en"


# 🕒 LIFECYCLE --------------------------------------------------------

# Dátum vytvorenia – generuje skript
created: "2026-10-19 14:19"

# Dátum poslednej úpravy – dopĺňa človek
modified: "2026-12-08"

# Stav dokumentu – default "backlog"
status: "inprogress"

# Viditeľnosť – default "public"
privacy: "public"


# ⚖ INTELLECTUAL PROPERTY -------------------------------------------

# Držiteľ práv k obsahu – dopĺňa skript
rights_holder_content: "Marek Hužvar; Matuš Plško; Richard Sič"

# Systémový vlastník práv
rights_holder_system: "CAA / KNIFE / LetItGrow"

# Licencia
license: "CC-BY-4.0"

# Disclaimer
disclaimer: "Use at your own risk. Methods provided as-is; participation is voluntary and context-aware."

# Copyright
copyright: "© 2026 Marek Hužvar; Matuš Plško; Richard Sič"


# 🔗 ORIGIN / PROVENANCE ---------------------------------------------

# Repozitár pôvodu
origin_repo: "06-STH-Projects/2026_sthdf_class_template"

# URL pôvodného repozitára
origin_repo_url: "https://github.com/06-STH-Projects/2026_sthdf_class_template"

# Commit pôvodu
origin_commit: "d30dd1dfe166e97d95ad7ffca26d84ca73fa2b64"

# Branch pôvodu
origin_branch: ""

# Systém pôvodu (CAA/KNIFE/STHDF…)
origin_system: "STHDF"

# Pôvodný autor
origin_author: "Roman Kazička / STHDF template contributors"

# Importovaný zdroj
origin_imported_from: ""

# Dátum importu
origin_import_date: "2026-10-19"


# 🧱 RESERVED ---------------------------------------------------------

fm_reserved1: ""
fm_reserved2: ""
---

# Project Outcomes — current design evidence

**Status on 8 December 2026.**

| Output | Evidence | Limits |
|---|---|---|
| Tested hardware parts | [Four bench tests passed](../../../../../../../docs/HARDWARE_BENCH_TESTS.en.md) · [breadboard layout](../../../../../../../assets/electronics/breadboard.png) | Tested one at a time; pump flow not measured |
| Sensor calibration | Dry ≈ 3090, wet ≈ 900 raw | In air and water, not in real soil |
| Firmware 0.2.0 | [Source and description](../../../../../../../firmware/plantsignal/README.md) | Simulated sensors, LED instead of the pump; not yet run on the board |
| Backend, database and MQTT broker | [API with examples](../../../../../../../docs/SERVER_SETUP.en.md) · [test results](../../projects/sdlc/05-Testing/test-results.md) | Runs locally; no push, care assistant or HTTPS |
| System architecture | [Description and diagrams](../../../../../../../docs/ARCHITECTURE.en.md) | Public server not deployed |
| Base unit CAD (design 05) | [Three parts and source](../../../../../../../models/README.md) · [3D viewer](../../../../../../../prototypes/model/index.html) · [why it changed](../../../../../../../docs/SCOPE_CHANGELOG.en.md) | Not printed; jar and sensor sizes are placeholders |
| App design | [Screens](../../../../../../../docs/APP_DESIGN.en.md) · [clickable prototype](../../../../../../../prototypes/app/index.html) | Sample data; no real mobile app |

![App screens](../../../../../../../assets/app/app-screens-v2.png)

**Not available yet:** automatic watering with the real pump, a printed and assembled device, the mobile app, push notifications and photo advice. Photos of the hardware should be added.

[Deliverables](../index.md)

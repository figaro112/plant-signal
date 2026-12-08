---
# 🧩 Versioning – systém dopĺňa automaticky
fm_version: "1.0.1"

# Dátum buildu – generuje skript
fm_build: "2026-10-19T12:19:50.971435+00:00"

# Poznámka k verzii – voliteľné
fm_version_comment: ""


# 🆔 IDENTITY --------------------------------------------------------

# ID generuje CLI / skript
id: "PRJ_999_ST010_ST012_ST024"

# Unikátne UUID – generuje skript
guid: "5c369feb-8976-4cbb-9257-3d2ee6206adb"


# 🧭 CONTEXT ---------------------------------------------------------

# DAO / doména (knife, sdlc, q12, 7ds...) dopĺňa skript
dao: "sthdf"

# Názov zápisu – dopĺňa používateľ
title: "PlantSignal — STHDF project dashboard"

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

# PlantSignal — STHDF project dashboard

**Status on 8 December 2026.** Project ID: `PRJ_999_ST010_ST012_ST024`. Team: Marek Hužvar · Matuš Plško · Richard Sič.

![Design 04 base unit](../../../../../assets/product/base-unit.png)

PlantSignal is a small base unit that stands beside any plant pot and waters the plant automatically. The owner only refills the tank. A mobile app will show readings, history and alerts, change the watering settings and answer questions about the plant with the help of a photo.

## Current state

| Part | State |
|---|---|
| Electronics | Delivered; each part works separately on the breadboard |
| Firmware | Written, still with simulated sensors and an LED instead of the pump |
| Server | Backend, database and MQTT broker run locally; tests pass |
| Base unit | CAD ready, not printed |
| Mobile app | Clickable design with sample data |
| Push notifications, care assistant | Not built |

## Seven required deliverables

1. [About Me](students/about-me/index.md) — team identified; personal profiles pending.
2. [Knowledge Contribution](students/knowledge-contribution/index.md) — two local KNIFE drafts.
3. [Project Summary](students/project-summary/index.md) — scope, milestones and risks.
4. [Project Outcomes](students/project-outcomes/index.md) — tested hardware parts, firmware, backend and designs.
5. [Pitch Presentation](students/pitch-presentation/index.md) — outline.
6. [Final Presentation](students/final-presentation/index.md) — not started.
7. [Reflexia](students/reflexia/index.md) — to be written by each member.

## Project documents

- [7Ds / SDLC / Q12](projects/index.md)
- [Concept](../../../../../docs/CONCEPT.en.md) · [Slovak summary](../../../../../docs/PROJECT_BRIEF.sk.md)
- [Architecture](../../../../../docs/ARCHITECTURE.en.md) · [Server setup and API](../../../../../docs/SERVER_SETUP.en.md)
- [Electronics and wiring](../../../../../docs/ELECTRONICS.en.md) · [Hardware bench tests](../../../../../docs/HARDWARE_BENCH_TESTS.en.md)
- [Watering control](../../../../../docs/WATERING_CONTROL.en.md) · [Firmware](../../../../../firmware/plantsignal/README.md)
- [App design](../../../../../docs/APP_DESIGN.en.md) · [3D models](../../../../../models/README.md)
- [Scope change record](../../../../../docs/SCOPE_CHANGELOG.en.md)

The teacher handles the import into the class dashboard.

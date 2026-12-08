---
# 🧩 Versioning – systém dopĺňa automaticky
fm_version: "1.0.1"

# Dátum buildu – generuje skript
fm_build: "2026-10-19T12:19:51.050809+00:00"

# Poznámka k verzii – voliteľné
fm_version_comment: ""


# 🆔 IDENTITY --------------------------------------------------------

# ID generuje CLI / skript

# Unikátne UUID – generuje skript
guid: "752b0fe2-b1ce-4d13-8b90-4bb3b3d1d283"


# 🧭 CONTEXT ---------------------------------------------------------

# DAO / doména (knife, sdlc, q12, 7ds...) dopĺňa skript
dao: "sthdf"

# Názov zápisu – dopĺňa používateľ
title: "Project Summary — PlantSignal"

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

# Project Summary — PlantSignal

## Identification and team

Project ID: `PRJ_999_ST010_ST012_ST024`. Course: STHDF 2026–2027. Repository: https://github.com/figaro112/plant-signal. Team: Marek Hužvar (ST024), Matuš Plško (ST010) and Richard Sič (ST012).

## Motivation and goal

It is easy to forget to water a plant. The goal is a device that waters it automatically, so that the owner only refills the tank, and an app that shows how the plant is doing.

## Solution

- A printed base unit beside any pot: tank, pump and float switch on one side, electronics on the other.
- A soil sensor and three watering modes: automatic, schedule and manual.
- Safety limits inside the device. Watering does not need the internet.
- A mobile app with several pots, statistics, alerts and sharing.
- Photos and questions answered through an external plant-care API.

## Architecture

The ESP32 talks over MQTT to our own server (Mosquitto, Node.js backend, PostgreSQL). The app will talk to the backend over HTTPS and WebSocket. Bluetooth is used only to set up Wi-Fi.

![PlantSignal components](../../../../../../../assets/architecture/components.png)

[Architecture](../../../../../../../docs/ARCHITECTURE.en.md) · [Electronics](../../../../../../../docs/ELECTRONICS.en.md) · [Watering control](../../../../../../../docs/WATERING_CONTROL.en.md) · [App design](../../../../../../../docs/APP_DESIGN.en.md)

## Suggested workstreams — not confirmed assignments

| Member | Proposed focus |
|---|---|
| Marek Hužvar | Mechanical CAD, tank/tubing layout and physical integration |
| Matuš Plško | Controller, sensors, pump relay and device communications |
| Richard Sič | Mobile/backend integration, notifications and plant-care API |

Everyone shares integration, measurements and documentation.

## Milestones

| Milestone | Done | Remaining | State |
|---|---|---|---|
| M1 — scope and parts | Parts chosen, delivered and tested separately; server technology decided | Measure the tank and sensor, print the base unit | In progress |
| M2 — connected readings | Wi-Fi setup tested; firmware and backend written | Real sensor readings from the base unit firmware on the server | In progress |
| M3 — safe watering | Modes and limits written in the firmware | Real pump, flow calibration, low-tank and fault tests | In progress |
| M4 — app and services | App design; backend with history, alerts and sharing | Mobile app, push notifications, photo advice | In progress |
| M5 — complete prototype | — | Assembly, full test and demonstration | Not started |

Dates for the remaining milestones are not set.

## How we will know it works

- Readings are calibrated in real soil.
- A dry plant gets one measured dose.
- An empty tank or a disconnected float switch stops the pump.
- The user sees the history and gets an alert.
- The care assistant answers, or clearly says it is unavailable.

We have not tested market demand or whether the advice saves plants.

## Risks

The main ones are a broken float-switch wire, siphoning and leaks, the wrong moisture threshold, parts that don't fit, and too little time for the mobile app. [Full risk table](../../projects/7ds/01.D1-Management/04.Decisions/04.Risks/index.md).

## Next step

Run the firmware on the ESP32 against the local server, then replace the simulated sensors and LED with the real parts. [Roadmap](../../projects/7ds/01.D1-Management/03.Plans-Roadmaps/index.md)

[Deliverables](../index.md)

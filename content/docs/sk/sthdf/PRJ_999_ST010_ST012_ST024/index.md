---
# 🧩 Versioning – systém dopĺňa automaticky
fm_version: "1.0.1"

# Dátum buildu – generuje skript
fm_build: "2026-10-19T12:19:51.052809+00:00"

# Poznámka k verzii – voliteľné
fm_version_comment: ""


# 🆔 IDENTITY --------------------------------------------------------

# ID generuje CLI / skript

# Unikátne UUID – generuje skript
guid: "1d0417b3-e53e-43aa-890e-c1e4a47bfece"


# 🧭 CONTEXT ---------------------------------------------------------

# DAO / doména (knife, sdlc, q12, 7ds...) dopĺňa skript
dao: "sthdf"

# Názov zápisu – dopĺňa používateľ
title: "PlantSignal — slovenský rozcestník"

# Krátky popis – dopĺňa používateľ (voliteľné)
description: "PlantSignal design 04: mobile plant care, connected sensors and automatic watering from a base unit beside the pot; not implemented."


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
locale: "sk"


# 🕒 LIFECYCLE --------------------------------------------------------

# Dátum vytvorenia – generuje skript
created: "2026-10-19 14:19"

# Dátum poslednej úpravy – dopĺňa človek
modified: "2026-10-26"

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

# PlantSignal — slovenský rozcestník

**Aktívny dizajn 04, 26. novembra 2026.** Marek Hužvar, Matuš Plško a Richard Sič. ID projektu: `PRJ_999_ST010_ST012_ST024`.

Vyvíjať chceme mobilnú aplikáciu pre rastlinu so senzormi, profilom druhu rastliny, upozorneniami, fotkami a radami cez externé API. Rastlinu v bežnom kvetináči bude automaticky zalievať základná jednotka s nádržkou, ktorá stojí vedľa neho; používateľ iba dopĺňa vodu. Zariadenie nemá LED kontrolky.

Máme návrh a aktualizované digitálne 3D diely, nie fungujúcu aplikáciu ani zalievanie. Súčiastky sú vybrané (ESP32, snímač vlhkosti, plavák, čerpadlo, relé), zatiaľ neobjednané. Spôsob prenosu dát do telefónu, mobilný framework, poskytovateľ API a parametre dávkovania ešte nie sú vybrané.

- [Anglický projektový dashboard](../../../en/sthdf/PRJ_999_ST010_ST012_ST024/index.md)
- [Slovenské zhrnutie](../../../../../docs/PROJECT_BRIEF.sk.md)
- [Podrobný koncept](../../../../../docs/CONCEPT.en.md)
- [Elektronika a zoznam súčiastok](../../../../../docs/ELECTRONICS.en.md)
- [3D modely](../../../../../models/README.md)

Osobné profily a reflexie doplnia členovia; triedny import rieši vyučujúci.

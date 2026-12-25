---
# 🧩 Versioning – systém dopĺňa automaticky
fm_version: "1.0.1"

# Dátum buildu – generuje skript
fm_build: "2026-10-19T12:19:51.051809+00:00"

# Poznámka k verzii – voliteľné
fm_version_comment: ""


# 🆔 IDENTITY --------------------------------------------------------

# ID generuje CLI / skript
id: "K-LOCAL-001"

# Unikátne UUID – generuje skript
guid: "1c83d56a-f2cc-4b42-97b5-bb0787de16dc"


# 🧭 CONTEXT ---------------------------------------------------------

# DAO / doména (knife, sdlc, q12, 7ds...) dopĺňa skript
dao: "knife"

# Názov zápisu – dopĺňa používateľ
title: "Preparing a measurable 3D pot concept"

# Krátky popis – dopĺňa používateľ (voliteľné)
description: "PlantSignal student project: concept and documentation; physical verification pending."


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

# Preparing a measurable 3D pot concept — design 05

**K-LOCAL-001, repository-local draft.** Updated 15 December 2026. No allocated global course number, physical fit test or working device is claimed.

## Purpose

Turn a product idea into printable parts that can be refitted quickly once the real bought components are measured.

## Principle

Design around the parts you buy, not the other way round. Keep every size that depends on a bought part (jar, wooden lid, soil sensor, hose, float switch, cable glands) in one parameter block, generate all parts from one script, and check each export automatically. Keep reference objects (jar, pump, electronics, pot) separate from the parts you print.

The designs also follow a build-risk rule: print only what a bought part cannot do. The integrated planter (design 03) needed about 40 h of printing with supports and put water and electronics in one enclosure, so design 04 moved the tank and electronics into a base unit beside the pot. Design 04 still printed a 440 g shell around the tank (13–21 h), so design 05 uses a bought jar as the tank and prints only a ring on its mouth and a small electronics box (about 230–260 g). The [scope change record](../../../../../docs/SCOPE_CHANGELOG.en.md) lists each step and why.

## Application and quick guide

1. Read the [model guide](../../../../../models/README.md) and open the [3D viewer](../../../../../prototypes/model/index.html).
2. Buy the jar and sensor; measure them and the wooden lid.
3. Edit `JAR` (body, mouth and lid sizes), `PARAMS` (seal gap, gallery and lid-seat heights, box size and walls, hose, gland and float holes, screws) and `SENSOR` (board size, component heights, clearance, hose offset) in [build_model.py](../../../../../models/build_model.py).
4. Run `python build_model.py`; it rebuilds the three STL files, the GLB files and `mesh-report.json`, and stops if any part is not a closed single solid.
5. Print the sensor cap or a thin test slice of the ring first to check the fit in the jar mouth before the long print of the lower ring.

## Detailed article and observed digital results

The jar unit envelope is about 164 × 119 × 160 mm for a placeholder 100 × 100 × 123 mm jar body (label size 10 × 10 × 13.5 cm with the lid). The script exports the lower ring (plug, lid seat, cable gallery, hose port, vent, float arm, gland holes and the electronics box with its USB notch), the upper cover (a flat plate with a skirt: lid frame and box top) and the sensor cap. All three print upside down; only the float tab needs a small support. There are no status LEDs; the jar is clear.

Rerunning the script reproduced the STL files byte-for-byte, and each part reloaded as a closed, positive-volume single solid. The GLB files loaded in the WebGL viewer in all three modes. See [the mesh report](../../../../../models/mesh-report.json).

## Tips and notes

Sizes in the script are typical values, not measurements. Print clearance (0.3 mm per side for the sensor cap, 1.5 mm per side for the seal strip) depends on the printer and the strip; adjust after a test print. Leak, siphon and fit behaviour require physical experiments.

## Value

The team can change the jar or sensor without redrawing anything, and anyone can regenerate the exact files that were reviewed.

## References

- [Model guide](../../../../../models/README.md)
- [Electronics and parts](../../../../../docs/ELECTRONICS.en.md)
- [Design and scope record](../../../../../docs/SCOPE_CHANGELOG.en.md)

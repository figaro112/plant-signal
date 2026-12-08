# PlantSignal — design 04 mechanical model

**26 November 2026.** A printed base unit (tank + electronics) that stands next to any plant pot, plus a sensor cap for the soil sensor in the pot. Four printable parts, generated from one Python script. Physical fit, printing and water operation remain untested.

![Design 04 base unit](../assets/product/base-unit.png)

## Parts

| Part | Size (mm) | Solid volume | What it does |
|---|---|---|---|
| [Base shell](stl/base-shell.stl) | 167.2 × 120.8 × 130.4 | 248.7 cm³ | Tank bay and, behind a wall, the electronics bay. Water-level window (front), vents, USB slot (back), cable notch in the wall above the water line |
| [Cover](stl/cover.stl) | 167.2 × 120.8 × 86.0 | 60.8 cm³ | Closes both bays. Refill opening, hose port (hose + float wires), soil-sensor cable port, vent; a hanger holds the M8 float switch near the tank bottom |
| [Refill lid](stl/refill-lid.stl) | 64.0 × 78.0 × 6.0 | 25.0 cm³ | Covers the refill opening; locating lip and finger notch |
| [Sensor cap](stl/sensor-cap.stl) | 61.8 × 13.8 × 38.4 | 8.8 cm³ | Slides over the soil sensor's electronics down to its marked line; cable slot at the top; hose ring 42 mm from the sensor centre |

Assembled base unit envelope: **167 × 121 × 136 mm**. Values come from [mesh-report.json](mesh-report.json). The cover, refill lid and sensor cap are exported upside down (top face on the bed) so they print without supports. Optional: a filament colour change at 8 mm gives the forest-green bottom band.

Estimated print: about 440 g PETG and 13–21 h. See the [electronics and parts guide](../docs/ELECTRONICS.en.md) for the full parts list and cost estimate.

## 3D files (GLB, metres)

| File | Contents |
|---|---|
| [base-unit.glb](base-unit.glb) | Closed base unit with tank and water references |
| [base-unit-exploded.glb](base-unit-exploded.glb) | Cover and lid lifted; tank, water, pump, float, breadboard, ESP32, relay and hose references visible |
| [sensor-cap-on-pot.glb](sensor-cap-on-pot.glb) | Sensor cap on a sensor in a pot, with hose and cable |
| `part-*.glb` | One centred GLB per printed part |

Open them in the [interactive viewer](../prototypes/model/index.html); it opens directly from disk. `build_model.py` also writes `prototypes/model/models-data.js`, which embeds the three viewer GLBs so the viewer works without a server.

The viewer needs a browser with WebGL. It is one bundled script (`prototypes/model/viewer.js`), built from `viewer.src.js` and the Three.js files in `prototypes/vendor/` (MIT license). After editing `viewer.src.js`, rebuild it from the repository root:

```sh
npx esbuild prototypes/model/viewer.src.js --bundle --minify --format=iife --alias:three=./prototypes/vendor/three.module.js --outfile=prototypes/model/viewer.js
```

More views: [opened base unit](../assets/product/base-unit-opened.png) · [sensor cap on a pot](../assets/product/sensor-cap-on-pot.png). They are renders of these GLB files, not photos.

## Rebuild after measuring real parts

All tank and sensor sizes are **placeholders**: a 110 × 110 × 120 mm (about 1 L) tank and a typical capacitive soil-sensor v2.0. Buy the tank, measure it and the sensor, then edit `PARAMS` and `SENSOR` at the top of [build_model.py](build_model.py) and rerun:

```sh
cd models
pip install -r requirements.txt
python build_model.py
```

The script rewrites `stl/*.stl`, all GLB files and `mesh-report.json`. It asserts that every part is a closed, positive-volume single solid before and after export.

Key parameters: tank size and clearance, wall/floor thickness (2.4 mm), electronics bay width (44 mm), hose port (9.5 mm, hose 6 × 8 mm) and float-switch hole (8.5 mm, M8 thread); for the sensor: board width/thickness, component heights, height above the marked line, print clearance (0.3 mm) and hose offset.

Earlier designs (integrated planter design 03 and the concept 01/02 parts) are kept in Git history only.

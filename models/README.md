# PlantSignal — design 05 mechanical model

**15 December 2026.** A two-part printed ring on a bought 0.85 L storage jar with a wooden lid. The lower ring plugs into the jar mouth and carries the electronics box beside the jar; the upper cover screws onto it and closes the electronics. A sensor cap holds the soil sensor and the hose end in the pot. Three printable parts, generated from one Python script. Physical fit, printing and water operation remain untested.

![Design 05 jar unit](../assets/product/jar-unit.png)

## Parts

| Part | Size (mm) | Solid volume | What it does |
|---|---|---|---|
| [Lower ring](stl/lower-ring.stl) | 160.0 × 119.0 × 148.0 | 221.5 cm³ | Plug into the jar mouth (with a silicone seal strip), seat for the wooden lid, gallery under the lid where the hose and cables leave, hose port and labyrinth vent at the front, float arm with an M8 tab, two PG7 glands into the box, PG9 gland for the soil-sensor cable at the front, spare PG7 at the back. Electronics box with floor and four walls, hanging 2 mm above the table; U-shaped notch for the USB cable at the bottom of the outer wall; 45° fillets inside along the long walls |
| [Upper cover](stl/upper-cover.stl) | 164.2 × 116.2 × 8.0 | 27.6 cm³ | Flat plate: frame around the wooden lid and the top of the electronics box, with a 5 mm skirt over the outside of the ring and the box. Four M3 screws into brass nuts in the lower ring |
| [Sensor cap](stl/sensor-cap.stl) | 61.8 × 13.8 × 38.4 | 8.8 cm³ | Unchanged from design 04: slides over the soil sensor's electronics, cable slot at the top, hose ring 42 mm from the sensor centre |

Assembled jar unit envelope: **about 164 × 119 × 160 mm** including the wooden lid. Values come from [mesh-report.json](mesh-report.json); sizes are of the exported, upside-down parts. All three parts print upside down (flat top face on the bed). The lower ring needs one small support under the float tab (*support on build plate only*, or a support enforcer); everything else prints without supports. The box floor is a bridge of about 27 mm between the fillets; *thick bridges* in PrusaSlicer helps.

Estimated print: about **230–260 g PETG**. That is roughly **11–15 h with a 0.4 mm nozzle** or **5–7 h with a 0.6 mm nozzle and 0.3 mm layers**. The solid volumes above are upper bounds (about 330 g); most of the lower ring's 12 mm thick ring is infill when sliced. Slicing the STL files gives the exact numbers. Design 04 needed about 440 g and 13–21 h. See the [electronics and parts guide](../docs/ELECTRONICS.en.md) for the full parts list.

## How it holds together and seals

- **Water stays in the jar.** It stops at two seals: a self-adhesive silicone strip around the lower ring's plug inside the jar mouth, and the wooden lid's own silicone band inside the lid seat. The hose hole is 7.8 mm for the 8 mm hose, so the soft hose seals itself. The cover seals nothing.
- **Air gets in through the vent**, a 1.6 mm channel that climbs inside the front wall before it opens, so the pump does not pull a vacuum and splashes do not get out.
- **Cables cross only through cable glands.** Pump and float cables go from the gallery into the box through two PG7 glands; the soil-sensor cable leaves the box through a PG9 gland at the front, next to the hose. Glands can be opened to add or change a cable (future temperature or light sensor: spare gland at the back).
- **The jar and the box do not share a wall.** A 7 mm gap between them is open at the bottom, so drips from refilling run down to the table.
- **Lift it by the jar.** The ring holds in the jar mouth like a lid; a full jar should not hang from the ring.

## 3D files (GLB, metres)

| File | Contents |
|---|---|
| [jar-unit.glb](jar-unit.glb) | Closed jar unit with jar, water, seal strip and wooden lid references; hose and sensor cable leaving at the front |
| [jar-unit-opened.glb](jar-unit-opened.glb) | Cover and wooden lid lifted; pump, float switch, glands, breadboard, ESP32, relay, hose and cables visible |
| [sensor-cap-on-pot.glb](sensor-cap-on-pot.glb) | Sensor cap on a sensor in a pot, with hose and cable |
| `part-*.glb` | One centred GLB per printed part |

Open them in the [interactive viewer](../prototypes/model/index.html); it opens directly from disk. `build_model.py` also writes `prototypes/model/models-data.js`, which embeds the three viewer GLBs so the viewer works without a server.

The viewer needs a browser with WebGL. It is one bundled script (`prototypes/model/viewer.js`), built from `viewer.src.js` and the Three.js files in `prototypes/vendor/` (MIT license). After editing `viewer.src.js`, rebuild it from the repository root:

```sh
npx esbuild prototypes/model/viewer.src.js --bundle --minify --format=iife --alias:three=./prototypes/vendor/three.module.js --outfile=prototypes/model/viewer.js
```

More views: [opened jar unit](../assets/product/jar-unit-opened.png) · [sensor cap on a pot](../assets/product/sensor-cap-on-pot.png). They are renders of these GLB files, not photos.

## Rebuild after measuring real parts

All jar and sensor sizes are **placeholders**: the jar values come from its shop label (10 × 10 × 13.5 cm including the lid, 0.85 L), the sensor values from a typical capacitive soil-sensor v2.0. Measure the jar (outside at the top and bottom, the mouth inside, the height without the lid), the wooden lid (top plate, plug width and depth) and the sensor, then edit `JAR`, `PARAMS` and `SENSOR` at the top of [build_model.py](build_model.py) and rerun:

```sh
cd models
pip install -r requirements.txt
python build_model.py
```

The script rewrites `stl/*.stl`, all GLB files and `mesh-report.json`. It asserts that every part is a closed, positive-volume single solid before and after export.

Key parameters: box floor fillets (8 mm), cover skirt (5 mm); seal-strip gap (1.5 mm per side) and plug depth (10 mm); gallery (18 mm) and lid seat (9 mm) heights; box gap (7 mm) and width (47 mm); wall thicknesses (2.4 mm ring plug, 1.8 mm box); hose hole 7.8 mm; PG7 holes 12.5 mm, PG9 hole 15.2 mm; float tab height (58 mm above the table, set it just above the pump's inlet); M3 screw holes and nut slots. **Print the sensor cap or a thin test slice of the ring first** to check the fit in the jar mouth before the long print.

Earlier designs (design 04 base unit with a printed shell, the integrated planter design 03 and the concept 01/02 parts) are kept in Git history only. Why the design changed: [scope change record](../docs/SCOPE_CHANGELOG.en.md), section *design 05*.

# PlantSignal — physical design 04 and app design 01

**26 November 2026.** The product is a compact printed base unit that stands next to any plant pot: matte ivory shell, forest-green bottom band, sage refill lid and a passive water-level window at the front. A bought tank, the pump and a float switch sit on one side; the electronics sit behind a dividing wall on the other. Only the hose and the soil-sensor cable go to the pot, where a printed sensor cap holds the hose end beside the sensor. There are no product status LEDs.

![Design 04 base unit](../assets/product/base-unit.png)

| View | Image |
|---|---|
| Base unit, closed | [base-unit.png](../assets/product/base-unit.png) |
| Opened: refill lid, cover with float hanger, shell with tank and electronics bay | [base-unit-opened.png](../assets/product/base-unit-opened.png) |
| Sensor cap in a pot, with hose and cable | [sensor-cap-on-pot.png](../assets/product/sensor-cap-on-pot.png) |

All three images are browser renders of the actual GLB files produced by [`models/build_model.py`](../models/build_model.py). Tank, water, pump, float, breadboard, ESP32, relay, pot, soil, sensor, hose and cable are reference objects, not measured parts. [Model guide](../models/README.md) · [Electronics and parts](ELECTRONICS.en.md).

## First app screens

![Four first screen designs](../assets/app/app-screens-v1.png)

| Screen | Preview | Intended action |
|---|---|---|
| My plants | [01-home.png](../assets/app/01-home.png) | See the plant, moisture index, tank state and recent watering |
| Plant detail | [02-plant.png](../assets/app/02-plant.png) | Review species, measurements and example trend |
| Care assistant | [03-care.png](../assets/app/03-care.png) | Select a photo, ask a question and review an illustrative response |
| Watering | [04-watering.png](../assets/app/04-watering.png) | Inspect local-policy status, toggle the design state and acknowledge refill |
| Plant profile | [05-add.png](../assets/app/05-add.png) | Enter the name, species/type and location |

The [clickable app prototype](../prototypes/app/index.html) is authored HTML/CSS/JavaScript, not a compiled mobile app. Navigation, profile editing, a local photo preview, example advice, a watering switch and refill feedback can be clicked. All readings, timing, dose values, trend points and answers are **sample data**. There are no API calls, device commands, notification delivery, accounts or persistent server storage.

The plant picture in the screens is an authored illustration ([sample-plant.svg](../assets/app/sample-plant.svg)) of a plant in an ordinary pot with the base unit beside it, not a photo. The screen captures are browser screenshots of the prototype (`index.html?screen=<name>&export=1` at 390 × 844, and [board.html](../prototypes/app/board.html) for the overview).

The moisture number is a relative index, not a measured volumetric water percentage. Tank status is a low-water/ready state from the float switch, not a measured exact remaining volume. Example advice never changes watering settings. A selected photo stays in the browser preview.

## Interactive 3D model

Open the [model viewer](../prototypes/model/index.html) to rotate the actual GLB files and switch between the closed base unit, the opened base unit with reference parts, and the sensor cap in a pot. Each view has a download link for its GLB.

## Run locally

Both prototypes open directly from disk: double-click `prototypes/app/index.html` or `prototypes/model/index.html`. The 3D viewer needs a browser with WebGL.

The viewer is a single bundled script (`prototypes/model/viewer.js`, built from `viewer.src.js` and the Three.js files under `prototypes/vendor/`, MIT license) plus `models-data.js`, which `models/build_model.py` regenerates with the GLB files embedded. No CDN or server is needed. After editing `viewer.src.js`, rebuild the bundle from the repository root:

```sh
npx esbuild prototypes/model/viewer.src.js --bundle --minify --format=iife --alias:three=./prototypes/vendor/three.module.js --outfile=prototypes/model/viewer.js
```

Serving the repository over HTTP (`python -m http.server 8765`) also works.

## Verification performed

- `models/build_model.py` ran cleanly and its STL output was byte-identical to the committed STL files; every part is a closed, positive-volume single solid.
- All three viewer modes loaded and rendered without browser errors, both opened directly from disk (`file://`) and over HTTP.
- Five 390 × 844 screen designs rendered without browser errors after the illustration change.
- Earlier checks of app navigation, profile edits, species selection, the watering toggle, refill/advice feedback and the 320 px layout still apply; that logic was not changed.

These checks cover design assets and the local prototypes. Physical fit, printing, water containment, sensors, pump control and mobile/backend integration remain untested.

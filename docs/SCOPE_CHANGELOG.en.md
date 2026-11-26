# Scope change record

## 26 November 2026 — design 04: base unit beside the pot, parts chosen

The team chose a buildable December prototype over the integrated planter. The integrated planter (design 03) needed about 40 h of printing with supports, held only ~0.3 L and put water and electronics in one enclosure. It is no longer part of the product; its files remain recoverable through Git history.

**New physical design:** a printed base unit that stands next to any plant pot. It has a tank bay for a bought ~1 L tank with the pump and float switch, a separate electronics bay behind a dividing wall, a passive water-level window, vents and a USB slot. A cover with refill lid closes both bays. Only the hose and the soil-sensor cable run to the pot, where a printed sensor cap protects the sensor's electronics and holds the hose end. Four STL parts, GLB files and a mesh report come from `models/build_model.py`; tank and sensor sizes are placeholders until the real parts are measured.

**Hardware chosen for the prototype:** ESP32 DevKit V1 (USB-C), capacitive soil-moisture sensor v2.0, M8 float switch, 3–5 V submersible pump with 6 × 8 mm silicone hose, 5 V relay module with a 1N4148 flyback diode and 470 µF capacitor, breadboard and screw terminals, all from one shop with no soldering. Parts list, wiring and build order: [ELECTRONICS.en.md](ELECTRONICS.en.md).

**Not in this build:** temperature or air-humidity measurement (a DHT22/AHT20 or DS18B20 can be added later). **Still open:** how data reaches the phone (ESP32 web page, IoT platform or own app), who orders and builds what, and the actual tank.

The app screens now use an illustration of a plant in an ordinary pot with the base unit beside it instead of the design 03 visualization; app behaviour and functional scope are unchanged. The 3D viewer now shows design 04.

## 26 October 2026 — industrial design 03 and app design 01

The team requested a more realistic product model and initial app screens. Replaced the separated bottle/box presentation with a rounded integrated enclosure, internal reservoir bay, fill lid, passive viewing window and hidden service compartment. Added editable CAD and five STL components, a GLB viewer and an AI-generated studio visualization. Superseded by design 04; files are in Git history.

Added five authored app design screens, a clickable HTML prototype and browser screenshots. Navigation, profile edits and sample advice/watering feedback work locally; no hardware, backend, real advice API or push notifications are connected. The functional scope below is unchanged.

## 26 October 2026 — concept 02

The team changed PlantSignal from a local dry-soil reminder into a mobile-connected plant-care and automatic-watering concept.

**Added to the intended system:** mobile app, species/type profiles, timestamped sensor readings and history, notifications, photos and plant-care questions through an external API, refillable water reservoir and automatic pump watering.

**Removed from the product:** red/green status LEDs, LED holes in the enclosure lid and the requirement for the user to perform routine watering manually.

**Design proposals, not finalized selections:** a native-Wi-Fi ESP32 DevKit, low-water sensing, a backend holding provider credentials and a locally bounded watering policy. Framework, cloud/provider choice, hardware variants and budget remain open.

The CAD concept was revised to a solid electronics lid and an additional dry reservoir cradle. The rendered pump, tank and tubing are reference envelopes only. No app/firmware, API integration, hydraulic test or physical assembly is claimed.

## 19 October 2026 — concept 01 and course structure

Initial sleeve, probe clip and controller enclosure were prepared as digital concept parts. The official STHDF structure was imported while preserving project history. That version used a local indicator and manual watering; it is superseded as the active product scope. Its files remain recoverable through Git history.

The original migration's optional `--check-original-assets` comparison refers to concept 01; later designs intentionally change those assets. Use the current `models/mesh-report.json` and documentation checks.

[Current concept](CONCEPT.en.md) · [Architecture](ARCHITECTURE.en.md) · [Electronics](ELECTRONICS.en.md)

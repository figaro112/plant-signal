// PlantSignal bench test: soil moisture sensor on GPIO34.
// Calibrated 29 Nov 2026 (see docs/HARDWARE_BENCH_TESTS.en.md).

const int SOIL_PIN = 34;
const int DRY = 3090;   // in air
const int WET = 900;    // in water

int readSoilRaw() {
  long sum = 0;
  for (int i = 0; i < 10; i++) {
    sum += analogRead(SOIL_PIN);
    delay(10);
  }
  return sum / 10;
}

void setup() {
  Serial.begin(115200);
}

void loop() {
  int raw = readSoilRaw();
  int percent = constrain(map(raw, DRY, WET, 0, 100), 0, 100);
  Serial.printf("raw: %d  moisture: %d %%\n", raw, percent);
  delay(2000);
}

// PlantSignal bench test: relay on GPIO26 (jumper on H) switching the pump.
// Serial Monitor, 115200 baud. Type a letter and press Enter:
//   p = pump 2 s (short test)
//   t = pump 10 s (flow measurement: ml per 10 s)
// The pump always stops on its own; it is never left running.

const int RELAY_PIN = 26;   // HIGH = relay on = pump on

void runPump(unsigned long ms) {
  Serial.printf("pump ON for %lu ms\n", ms);
  digitalWrite(RELAY_PIN, HIGH);
  delay(ms);
  digitalWrite(RELAY_PIN, LOW);
  Serial.println("pump OFF");
}

void setup() {
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, LOW);   // pump off from the start
  Serial.begin(115200);
  Serial.println("ready: p = 2 s, t = 10 s");
}

void loop() {
  if (Serial.available()) {
    char c = Serial.read();
    if (c == 'p') runPump(2000);
    if (c == 't') runPump(10000);
  }
}

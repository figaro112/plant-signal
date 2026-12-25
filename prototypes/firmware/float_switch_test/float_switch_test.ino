// PlantSignal bench test: float switch on GPIO27 (other wire to GND).
// Tested 29 Nov 2026 on GPIO18; moved to GPIO27 on 18 Dec 2026 for the one-breadboard layout.
// INPUT_PULLUP: switch open = HIGH (1), switch closed = LOW (0).

const int FLOAT_PIN = 27;
int lastState = -1;

void setup() {
  Serial.begin(115200);
  pinMode(FLOAT_PIN, INPUT_PULLUP);
}

void loop() {
  int state = digitalRead(FLOAT_PIN);
  if (state != lastState) {
    Serial.printf("float: %d (%s)\n", state, state == LOW ? "switch CLOSED" : "switch OPEN");
    lastState = state;
  }
  delay(50);
}

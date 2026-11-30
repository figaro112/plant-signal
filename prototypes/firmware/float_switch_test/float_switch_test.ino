// PlantSignal bench test: float switch on GPIO18 (other wire to GND).
// INPUT_PULLUP: switch open = HIGH (1), switch closed = LOW (0).

const int FLOAT_PIN = 18;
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

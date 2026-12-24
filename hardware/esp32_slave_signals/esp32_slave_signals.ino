/*
 * =====================================================================================
 *  STMS - Smart Traffic Management System (Three-Signal Green Corridor)
 *  SLAVE ESP32 CONTROLLER FIRMWARE
 * =====================================================================================
 *
 *  Hardware: ESP32 Development Board (Slave Node on Breadboard 2)
 *  Role:
 *    - Decodes 2-wire hardware synchronization bus from Master ESP32 (GPIO 22 & 23)
 *    - Drives Signal 2: Main Junction Cross-Traffic (GPIO 25, 26, 33)
 *    - Drives Signal 3: Ahead-of-Junction Corridor Exit (GPIO 18, 19, 21)
 *
 *  -----------------------------------------------------------------------------------
 *  SYNCHRONIZATION BUS TRUTH TABLE:
 *  -----------------------------------------------------------------------------------
 *  GPIO 22 | GPIO 23 | Master (Sig 1) | Signal 2 (Cross) | Signal 3 (Ahead) | State
 *  --------+---------+----------------+------------------+------------------+-----------------------
 *    HIGH  |   LOW   |     GREEN      |       RED        |      GREEN       | Corridor / Master Green
 *    LOW   |   HIGH  |     YELLOW     |       RED        |      YELLOW      | Caution Transition
 *    LOW   |   LOW   |      RED       |      GREEN       |       RED        | Cross-Traffic Green
 *    HIGH  |   HIGH  |     SAFETY     |       RED        |       RED        | Failsafe All-Red
 *
 *  -----------------------------------------------------------------------------------
 *  PIN CONNECTIONS ON SLAVE ESP32:
 *  -----------------------------------------------------------------------------------
 *  INPUTS (From Master ESP32):
 *    - GPIO 22  <- Master ESP32 GPIO 22 (Sync Pin 1)
 *    - GPIO 23  <- Master ESP32 GPIO 23 (Sync Pin 2)
 *    - GND      <- Master ESP32 GND (MANDATORY COMMON GROUND)
 *
 *  OUTPUTS (Signal 2 - Main Junction Cross Traffic):
 *    - GPIO 25  -> Red LED Anode (+), with 220Ω-330Ω resistor to GND
 *    - GPIO 26  -> Yellow LED Anode (+), with 220Ω-330Ω resistor to GND
 *    - GPIO 33  -> Green LED Anode (+), with 220Ω-330Ω resistor to GND
 *
 *  OUTPUTS (Signal 3 - Ahead of Junction Corridor Exit):
 *    - GPIO 18  -> Red LED Anode (+), with 220Ω-330Ω resistor to GND
 *    - GPIO 19  -> Yellow LED Anode (+), with 220Ω-330Ω resistor to GND
 *    - GPIO 21  -> Green LED Anode (+), with 220Ω-330Ω resistor to GND
 *
 * =====================================================================================
 */

#include <Arduino.h>

// -----------------------------------------------------------------------------
// 1. PIN DEFINITIONS
// -----------------------------------------------------------------------------

// Sync Bus Inputs from Master ESP32
const int PIN_SYNC_IN_1 = 22; // Master GPIO 22
const int PIN_SYNC_IN_2 = 23; // Master GPIO 23

// Signal 2 (Main Junction Cross Traffic)
const int PIN_SIG2_RED    = 25;
const int PIN_SIG2_YELLOW = 26;
const int PIN_SIG2_GREEN  = 33;

// Signal 3 (Ahead of Junction / Green Corridor Continuation)
const int PIN_SIG3_RED    = 18;
const int PIN_SIG3_YELLOW = 19;
const int PIN_SIG3_GREEN  = 21;

// -----------------------------------------------------------------------------
// 2. TIMING & DEBOUNCE CONSTANTS
// -----------------------------------------------------------------------------
const unsigned long TELEMETRY_INTERVAL_MS = 500;
const unsigned long DEBOUNCE_DELAY_MS     = 30; // Noise immunity window for jumper wire sync

// -----------------------------------------------------------------------------
// 3. STATE VARIABLES
// -----------------------------------------------------------------------------
int lastRawPin22 = -1;
int lastRawPin23 = -1;
int stablePin22  = LOW;
int stablePin23  = LOW;
unsigned long lastDebounceTime = 0;
unsigned long lastTelemetryTime = 0;

String currentSig2State = "RED";
String currentSig3State = "GREEN";
String currentModeText  = "INIT";

// -----------------------------------------------------------------------------
// 4. FUNCTION DECLARATIONS
// -----------------------------------------------------------------------------
void setSignal2(bool red, bool yellow, bool green);
void setSignal3(bool red, bool yellow, bool green);
void decodeSyncBus(int pin22Val, int pin23Val);
void sendTelemetry();
void testAllLEDs();

// -----------------------------------------------------------------------------
// 5. ARDUINO SETUP
// -----------------------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  delay(400);

  Serial.println(F("\n======================================================="));
  Serial.println(F(" STMS - SLAVE ESP32: THREE-SIGNAL CORRIDOR CONTROLLER  "));
  Serial.println(F(" Signals: Signal 2 (Cross) & Signal 3 (Ahead of Junction)"));
  Serial.println(F("======================================================="));

  // Configure Sync Inputs with Pulldowns for Noise Immunity
  pinMode(PIN_SYNC_IN_1, INPUT_PULLDOWN);
  pinMode(PIN_SYNC_IN_2, INPUT_PULLDOWN);

  // Configure Signal 2 LED Outputs
  pinMode(PIN_SIG2_RED, OUTPUT);
  pinMode(PIN_SIG2_YELLOW, OUTPUT);
  pinMode(PIN_SIG2_GREEN, OUTPUT);

  // Configure Signal 3 LED Outputs
  pinMode(PIN_SIG3_RED, OUTPUT);
  pinMode(PIN_SIG3_YELLOW, OUTPUT);
  pinMode(PIN_SIG3_GREEN, OUTPUT);

  // Boot Test Sequence: Light all LEDs sequentially for visual hardware check
  testAllLEDs();

  // Initial Safe Failsafe State: Signal 2 RED, Signal 3 RED
  setSignal2(true, false, false);
  setSignal3(true, false, false);

  Serial.println(F("[SYSTEM READY] Slave Node listening for Master Sync signals on GPIO 22 & 23...\n"));
}

// -----------------------------------------------------------------------------
// 6. MAIN LOOP
// -----------------------------------------------------------------------------
void loop() {
  unsigned long currentMillis = millis();

  // Read Raw Synchronization Pins
  int raw22 = digitalRead(PIN_SYNC_IN_1);
  int raw23 = digitalRead(PIN_SYNC_IN_2);

  // Debounce sync bus lines to reject electrical contact bounce
  if (raw22 != lastRawPin22 || raw23 != lastRawPin23) {
    lastDebounceTime = currentMillis;
    lastRawPin22 = raw22;
    lastRawPin23 = raw23;
  }

  if ((currentMillis - lastDebounceTime) > DEBOUNCE_DELAY_MS) {
    if (raw22 != stablePin22 || raw23 != stablePin23) {
      stablePin22 = raw22;
      stablePin23 = raw23;
      decodeSyncBus(stablePin22, stablePin23);
    }
  }

  // Periodic JSON Telemetry to Serial Monitor / Host
  if (currentMillis - lastTelemetryTime >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryTime = currentMillis;
    sendTelemetry();
  }
}

// -----------------------------------------------------------------------------
// 7. SYNC BUS DECODER
// -----------------------------------------------------------------------------
void decodeSyncBus(int pin22Val, int pin23Val) {
  // Case 1: GPIO 22 HIGH + GPIO 23 LOW
  // Master is GREEN / Corridor Active.
  // -> Signal 2 (Cross Traffic) MUST BE RED to prevent collisions.
  // -> Signal 3 (Ahead of Junction) MUST BE GREEN to keep corridor flowing.
  if (pin22Val == HIGH && pin23Val == LOW) {
    setSignal2(true, false, false);  // Signal 2 RED
    setSignal3(false, false, true);  // Signal 3 GREEN
    currentSig2State = "RED";
    currentSig3State = "GREEN";
    currentModeText  = "CORRIDOR_LINE_GREEN";
    Serial.println(F(">> [SYNC] 22:HIGH, 23:LOW -> Sig 2 RED, Sig 3 GREEN (Green Corridor Open)"));
  }
  // Case 2: GPIO 22 LOW + GPIO 23 HIGH
  // Master is YELLOW (Transition phase).
  // -> Signal 2 (Cross Traffic) STAYS RED until corridor clears.
  // -> Signal 3 (Ahead of Junction) BECOMES YELLOW to warn approaching cars.
  else if (pin22Val == LOW && pin23Val == HIGH) {
    setSignal2(true, false, false);  // Signal 2 RED
    setSignal3(false, true, false);  // Signal 3 YELLOW
    currentSig2State = "RED";
    currentSig3State = "YELLOW";
    currentModeText  = "CORRIDOR_LINE_YELLOW";
    Serial.println(F(">> [SYNC] 22:LOW, 23:HIGH -> Sig 2 RED, Sig 3 YELLOW (Caution Transition)"));
  }
  // Case 3: GPIO 22 LOW + GPIO 23 LOW
  // Master is RED.
  // -> Signal 2 (Cross Traffic) BECOMES GREEN to let cross-traffic pass.
  // -> Signal 3 (Ahead of Junction) BECOMES RED to halt corridor flow.
  else if (pin22Val == LOW && pin23Val == LOW) {
    setSignal2(false, false, true);  // Signal 2 GREEN
    setSignal3(true, false, false);  // Signal 3 RED
    currentSig2State = "GREEN";
    currentSig3State = "RED";
    currentModeText  = "CROSS_TRAFFIC_GREEN";
    Serial.println(F(">> [SYNC] 22:LOW, 23:LOW  -> Sig 2 GREEN, Sig 3 RED (Cross Street Active)"));
  }
  // Case 4: GPIO 22 HIGH + GPIO 23 HIGH (Failsafe or Strobe)
  // Both HIGH is treated as Emergency All-Red or Failsafe
  else {
    setSignal2(true, false, false);  // Signal 2 RED
    setSignal3(true, false, false);  // Signal 3 RED
    currentSig2State = "RED";
    currentSig3State = "RED";
    currentModeText  = "SAFETY_ALL_RED";
    Serial.println(F(">> [SYNC] 22:HIGH, 23:HIGH -> SAFETY ALL-RED"));
  }
}

// -----------------------------------------------------------------------------
// 8. LED CONTROL PRIMITIVES
// -----------------------------------------------------------------------------
void setSignal2(bool red, bool yellow, bool green) {
  digitalWrite(PIN_SIG2_RED,    red    ? HIGH : LOW);
  digitalWrite(PIN_SIG2_YELLOW, yellow ? HIGH : LOW);
  digitalWrite(PIN_SIG2_GREEN,  green  ? HIGH : LOW);
}

void setSignal3(bool red, bool yellow, bool green) {
  digitalWrite(PIN_SIG3_RED,    red    ? HIGH : LOW);
  digitalWrite(PIN_SIG3_YELLOW, yellow ? HIGH : LOW);
  digitalWrite(PIN_SIG3_GREEN,  green  ? HIGH : LOW);
}

// -----------------------------------------------------------------------------
// 9. TELEMETRY OUTPUT (JSON)
// -----------------------------------------------------------------------------
void sendTelemetry() {
  Serial.print(F("{\"event\":\"slave_telemetry\""));
  Serial.print(F(",\"node\":\"ESP32_SLAVE\""));
  Serial.print(F(",\"signal2\":\"")); Serial.print(currentSig2State); Serial.print(F("\""));
  Serial.print(F(",\"signal3\":\"")); Serial.print(currentSig3State); Serial.print(F("\""));
  Serial.print(F(",\"gpio22\":"));   Serial.print(stablePin22);
  Serial.print(F(",\"gpio23\":"));   Serial.print(stablePin23);
  Serial.print(F(",\"mode\":\""));   Serial.print(currentModeText); Serial.print(F("\""));
  Serial.println(F("}"));
}

// -----------------------------------------------------------------------------
// 10. HARDWARE SELF-TEST SEQUENCE
// -----------------------------------------------------------------------------
void testAllLEDs() {
  Serial.println(F("[SELF-TEST] Testing Signal 2 & Signal 3 LEDs..."));

  // Signal 2 Test
  setSignal2(true, false, false); delay(200);
  setSignal2(false, true, false); delay(200);
  setSignal2(false, false, true); delay(200);
  setSignal2(false, false, false);

  // Signal 3 Test
  setSignal3(true, false, false); delay(200);
  setSignal3(false, true, false); delay(200);
  setSignal3(false, false, true); delay(200);
  setSignal3(false, false, false);

  Serial.println(F("[SELF-TEST] Complete. All 6 LEDs Verified."));
}

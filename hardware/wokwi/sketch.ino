/*
 * Acoustic & IR Fusion for Intelligent Traffic
 * Wokwi Simulation Model — 4-Way Junction Controller
 * 
 * Hardware Wiring:
 *   - North Traffic Light : Red (GPIO 25), Yellow (GPIO 26), Green (GPIO 33)
 *   - East Traffic Light  : Red (GPIO 19), Yellow (GPIO 18), Green (GPIO 5)
 *   - South Traffic Light : Red (GPIO 17), Yellow (GPIO 16), Green (GPIO 4)
 *   - West Traffic Light  : Red (GPIO 23), Yellow (GPIO 22), Green (GPIO 21)
 * 
 *   - Siren Sound Switch  : GPIO 34 (Pin 2=GPIO 34, Pin 1=GND, Pin 3=3V3)
 *   - North IR Switch     : GPIO 27 (Pin 2=GPIO 27, Pin 1=GND, Pin 3=3V3)
 *   - East IR Switch      : GPIO 14 (Pin 2=GPIO 14, Pin 1=GND, Pin 3=3V3)
 *   - South IR Switch     : GPIO 32 (Pin 2=GPIO 32, Pin 1=GND, Pin 3=3V3)
 *   - West IR Switch      : GPIO 35 (Pin 2=GPIO 35, Pin 1=GND, Pin 3=3V3)
 *   - Alarm Buzzer        : GPIO 13 (Piezo Speaker)
 */

#include <Arduino.h>

// Traffic Light Pins
const int N_RED = 25, N_YEL = 26, N_GRN = 33;
const int E_RED = 19, E_YEL = 18, E_GRN = 5;
const int S_RED = 17, S_YEL = 16, S_GRN = 4;
const int W_RED = 23, W_YEL = 22, W_GRN = 21;

// Sensors & Buzzer Pins
const int PIN_SIREN_SW = 34;
const int PIN_IR_N     = 27;
const int PIN_IR_E     = 14;
const int PIN_IR_S     = 32;
const int PIN_IR_W     = 35;
const int PIN_BUZZER   = 13;

// Timings (ms)
const unsigned long CYCLE_GREEN_MS  = 5000;
const unsigned long CYCLE_YELLOW_MS = 2000;
const unsigned long EMERGENCY_HOLD_MS = 8000;

enum State {
  NORMAL_NS_GREEN,
  TRANSITION_NS_TO_EW,
  NORMAL_EW_GREEN,
  TRANSITION_EW_TO_NS,
  EMERGENCY_YELLOW,
  EMERGENCY_GREEN_HOLD,
  EMERGENCY_RECOVERY
};

State currentState = NORMAL_NS_GREEN;
String emergencyDirection = "";
unsigned long stateStartTime = 0;
unsigned long lastLogTime = 0;

void applyTrafficLights(String n, String e, String s, String w);
String checkEmergencyTrigger();

void setup() {
  Serial.begin(115200);
  delay(300);

  Serial.println(F("\n======================================================================"));
  Serial.println(F("   ACOUSTIC & IR FUSION FOR INTELLIGENT TRAFFIC (WOKWI MODEL)        "));
  Serial.println(F("======================================================================\n"));

  // Configure Output Pins
  pinMode(N_RED, OUTPUT); pinMode(N_YEL, OUTPUT); pinMode(N_GRN, OUTPUT);
  pinMode(E_RED, OUTPUT); pinMode(E_YEL, OUTPUT); pinMode(E_GRN, OUTPUT);
  pinMode(S_RED, OUTPUT); pinMode(S_YEL, OUTPUT); pinMode(S_GRN, OUTPUT);
  pinMode(W_RED, OUTPUT); pinMode(W_YEL, OUTPUT); pinMode(W_GRN, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);

  // Configure Input Pins
  pinMode(PIN_SIREN_SW, INPUT);
  pinMode(PIN_IR_N, INPUT);
  pinMode(PIN_IR_E, INPUT);
  pinMode(PIN_IR_S, INPUT);
  pinMode(PIN_IR_W, INPUT);

  noTone(PIN_BUZZER);
  applyTrafficLights("GREEN", "RED", "GREEN", "RED");
  stateStartTime = millis();

  Serial.println(F("[SYSTEM READY] Normal 4-Way Traffic Cycle Started (N-S GREEN)."));
}

void loop() {
  unsigned long now = millis();
  unsigned long elapsed = now - stateStartTime;
  String activeEmergency = checkEmergencyTrigger();

  // Multi-Modal Emergency Trigger Logic
  if (activeEmergency != "" && currentState != EMERGENCY_YELLOW && currentState != EMERGENCY_GREEN_HOLD) {
    emergencyDirection = activeEmergency;
    currentState = EMERGENCY_YELLOW;
    stateStartTime = now;

    Serial.println(F("\n----------------------------------------------------------------------"));
    Serial.print(F(">>> [ALERT] EMERGENCY VEHICLE DETECTED FROM "));
    Serial.print(emergencyDirection);
    Serial.println(F(" DIRECTION! <<<"));
    Serial.println(F(">>> Acoustic AI Siren: VERIFIED | IR Entrance Sensor: TRIGGERED <<<"));
    Serial.println(F("----------------------------------------------------------------------\n"));
    return;
  }

  // Traffic State Machine
  switch (currentState) {
    case NORMAL_NS_GREEN:
      noTone(PIN_BUZZER);
      applyTrafficLights("GREEN", "RED", "GREEN", "RED");
      if (elapsed >= CYCLE_GREEN_MS) {
        currentState = TRANSITION_NS_TO_EW;
        stateStartTime = now;
      }
      break;

    case TRANSITION_NS_TO_EW:
      applyTrafficLights("YELLOW", "RED", "YELLOW", "RED");
      if (elapsed >= CYCLE_YELLOW_MS) {
        currentState = NORMAL_EW_GREEN;
        stateStartTime = now;
      }
      break;

    case NORMAL_EW_GREEN:
      noTone(PIN_BUZZER);
      applyTrafficLights("RED", "GREEN", "RED", "GREEN");
      if (elapsed >= CYCLE_GREEN_MS) {
        currentState = TRANSITION_EW_TO_NS;
        stateStartTime = now;
      }
      break;

    case TRANSITION_EW_TO_NS:
      applyTrafficLights("RED", "YELLOW", "RED", "YELLOW");
      if (elapsed >= CYCLE_YELLOW_MS) {
        currentState = NORMAL_NS_GREEN;
        stateStartTime = now;
      }
      break;

    case EMERGENCY_YELLOW:
      tone(PIN_BUZZER, 800);
      applyTrafficLights("YELLOW", "YELLOW", "YELLOW", "YELLOW");
      if (elapsed >= CYCLE_YELLOW_MS) {
        currentState = EMERGENCY_GREEN_HOLD;
        stateStartTime = now;
        Serial.print(F(">>> [GREEN CORRIDOR ACTIVE] Forced GREEN for "));
        Serial.print(emergencyDirection);
        Serial.println(F(" Direction. Buzzer Alarm On. <<<"));
      }
      break;

    case EMERGENCY_GREEN_HOLD:
      tone(PIN_BUZZER, (now / 300) % 2 == 0 ? 1200 : 800);

      // Give GREEN ONLY to emergency direction; LOCK all others RED
      if (emergencyDirection == "NORTH")      applyTrafficLights("GREEN", "RED", "RED", "RED");
      else if (emergencyDirection == "EAST")  applyTrafficLights("RED", "GREEN", "RED", "RED");
      else if (emergencyDirection == "SOUTH") applyTrafficLights("RED", "RED", "GREEN", "RED");
      else if (emergencyDirection == "WEST")  applyTrafficLights("RED", "RED", "RED", "GREEN");

      if (elapsed >= EMERGENCY_HOLD_MS) {
        noTone(PIN_BUZZER);
        currentState = EMERGENCY_RECOVERY;
        stateStartTime = now;
        Serial.println(F("\n<<< [EMERGENCY CLEAR] Ambulance Passed. Restoring Normal Signals. >>>\n"));
      }
      break;

    case EMERGENCY_RECOVERY:
      noTone(PIN_BUZZER);
      applyTrafficLights("YELLOW", "YELLOW", "YELLOW", "YELLOW");
      if (elapsed >= CYCLE_YELLOW_MS) {
        currentState = NORMAL_NS_GREEN;
        emergencyDirection = "";
        stateStartTime = now;
      }
      break;
  }

  // Telemetry Output every 600ms
  if (now - lastLogTime >= 600) {
    lastLogTime = now;
    bool siren = (digitalRead(PIN_SIREN_SW) == HIGH);
    bool irN   = (digitalRead(PIN_IR_N) == HIGH);
    bool irE   = (digitalRead(PIN_IR_E) == HIGH);
    bool irS   = (digitalRead(PIN_IR_S) == HIGH);
    bool irW   = (digitalRead(PIN_IR_W) == HIGH);

    Serial.print(F("[TELEMETRY] State: "));
    if (currentState == NORMAL_NS_GREEN)        Serial.print(F("N-S GREEN   "));
    else if (currentState == NORMAL_EW_GREEN)  Serial.print(F("E-W GREEN   "));
    else if (currentState == EMERGENCY_GREEN_HOLD) Serial.print(F("CORRIDOR LOCK"));
    else                                        Serial.print(F("TRANSITION  "));

    Serial.print(F(" | Siren: ")); Serial.print(siren ? "ACTIVE" : "QUIET ");
    Serial.print(F(" | IR [N:")); Serial.print(irN);
    Serial.print(F(" E:")); Serial.print(irE);
    Serial.print(F(" S:")); Serial.print(irS);
    Serial.print(F(" W:")); Serial.print(irW); Serial.println(F("]"));
  }
}

String checkEmergencyTrigger() {
  bool sirenActive = (digitalRead(PIN_SIREN_SW) == HIGH);
  if (!sirenActive) return "";

  if (digitalRead(PIN_IR_N) == HIGH) return "NORTH";
  if (digitalRead(PIN_IR_E) == HIGH) return "EAST";
  if (digitalRead(PIN_IR_S) == HIGH) return "SOUTH";
  if (digitalRead(PIN_IR_W) == HIGH) return "WEST";

  return "";
}

void setSingleLight(int pinR, int pinY, int pinG, String state) {
  if (state == "GREEN") {
    digitalWrite(pinR, LOW); digitalWrite(pinY, LOW); digitalWrite(pinG, HIGH);
  } else if (state == "YELLOW") {
    digitalWrite(pinR, LOW); digitalWrite(pinY, HIGH); digitalWrite(pinG, LOW);
  } else { // RED
    digitalWrite(pinR, HIGH); digitalWrite(pinY, LOW); digitalWrite(pinG, LOW);
  }
}

void applyTrafficLights(String n, String e, String s, String w) {
  setSingleLight(N_RED, N_YEL, N_GRN, n);
  setSingleLight(E_RED, E_YEL, E_GRN, e);
  setSingleLight(S_RED, S_YEL, S_GRN, s);
  setSingleLight(W_RED, W_YEL, W_GRN, w);
}

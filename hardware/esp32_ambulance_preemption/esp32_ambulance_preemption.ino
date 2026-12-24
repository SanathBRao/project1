/*
 * =====================================================================================
 *  STMS - Intelligent Traffic Signal Pre-emption System for Ambulances
 *  TWO-ESP32 SYNCHRONIZED VERSION
 * =====================================================================================
 *
 *  ESP32 #1 = MASTER
 *  ESP32 #2 = SLAVE
 *
 *  MASTER contains:
 *    - INMP441 I2S microphone
 *    - IR obstacle sensor
 *    - FFT siren detection
 *    - Emergency pre-emption
 *    - Traffic signal
 *    - Synchronization outputs to ESP32 #2
 *
 *  MASTER -> SLAVE synchronization:
 *
 *    GPIO22 HIGH + GPIO23 LOW  = MASTER GREEN  -> SLAVE RED
 *    GPIO22 LOW  + GPIO23 HIGH = MASTER YELLOW -> SLAVE RED
 *    GPIO22 LOW  + GPIO23 LOW  = MASTER RED    -> SLAVE GREEN
 *
 * =====================================================================================
 *
 *  MASTER PIN CONNECTIONS:
 *
 *    IR Sensor OUT       -> GPIO 27
 *    I2S Mic SD         -> GPIO 32
 *    I2S Mic WS/LRCLK   -> GPIO 14
 *    I2S Mic SCK/BCLK   -> GPIO 13
 *
 *    Traffic Red LED    -> GPIO 25
 *    Traffic Yellow LED -> GPIO 26
 *    Traffic Green LED  -> GPIO 33
 *
 *    Sync GPIO22        -> ESP32 #2 GPIO22
 *    Sync GPIO23        -> ESP32 #2 GPIO23
 *    GND                -> ESP32 #2 GND
 *
 * =====================================================================================
 */

#include <Arduino.h>
#include "driver/i2s.h"
#include <math.h>

// =====================================================================================
// 1. HARDWARE PIN CONFIGURATION
// =====================================================================================

const int PIN_IR_SENSOR   = 27;

const int PIN_LED_RED     = 25;
const int PIN_LED_YELLOW  = 26;
const int PIN_LED_GREEN   = 33;

// -----------------------------------------------------------------------------
// VISION LAYER 2 HARDWARE TRIGGER (FROM ESP32-CAM GPIO 12)
// -----------------------------------------------------------------------------
const int PIN_CAM_TRIGGER_IN = 4; // Connect to ESP32-CAM GPIO 12 (and common GND)

// -----------------------------------------------------------------------------
// TWO-ESP32 SYNCHRONIZATION PINS
// -----------------------------------------------------------------------------

const int PIN_SYNC_GREEN  = 22;
const int PIN_SYNC_STATE  = 23;

// Synchronization logic:
//
// GPIO22 HIGH + GPIO23 LOW  = MASTER GREEN
// GPIO22 LOW  + GPIO23 HIGH = MASTER YELLOW
// GPIO22 LOW  + GPIO23 LOW  = MASTER RED

#define I2S_PORT I2S_NUM_0

#define I2S_MIC_SD   32
#define I2S_MIC_WS   14
#define I2S_MIC_SCK  13


// =====================================================================================
// 2. AUDIO & DSP CONFIGURATION
// =====================================================================================

#define SAMPLE_RATE       8000
#define FFT_N             256

// Siren Acoustic Characteristics (Calibrated with Ground-Truth Log Telemetry)

const float SIREN_MIN_FREQ       = 600.0f;   // Lower bound for ambulance wail
const float SIREN_MAX_FREQ       = 1450.0f;  // Upper bound for ambulance yelp

const float MIN_SWEEP_DELTA_HZ   = 85.0f;    // Siren sweeps across >= 3 bins (>85Hz in 0.5s)
const float MAX_SWEEP_DELTA_HZ   = 550.0f;   // Rejects vocal/melody octave shifts (>550Hz delta across 16 frames)
const float MAX_HORN_DELTA_HZ    = 60.0f;    // Car horn rejection delta (<60Hz constant tone)

// Magnitude threshold: Real sirens in user tests reach 200,000 - 500,000! Rhymes/songs are 14,000 - 70,000.
const float MIN_SIREN_MAGNITUDE  = 50000.0f;  

// =====================================================================================
// ANTI-MUSIC & ANTI-VOCAL DSP FILTERS:
// =====================================================================================
// 1. Spectral Purity: Real sirens hit 8.0 - 14.0 (avg: 12.5). Rhymes/songs hit 2.3 - 6.0 (avg: 4.2).
const float MIN_SPECTRAL_PURITY  = 6.8f;     // Piercing pure tone required (rejects singing/rhymes/instruments)

// 2. Bass / Drum Rejection: Musical bass in 150-350Hz band.
const float MAX_BASS_RATIO       = 0.35f;    // Bass cannot exceed 35% of siren peak (rhymes/songs have 50-190% bass!)

// 3. Musical Chord Filter: Sirens have 1 dominant resonant peak; songs/chords have 2+ peaks.
const int   MAX_CHORD_PEAKS      = 1;

// 4. Minimum Unique Bins:
// A real siren continuously glides across >= 3 distinct FFT bins in half a second.
// Songs and nursery rhymes hold flat notes, covering only 1 or 2 bins.
const int   MIN_UNIQUE_BINS      = 3;

// Sliding buffer for frequency modulation

#define MOD_HISTORY_LEN 16

float freqHistory[MOD_HISTORY_LEN];

int historyIndex = 0;

bool historyReady = false;


// FFT buffers

float vReal[FFT_N];

float vImag[FFT_N];


// =====================================================================================
// 3. TIMING & TRAFFIC CONSTANTS
// =====================================================================================

// DEMO MODE SETTING:
// Set to true  -> Signal 1 stays RED permanently until an ambulance siren is detected!
// Set to false -> Standard city cycling (6s Green, 2s Yellow, 9s Red)
const bool DEMO_MODE_STAY_RED_UNTIL_SIREN = false;

// SENSOR FUSION SETTING (Triple-Lock Safety):
// Set to true  -> Pre-emption ONLY triggers when Siren IS HEARD AND IR sensor detects vehicle!
// Set to false -> Acoustic siren triggers pre-emption directly (filtered by Anti-Music DSP)
const bool REQUIRE_IR_FOR_EMERGENCY = false;

// Set to true for standard TCRT5000/FC-51 (outputs LOW on obstacle).
// Set to false if sensor outputs HIGH on obstacle. Can also be toggled with serial command 'CMD:IR_INV'.
bool IR_ACTIVE_LOW = true;


// Emergency Pre-emption Timing

// Rolling-window siren confirmation:
// Must detect siren in at least SIREN_MIN_HITS out of the last SIREN_WINDOW_SIZE loop frames.
#define SIREN_WINDOW_SIZE    12
#define SIREN_MIN_HITS        5   // 5 out of 12 frames required

const unsigned long EMERGENCY_GREEN_MS = 20000;

const unsigned long TRANSITION_YELLOW_MS = 1500;


// Normal Traffic Cycle

const unsigned long NORMAL_RED_MS = 9000;

const unsigned long NORMAL_GREEN_MS = 6000;

const unsigned long NORMAL_YELLOW_MS = 2000;


// Serial telemetry

const unsigned long SERIAL_LOG_INTERVAL_MS = 300;


// =====================================================================================
// 4. SYSTEM STATES
// =====================================================================================

enum SystemState {

  STATE_NORMAL_RED,

  STATE_NORMAL_YELLOW_TO_GREEN,

  STATE_NORMAL_GREEN,

  STATE_NORMAL_YELLOW_TO_RED,

  STATE_EMERGENCY_TRANSITION,

  STATE_EMERGENCY_GREEN,

  STATE_EMERGENCY_EXIT_TRANSITION

};


SystemState currentState = STATE_NORMAL_RED;


// =====================================================================================
// 5. TIMING VARIABLES
// =====================================================================================

unsigned long stateStartTime = 0;

unsigned long lastSerialLogTime = 0;


// =====================================================================================
// 6. SENSOR READINGS
// =====================================================================================

bool irVehicleDetected = false;

float currentPeakFreq = 0.0f;

float currentMagnitude = 0.0f;

float currentSweepDelta = 0.0f;

float currentPurity = 0.0f;

float currentBassMag = 0.0f;

int currentChordPeaks = 0;

bool sirenDetected = false;

String soundType = "AMBIENT";

// Rolling-window siren confirmation buffer:
// Tracks siren hit/miss for last SIREN_WINDOW_SIZE frames.
// Emergency triggers when >= SIREN_MIN_HITS out of SIREN_WINDOW_SIZE are true.
bool sirenWindow[SIREN_WINDOW_SIZE];
int sirenWindowIdx = 0;
bool sirenWindowReady = false;

// -----------------------------------------------------------------------------
// CAMERA AMBULANCE VERIFICATION (VISION LAYER 2)
// -----------------------------------------------------------------------------
bool cameraAmbulanceConfirmed = false;
float cameraConfidence = 0.0f;
unsigned long lastCameraVerifyTime = 0;
const unsigned long CAMERA_TTL_MS = 5000; // Auto-expires after 5.0s without fresh confirmation
const unsigned long EMERGENCY_CONFIRMATION_HOLD_MS = 500; // All 3 conditions must hold simultaneously for 500ms
unsigned long emergencyHoldStartTime = 0;


// =====================================================================================
// 7. FUNCTION PROTOTYPES
// =====================================================================================

void initI2SMicrophone();

void computeFFT(float *real, float *imag, int n);

void sampleAudioAndAnalyze(
  float &outPeakFreq,
  float &outMagnitude,
  float &outPurity,
  float &outBassMag,
  int &outChordPeaks
);

bool detectSirenModulation(
  float peakFreq,
  float magnitude,
  float purity,
  float bassMag,
  int chordPeaks
);

bool readIRSensor();

bool detectEmergencyCondition();

void updateTrafficState();

void setTrafficLight(
  bool red,
  bool yellow,
  bool green
);

void logTelemetry();

void checkSerialCommands();


// =====================================================================================
// 8. ARDUINO SETUP
// =====================================================================================

void setup() {

  Serial.begin(115200);

  delay(500);


  Serial.println(
    F("\n=======================================================")
  );

  Serial.println(
    F(" STMS - ESP32 Ambulance Siren Pre-emption Controller")
  );

  Serial.println(
    F(" TWO-ESP32 MASTER / SLAVE SYNCHRONIZATION")
  );

  Serial.println(
    F("=======================================================")
  );


  // ---------------------------------------------------------------------------
  // INITIALIZE HARDWARE PINS
  // ---------------------------------------------------------------------------

  pinMode(PIN_IR_SENSOR, INPUT_PULLUP);

  pinMode(PIN_CAM_TRIGGER_IN, INPUT_PULLDOWN);

  pinMode(PIN_LED_RED, OUTPUT);

  pinMode(PIN_LED_YELLOW, OUTPUT);

  pinMode(PIN_LED_GREEN, OUTPUT);


  // ---------------------------------------------------------------------------
  // INITIALIZE SYNCHRONIZATION OUTPUTS
  // ---------------------------------------------------------------------------

  pinMode(PIN_SYNC_GREEN, OUTPUT);

  pinMode(PIN_SYNC_STATE, OUTPUT);


  // Safe initial synchronization state
  //
  // LOW + LOW = MASTER RED
  // Therefore SLAVE will become GREEN.

  digitalWrite(PIN_SYNC_GREEN, LOW);

  digitalWrite(PIN_SYNC_STATE, LOW);


  // ---------------------------------------------------------------------------
  // INITIALIZE MASTER TRAFFIC LIGHT
  // ---------------------------------------------------------------------------

  setTrafficLight(true, false, false);

  currentState = STATE_NORMAL_RED;

  stateStartTime = millis();


  // ---------------------------------------------------------------------------
  // INITIALIZE I2S MICROPHONE
  // ---------------------------------------------------------------------------

  initI2SMicrophone();


  // ---------------------------------------------------------------------------
  // CLEAR FREQUENCY HISTORY
  // ---------------------------------------------------------------------------

  for (int i = 0; i < MOD_HISTORY_LEN; i++) {

    freqHistory[i] = 0.0f;

  }

  // Clear siren rolling window
  for (int i = 0; i < SIREN_WINDOW_SIZE; i++) {
    sirenWindow[i] = false;
  }
  sirenWindowIdx = 0;
  sirenWindowReady = false;


  Serial.println(
    F("[SYSTEM READY] Normal Traffic Cycle Initialized (RED)")
  );

  Serial.println(
    F("[SYNC READY] ESP32 #1 MASTER -> ESP32 #2 SLAVE")
  );

  Serial.println();

}


// =====================================================================================
// 9. MAIN LOOP
// =====================================================================================

void loop() {

  // ---------------------------------------------------------------------------
  // 1. SOFTWARE COMMANDS
  // ---------------------------------------------------------------------------

  checkSerialCommands();


  // ---------------------------------------------------------------------------
  // 2. SAMPLE AUDIO & COMPUTE SPECTRAL FEATURES
  // ---------------------------------------------------------------------------

  sampleAudioAndAnalyze(
    currentPeakFreq,
    currentMagnitude,
    currentPurity,
    currentBassMag,
    currentChordPeaks
  );


  // ---------------------------------------------------------------------------
  // 3. SIREN DETECTION (WITH ANTI-MUSIC DSP FILTERS)
  // ---------------------------------------------------------------------------

  sirenDetected =
    detectSirenModulation(
      currentPeakFreq,
      currentMagnitude,
      currentPurity,
      currentBassMag,
      currentChordPeaks
    );


  // ---------------------------------------------------------------------------
  // 4. IR VEHICLE DETECTION
  // ---------------------------------------------------------------------------

  irVehicleDetected = readIRSensor();


  // ---------------------------------------------------------------------------
  // 4B. CAMERA VERIFICATION (HARDWARE GPIO 4 + SERIAL TTL)
  // ---------------------------------------------------------------------------
  if (digitalRead(PIN_CAM_TRIGGER_IN) == HIGH) {
    cameraAmbulanceConfirmed = true;
    lastCameraVerifyTime = millis();
    if (cameraConfidence < 85.0f) {
      cameraConfidence = 95.0f;
    }
  } else if (cameraAmbulanceConfirmed && (millis() - lastCameraVerifyTime > CAMERA_TTL_MS)) {
    cameraAmbulanceConfirmed = false;
    emergencyHoldStartTime = 0;
  }


  // ---------------------------------------------------------------------------
  // 5. TRAFFIC STATE MACHINE
  // ---------------------------------------------------------------------------

  updateTrafficState();


  // ---------------------------------------------------------------------------
  // 6. TELEMETRY
  // ---------------------------------------------------------------------------

  if (
    millis() - lastSerialLogTime >=
    SERIAL_LOG_INTERVAL_MS
  ) {

    lastSerialLogTime = millis();

    logTelemetry();

  }

}


// =====================================================================================
// 10. I2S MICROPHONE INITIALIZATION
// =====================================================================================

void initI2SMicrophone() {

  i2s_config_t i2s_config = {

    .mode =
      (i2s_mode_t)(
        I2S_MODE_MASTER |
        I2S_MODE_RX
      ),

    .sample_rate = SAMPLE_RATE,

    .bits_per_sample =
      I2S_BITS_PER_SAMPLE_32BIT,

    .channel_format =
      I2S_CHANNEL_FMT_ONLY_LEFT,

    .communication_format =
      I2S_COMM_FORMAT_I2S,

    .intr_alloc_flags =
      ESP_INTR_FLAG_LEVEL1,

    .dma_buf_count = 4,

    .dma_buf_len = 128,

    .use_apll = false,

    .tx_desc_auto_clear = false,

    .fixed_mclk = 0
  };


  i2s_pin_config_t i2s_pins = {

    .bck_io_num = I2S_MIC_SCK,

    .ws_io_num = I2S_MIC_WS,

    .data_out_num =
      I2S_PIN_NO_CHANGE,

    .data_in_num = I2S_MIC_SD

  };


  i2s_driver_install(
    I2S_PORT,
    &i2s_config,
    0,
    NULL
  );


  i2s_set_pin(
    I2S_PORT,
    &i2s_pins
  );


  i2s_zero_dma_buffer(
    I2S_PORT
  );


  Serial.println(
    F("[I2S DRIVER] INMP441 Microphone Initialized @ 8000 Hz.")
  );

}


// =====================================================================================
// 11. FFT
// =====================================================================================

void computeFFT(
  float *real,
  float *imag,
  int n
) {

  // ---------------------------------------------------------------------------
  // BIT REVERSAL
  // ---------------------------------------------------------------------------

  int j = 0;


  for (
    int i = 0;
    i < n - 1;
    i++
  ) {

    if (i < j) {

      float tempR =
        real[i];

      real[i] =
        real[j];

      real[j] =
        tempR;


      float tempI =
        imag[i];

      imag[i] =
        imag[j];

      imag[j] =
        tempI;

    }


    int k = n >> 1;


    while (k <= j) {

      j -= k;

      k >>= 1;

    }


    j += k;

  }


  // ---------------------------------------------------------------------------
  // COOLEY-TUKEY RADIX-2 FFT
  // ---------------------------------------------------------------------------

  for (
    int len = 2;
    len <= n;
    len <<= 1
  ) {

    float angle =
      -2.0f *
      (float)M_PI /
      (float)len;


    float wlenR =
      cosf(angle);

    float wlenI =
      sinf(angle);


    for (
      int i = 0;
      i < n;
      i += len
    ) {

      float wR = 1.0f;

      float wI = 0.0f;


      for (
        int k = 0;
        k < len / 2;
        k++
      ) {

        int u =
          i + k;

        int v =
          i + k + len / 2;


        float vR =
          real[v] * wR -
          imag[v] * wI;


        float vI =
          real[v] * wI +
          imag[v] * wR;


        real[v] =
          real[u] - vR;

        imag[v] =
          imag[u] - vI;


        real[u] =
          real[u] + vR;

        imag[u] =
          imag[u] + vI;


        float next_wR =
          wR * wlenR -
          wI * wlenI;


        wI =
          wR * wlenI +
          wI * wlenR;


        wR =
          next_wR;

      }

    }

  }

}


// =====================================================================================
// 12. AUDIO SAMPLING + FFT ANALYSIS (WITH ANTI-MUSIC FEATURE EXTRACTION)
// =====================================================================================

void sampleAudioAndAnalyze(
  float &outPeakFreq,
  float &outMagnitude,
  float &outPurity,
  float &outBassMag,
  int &outChordPeaks
) {

  int32_t samples[FFT_N];
  size_t bytesRead = 0;

  i2s_read(
    I2S_PORT,
    (void*)samples,
    sizeof(samples),
    &bytesRead,
    portMAX_DELAY
  );

  int sampleCount = bytesRead / sizeof(int32_t);

  // DC Offset Removal
  float mean = 0.0f;
  for (int i = 0; i < sampleCount; i++) {
    mean += (float)(samples[i] >> 14);
  }
  mean /= (float)sampleCount;

  // Hamming Window
  for (int i = 0; i < FFT_N; i++) {
    if (i < sampleCount) {
      float s = ((float)(samples[i] >> 14) - mean);
      float window = 0.54f - 0.46f * cosf(2.0f * (float)M_PI * (float)i / (float)(FFT_N - 1));
      vReal[i] = s * window;
    } else {
      vReal[i] = 0.0f;
    }
    vImag[i] = 0.0f;
  }

  // FFT
  computeFFT(vReal, vImag, FFT_N);

  float binHz = (float)SAMPLE_RATE / (float)FFT_N; // 31.25 Hz

  // 1. Measure Low-Frequency / Bass Energy (150 Hz to 350 Hz, bins 5 to 11)
  // Ignores bins 1-4 (<125 Hz) to eliminate 50/100 Hz USB electrical mains hum!
  int bassMinBin = (int)(150.0f / binHz);
  int bassMaxBin = (int)(350.0f / binHz);
  float maxBass = 0.0f;
  for (int i = bassMinBin; i <= bassMaxBin; i++) {
    float mag = sqrtf(vReal[i] * vReal[i] + vImag[i] * vImag[i]);
    if (mag > maxBass) maxBass = mag;
  }
  outBassMag = maxBass;

  // 2. Measure Siren Band (500 Hz to 1800 Hz)
  int minBin = (int)(500.0f / binHz);
  int maxBin = (int)(1800.0f / binHz);

  float maxMag = 0.0f;
  int peakBin = 0;
  float sumBandMag = 0.0f;
  int bandCount = 0;

  for (int i = minBin; i <= maxBin && i < FFT_N / 2; i++) {
    float mag = sqrtf(vReal[i] * vReal[i] + vImag[i] * vImag[i]);
    sumBandMag += mag;
    bandCount++;
    if (mag > maxMag) {
      maxMag = mag;
      peakBin = i;
    }
  }

  outMagnitude = maxMag;
  outPeakFreq = (float)peakBin * binHz;

  // 3. Spectral Purity (Peak energy vs Average band energy)
  // Pure siren tone: peak is 3.5x to 8.0x above average band energy.
  // Music / vocal tracks: energy is smeared across instruments/harmonics (ratio is < 2.8x).
  float avgBand = (bandCount > 0) ? (sumBandMag / (float)bandCount) : 1.0f;
  outPurity = (avgBand > 0.0f) ? (maxMag / avgBand) : 0.0f;

  // 4. Multi-Peak / Chord Check: Count secondary prominent peaks
  int chordPeaks = 0;
  float chordThreshold = maxMag * 0.65f;
  for (int i = minBin; i <= maxBin && i < FFT_N / 2; i++) {
    if (abs(i - peakBin) >= 3) {
      float mag = sqrtf(vReal[i] * vReal[i] + vImag[i] * vImag[i]);
      if (mag > chordThreshold) {
        chordPeaks++;
      }
    }
  }
  outChordPeaks = chordPeaks;
}


// =====================================================================================
// 13. SIREN MODULATION DETECTION (WITH 4-STAGE ANTI-MUSIC DISCRIMINATION)
// =====================================================================================

bool detectSirenModulation(
  float peakFreq,
  float magnitude,
  float purity,
  float bassMag,
  int chordPeaks
) {

  // ---------------------------------------------------------------------------
  // FILTER 1: QUIET / SILENCE CHECK
  // ---------------------------------------------------------------------------
  if (magnitude < MIN_SIREN_MAGNITUDE) {
    soundType = "AMBIENT";
    return false;
  }

  // ---------------------------------------------------------------------------
  // FILTER 2: BASS & DRUM BEAT SUPPRESSION (MUSIC KILLER)
  // ---------------------------------------------------------------------------
  // If bass/drums (<350Hz) have significant energy relative to peak, it is MUSIC or engine rumble.
  if (bassMag > (magnitude * MAX_BASS_RATIO)) {
    soundType = "MUSIC_BASS (REJECTED)";
    return false;
  }

  // ---------------------------------------------------------------------------
  // FILTER 3: SPECTRAL PURITY CHECK (POLYPHONY / HARMONY KILLER)
  // ---------------------------------------------------------------------------
  // Songs and vocals produce complex multi-instrument harmonics (purity < 3.0).
  // A siren horn is an intense, isolated resonant peak (purity >= 3.2).
  if (purity < MIN_SPECTRAL_PURITY) {
    soundType = "SONG_HARMONY (REJECTED)";
    return false;
  }

  // ---------------------------------------------------------------------------
  // FILTER 4: CHORD / MULTI-PEAK REJECTION
  // ---------------------------------------------------------------------------
  // In music, chords have 2 or more notes ringing simultaneously. Sirens have 1.
  if (chordPeaks > MAX_CHORD_PEAKS) {
    soundType = "CHORD/VOCALS (REJECTED)";
    return false;
  }

  // ---------------------------------------------------------------------------
  // FILTER 5: SIREN FREQUENCY RANGE (550 Hz - 1500 Hz)
  // ---------------------------------------------------------------------------
  if (peakFreq < SIREN_MIN_FREQ || peakFreq > SIREN_MAX_FREQ) {
    soundType = (peakFreq < SIREN_MIN_FREQ) ? "LOW_TONE" : "HIGH_PITCH";
    return false;
  }

  // Store in circular history buffer
  freqHistory[historyIndex] = peakFreq;
  historyIndex = (historyIndex + 1) % MOD_HISTORY_LEN;
  if (historyIndex == 0) {
    historyReady = true;
  }

  if (!historyReady) {
    soundType = "BUFFERING...";
    return false;
  }

  // ---------------------------------------------------------------------------
  // FILTER 6: FREQUENCY DIVERSITY (COUNT UNIQUE FFT BINS ACROSS BUFFER)
  // ---------------------------------------------------------------------------
  // A real siren sweeps continuously across >= 3 distinct FFT bins in half a second.
  // A held singing note ("Baa Baa Black Sheep"), whistle, or constant tone stays in only 1 or 2 bins.
  float fMin = 10000.0f;
  float fMax = 0.0f;
  float fSum = 0.0f;
  int uniqueBins = 0;

  for (int i = 0; i < MOD_HISTORY_LEN; i++) {
    float f = freqHistory[i];
    if (f < fMin) fMin = f;
    if (f > fMax) fMax = f;
    fSum += f;

    // Check if this frequency bin was already seen in the buffer (within 25 Hz)
    bool seen = false;
    for (int j = 0; j < i; j++) {
      if (fabsf(freqHistory[i] - freqHistory[j]) < 25.0f) {
        seen = true;
        break;
      }
    }
    if (!seen) {
      uniqueBins++;
    }
  }

  float fMean = fSum / (float)MOD_HISTORY_LEN;
  currentSweepDelta = fMax - fMin;

  // ---------------------------------------------------------------------------
  // FILTER 7: CAR HORN / CONSTANT TONE REJECTION (SWEEP < 60 Hz OR UNIQUE BINS <= 1)
  // ---------------------------------------------------------------------------
  if (currentSweepDelta < MAX_HORN_DELTA_HZ || uniqueBins <= 1) {
    soundType = "CAR_HORN (REJECTED)";
    return false;
  }

  // ---------------------------------------------------------------------------
  // FILTER 8: HELD NOTE / NURSERY RHYME REJECTION (UNIQUE BINS < 3)
  // ---------------------------------------------------------------------------
  // Songs and nursery rhymes hold flat notes, covering only 1 or 2 bins across half a second.
  // Sirens continuously move across >= 3 unique bins as they slide up or down.
  if (uniqueBins < MIN_UNIQUE_BINS) {
    soundType = "HELD_NOTE (REJECTED)";
    return false;
  }

  // ---------------------------------------------------------------------------
  // FILTER 9: OCTAVE JUMP REJECTION (VOCAL LEAPS > 550 Hz)
  // ---------------------------------------------------------------------------
  if (currentSweepDelta > MAX_SWEEP_DELTA_HZ) {
    soundType = "OCTAVE_JUMP (REJECTED)";
    return false;
  }

  // ---------------------------------------------------------------------------
  // SIREN CONFIRMATION
  // ---------------------------------------------------------------------------
  // Real sirens have >= 3 unique bins, sweep delta between 85Hz and 550Hz, and center frequency in band!
  if (
    uniqueBins >= MIN_UNIQUE_BINS &&
    currentSweepDelta >= MIN_SWEEP_DELTA_HZ &&
    currentSweepDelta <= MAX_SWEEP_DELTA_HZ &&
    fMean >= SIREN_MIN_FREQ &&
    fMean <= SIREN_MAX_FREQ
  ) {
    soundType = "AMBULANCE_SIREN";
    return true;
  }

  soundType = "ANALYZING...";
  return false;
}


// =====================================================================================
// 14. IR SENSOR
// =====================================================================================

bool readIRSensor() {
  int rawVal = digitalRead(PIN_IR_SENSOR);
  return IR_ACTIVE_LOW ? (rawVal == LOW) : (rawVal == HIGH);
}


// =====================================================================================
// 15. EMERGENCY CONDITION (ROLLING-WINDOW CONFIRMATION)
// =====================================================================================
// Instead of requiring perfectly continuous siren=true for 1.4 seconds straight,
// we use a rolling window: if siren is detected in >= SIREN_MIN_HITS out of the
// last SIREN_WINDOW_SIZE loop frames, the emergency is confirmed.
// This tolerates the 1-2 frame dropouts that naturally occur between siren sweep cycles.

bool detectEmergencyCondition() {

  // MUSIC VETO:
  // If the sound contains music bass, chords, or held singing notes, it's a song!
  // Clear the window immediately so songs can NEVER accumulate emergency hits.
  if (
    soundType == "MUSIC_BASS (REJECTED)" ||
    soundType == "SONG_HARMONY (REJECTED)" ||
    soundType == "CHORD/VOCALS (REJECTED)" ||
    soundType == "HELD_NOTE (REJECTED)" ||
    soundType == "CAR_HORN (REJECTED)"
  ) {
    for (int i = 0; i < SIREN_WINDOW_SIZE; i++) {
      sirenWindow[i] = false;
    }
    sirenWindowReady = false;
    sirenWindowIdx = 0;
    emergencyHoldStartTime = 0;
    return false;
  }

  // Record current frame's siren state into rolling window
  sirenWindow[sirenWindowIdx] = sirenDetected;
  sirenWindowIdx = (sirenWindowIdx + 1) % SIREN_WINDOW_SIZE;
  if (sirenWindowIdx == 0) {
    sirenWindowReady = true;
  }

  // Need a full window of data before we can decide
  if (!sirenWindowReady) {
    emergencyHoldStartTime = 0;
    return false;
  }

  // Count how many of the last SIREN_WINDOW_SIZE frames had siren=true
  int hits = 0;
  for (int i = 0; i < SIREN_WINDOW_SIZE; i++) {
    if (sirenWindow[i]) hits++;
  }

  // Condition 1: Acoustic Siren Candidate (requires rolling window confirmation)
  bool sirenCandidate = (hits >= SIREN_MIN_HITS);

  // Condition 2: IR Vehicle Presence (vehicle at stop-line)
  bool irVehicle = irVehicleDetected;

  // Condition 3: Vision Layer 2 (ESP32-CAM + Backend Verification, TTL active)
  bool cameraValid = cameraAmbulanceConfirmed && ((millis() - lastCameraVerifyTime) <= CAMERA_TTL_MS);

  // ---------------------------------------------------------------------------
  // STRICT 3-SENSOR FUSION LOGIC:
  // emergencyVerified = sirenCandidate && irVehicleDetected && cameraAmbulanceConfirmed
  // AUDIO ALONE CAN NEVER TRIGGER PRE-EMPTION. ALL 3 ARE MANDATORY.
  // ---------------------------------------------------------------------------
  if (!sirenCandidate || !irVehicle || !cameraValid) {
    emergencyHoldStartTime = 0;
    return false;
  }

  // All 3 conditions are simultaneously active!
  // Start or evaluate continuous confirmation hold duration:
  if (emergencyHoldStartTime == 0) {
    emergencyHoldStartTime = millis();
    return false; // Still verifying stability across frames
  }

  if (millis() - emergencyHoldStartTime >= EMERGENCY_CONFIRMATION_HOLD_MS) {
    return true; // Verified emergency confirmed by Audio, IR, and Camera!
  }

  return false;
}


// =====================================================================================
// 16. TRAFFIC STATE MACHINE
// =====================================================================================

void updateTrafficState() {

  unsigned long elapsed =
    millis() -
    stateStartTime;


  bool emergencyConfirmed =
    detectEmergencyCondition();


  // ---------------------------------------------------------------------------
  // EMERGENCY PRE-EMPTION
  // ---------------------------------------------------------------------------

  if (
    emergencyConfirmed &&

    currentState !=
      STATE_EMERGENCY_TRANSITION &&

    currentState !=
      STATE_EMERGENCY_GREEN &&

    currentState !=
      STATE_EMERGENCY_EXIT_TRANSITION
  ) {

    Serial.println(
      F(
        "\n======================================================="
      )
    );


    Serial.println(
      F(
        ">>> [EMERGENCY PREEMPTION TRIGGERED] AMBULANCE SIREN! <<<"
      )
    );


    Serial.print(
      F(
        ">>> Dominant Freq: "
      )
    );


    Serial.print(
      currentPeakFreq,
      1
    );


    Serial.print(
      F(
        " Hz | Sweep Delta: "
      )
    );


    Serial.print(
      currentSweepDelta,
      1
    );


    Serial.print(
      F(
        " Hz | IR Vehicle: "
      )
    );


    Serial.println(
      irVehicleDetected
      ?
      "YES"
      :
      "NO"
    );


    Serial.println(
      F(
        "=======================================================\n"
      )
    );


    // -------------------------------------------------------------------------
    // IF ALREADY GREEN
    // -------------------------------------------------------------------------

    if (
      currentState ==
      STATE_NORMAL_GREEN
    ) {

      currentState =
        STATE_EMERGENCY_GREEN;


      setTrafficLight(
        false,
        false,
        true
      );

    }

    // -------------------------------------------------------------------------
    // OTHERWISE USE YELLOW TRANSITION
    // -------------------------------------------------------------------------

    else {

      currentState =
        STATE_EMERGENCY_TRANSITION;


      setTrafficLight(
        false,
        true,
        false
      );

    }


    stateStartTime =
      millis();


    return;

  }


  // ===========================================================================
  // NORMAL + EMERGENCY STATE MACHINE
  // ===========================================================================

  switch (currentState) {


    // -------------------------------------------------------------------------
    // NORMAL RED
    // -------------------------------------------------------------------------

    case STATE_NORMAL_RED:

      setTrafficLight(
        true,
        false,
        false
      );


      // If DEMO_MODE is true, stay in RED continuously until an ambulance siren arrives!
      if (!DEMO_MODE_STAY_RED_UNTIL_SIREN) {

        if (
          elapsed >=
          NORMAL_RED_MS
        ) {

          currentState =
            STATE_NORMAL_YELLOW_TO_GREEN;


          stateStartTime =
            millis();

        }

      }

      break;


    // -------------------------------------------------------------------------
    // NORMAL YELLOW -> GREEN
    // -------------------------------------------------------------------------

    case STATE_NORMAL_YELLOW_TO_GREEN:

      setTrafficLight(
        false,
        true,
        false
      );


      if (
        elapsed >=
        NORMAL_YELLOW_MS
      ) {

        currentState =
          STATE_NORMAL_GREEN;


        stateStartTime =
          millis();

      }

      break;


    // -------------------------------------------------------------------------
    // NORMAL GREEN
    // -------------------------------------------------------------------------

    case STATE_NORMAL_GREEN:

      setTrafficLight(
        false,
        false,
        true
      );


      if (
        elapsed >=
        NORMAL_GREEN_MS
      ) {

        currentState =
          STATE_NORMAL_YELLOW_TO_RED;


        stateStartTime =
          millis();

      }

      break;


    // -------------------------------------------------------------------------
    // NORMAL YELLOW -> RED
    // -------------------------------------------------------------------------

    case STATE_NORMAL_YELLOW_TO_RED:

      setTrafficLight(
        false,
        true,
        false
      );


      if (
        elapsed >=
        NORMAL_YELLOW_MS
      ) {

        currentState =
          STATE_NORMAL_RED;


        stateStartTime =
          millis();

      }

      break;


    // -------------------------------------------------------------------------
    // EMERGENCY TRANSITION
    // -------------------------------------------------------------------------

    case STATE_EMERGENCY_TRANSITION:

      setTrafficLight(
        false,
        true,
        false
      );


      if (
        elapsed >=
        TRANSITION_YELLOW_MS
      ) {

        currentState =
          STATE_EMERGENCY_GREEN;


        stateStartTime =
          millis();


        Serial.println(
          F(
            ">>> [GREEN CORRIDOR ACTIVE] Traffic Signal FORCED GREEN <<<"
          )
        );

      }

      break;


    // -------------------------------------------------------------------------
    // EMERGENCY GREEN
    // -------------------------------------------------------------------------

    case STATE_EMERGENCY_GREEN:

      setTrafficLight(
        false,
        false,
        true
      );


      if (
        elapsed >=
        EMERGENCY_GREEN_MS
      ) {

        Serial.println(
          F(
            "\n<<< [EMERGENCY CLEAR] Preemption Period Complete. Returning to Normal >>>"
          )
        );


        currentState =
          STATE_EMERGENCY_EXIT_TRANSITION;


        stateStartTime =
          millis();

      }

      break;


    // -------------------------------------------------------------------------
    // EMERGENCY EXIT
    // -------------------------------------------------------------------------

    case STATE_EMERGENCY_EXIT_TRANSITION:

      setTrafficLight(
        false,
        true,
        false
      );


      if (
        elapsed >=
        TRANSITION_YELLOW_MS
      ) {

        currentState =
          STATE_NORMAL_RED;


        stateStartTime =
          millis();


        Serial.println(
          F(
            "<<< [NORMAL TRAFFIC] Resumed Normal Cycle (RED) >>>\n"
          )
        );

        // Clear rolling siren window so it doesn't re-trigger immediately
        for (int i = 0; i < SIREN_WINDOW_SIZE; i++) {
          sirenWindow[i] = false;
        }
        sirenWindowReady = false;
        sirenWindowIdx = 0;

      }

      break;

  }

}


// =====================================================================================
// 17. TRAFFIC LIGHT + ESP32 #2 SYNCHRONIZATION
// =====================================================================================

void setTrafficLight(
  bool red,
  bool yellow,
  bool green
) {

  // ---------------------------------------------------------------------------
  // HARDWARE SAFETY
  // ---------------------------------------------------------------------------

  if (
    red &&
    green
  ) {

    green = false;

  }


  // ---------------------------------------------------------------------------
  // MASTER LEDS
  // ---------------------------------------------------------------------------

  digitalWrite(
    PIN_LED_RED,
    red
    ?
    HIGH
    :
    LOW
  );


  digitalWrite(
    PIN_LED_YELLOW,
    yellow
    ?
    HIGH
    :
    LOW
  );


  digitalWrite(
    PIN_LED_GREEN,
    green
    ?
    HIGH
    :
    LOW
  );


  // ---------------------------------------------------------------------------
  // ESP32 #2 SYNCHRONIZATION
  // ---------------------------------------------------------------------------
  //
  // MASTER GREEN
  // GPIO22 = HIGH
  // GPIO23 = LOW
  // SLAVE = RED
  //
  // MASTER YELLOW
  // GPIO22 = LOW
  // GPIO23 = HIGH
  // SLAVE = RED
  //
  // MASTER RED
  // GPIO22 = LOW
  // GPIO23 = LOW
  // SLAVE = GREEN
  // ---------------------------------------------------------------------------


  if (green) {

    // MASTER GREEN
    digitalWrite(
      PIN_SYNC_GREEN,
      HIGH
    );

    digitalWrite(
      PIN_SYNC_STATE,
      LOW
    );

  }


  else if (yellow) {

    // MASTER YELLOW
    digitalWrite(
      PIN_SYNC_GREEN,
      LOW
    );

    digitalWrite(
      PIN_SYNC_STATE,
      HIGH
    );

  }


  else {

    // MASTER RED
    digitalWrite(
      PIN_SYNC_GREEN,
      LOW
    );

    digitalWrite(
      PIN_SYNC_STATE,
      LOW
    );

  }

}


// =====================================================================================
// 18. TELEMETRY
// =====================================================================================

void logTelemetry() {

  String stateStr = "";


  switch (currentState) {

    case STATE_NORMAL_RED:

      stateStr =
        "NORMAL_RED";

      break;


    case STATE_NORMAL_YELLOW_TO_GREEN:

      stateStr =
        "YELLOW_TO_GRN";

      break;


    case STATE_NORMAL_GREEN:

      stateStr =
        "NORMAL_GREEN";

      break;


    case STATE_NORMAL_YELLOW_TO_RED:

      stateStr =
        "YELLOW_TO_RED";

      break;


    case STATE_EMERGENCY_TRANSITION:

      stateStr =
        "EMERG_TRANS";

      break;


    case STATE_EMERGENCY_GREEN:

      stateStr =
        "EMERG_GREEN";

      break;


    case STATE_EMERGENCY_EXIT_TRANSITION:

      stateStr =
        "EMERG_EXIT";

      break;

  }


  // ---------------------------------------------------------------------------
  // HUMAN READABLE TELEMETRY
  // ---------------------------------------------------------------------------

  Serial.print(
    F(
      "[TELEMETRY] State: "
    )
  );


  Serial.print(
    stateStr
  );


  Serial.print(
    F(
      " | Freq: "
    )
  );


  Serial.print(
    currentPeakFreq,
    0
  );


  Serial.print(
    F(
      "Hz (Δ "
    )
  );


  Serial.print(
    currentSweepDelta,
    0
  );


  Serial.print(
    F(
      "Hz) | Mag: "
    )
  );


  Serial.print(
    (int)currentMagnitude
  );


  Serial.print(
    F(
      " | Pur: "
    )
  );

  Serial.print(
    currentPurity,
    1
  );

  Serial.print(
    F(
      " | Bass: "
    )
  );

  Serial.print(
    (int)currentBassMag
  );


  Serial.print(
    F(
      " | Type: "
    )
  );


  Serial.print(
    soundType
  );


  Serial.print(
    F(
      " | IR: "
    )
  );

  Serial.print(
    irVehicleDetected
    ?
    "VEHICLE"
    :
    "CLEAR"
  );
  Serial.print(F(" [raw="));
  Serial.print(digitalRead(PIN_IR_SENSOR));
  Serial.print(F("]"));


  Serial.print(
    F(
      " | CAM: "
    )
  );

  bool camActiveNow = cameraAmbulanceConfirmed && ((millis() - lastCameraVerifyTime) <= CAMERA_TTL_MS);
  if (camActiveNow) {
    Serial.print(F("AMBULANCE ("));
    Serial.print(cameraConfidence, 1);
    Serial.print(F("%)"));
  } else {
    Serial.print(cameraAmbulanceConfirmed ? F("EXPIRED") : F("STANDBY"));
  }


  if (
    currentState ==
    STATE_EMERGENCY_GREEN
  ) {

    Serial.print(
      F(
        " | [OVERRIDE ACTIVE]"
      )
    );

  }


  Serial.println();


  // ---------------------------------------------------------------------------
  // JSON TELEMETRY
  // ---------------------------------------------------------------------------

  Serial.print(
    F(
      "{\"event\":\"telemetry\",\"ir\":"
    )
  );


  Serial.print(
    irVehicleDetected
    ?
    "true"
    :
    "false"
  );


  Serial.print(
    F(
      ",\"sound\":"
    )
  );


  Serial.print(
    (int)currentMagnitude
  );


  Serial.print(
    F(
      ",\"freq\":"
    )
  );


  Serial.print(
    currentPeakFreq,
    1
  );


  Serial.print(
    F(
      ",\"delta_hz\":"
    )
  );


  Serial.print(
    currentSweepDelta,
    1
  );


  Serial.print(
    F(
      ",\"sound_type\":\""
    )
  );


  Serial.print(
    soundType
  );


  Serial.print(
    F(
      "\",\"siren\":"
    )
  );


  Serial.print(
    sirenDetected
    ?
    "true"
    :
    "false"
  );


  Serial.print(
    F(
      ",\"cam_confirmed\":"
    )
  );

  Serial.print(
    cameraAmbulanceConfirmed
    ?
    "true"
    :
    "false"
  );


  Serial.print(
    F(
      ",\"cam_valid\":"
    )
  );

  Serial.print(
    camActiveNow
    ?
    "true"
    :
    "false"
  );


  Serial.print(
    F(
      ",\"cam_conf\":"
    )
  );

  Serial.print(
    cameraConfidence,
    1
  );


  Serial.print(
    F(
      ",\"emergency\":"
    )
  );


  Serial.print(
    (
      currentState ==
        STATE_EMERGENCY_GREEN ||

      currentState ==
        STATE_EMERGENCY_TRANSITION
    )
    ?
    "true"
    :
    "false"
  );


  Serial.println(
    F(
      "}"
    )
  );

}


// =====================================================================================
// 19. SERIAL COMMANDS
// =====================================================================================

void checkSerialCommands() {

  if (
    Serial.available() > 0
  ) {

    String cmd =
      Serial.readStringUntil(
        '\n'
      );


    cmd.trim();


    // -------------------------------------------------------------------------
    // FORCE GREEN
    // -------------------------------------------------------------------------

    if (
      cmd == "CMD:GREEN" ||
      cmd == "SIGNAL:GREEN"
    ) {

      currentState =
        STATE_EMERGENCY_GREEN;


      stateStartTime =
        millis();


      setTrafficLight(
        false,
        false,
        true
      );


      Serial.println(
        F(
          "{\"event\":\"command_ack\",\"action\":\"FORCED_GREEN\"}"
        )
      );

    }


    // -------------------------------------------------------------------------
    // FORCE RED
    // -------------------------------------------------------------------------

    else if (
      cmd == "CMD:RED" ||
      cmd == "SIGNAL:RED"
    ) {

      currentState =
        STATE_NORMAL_RED;


      stateStartTime =
        millis();


      setTrafficLight(
        true,
        false,
        false
      );


      Serial.println(
        F(
          "{\"event\":\"command_ack\",\"action\":\"FORCED_RED\"}"
        )
      );

    }


    // -------------------------------------------------------------------------
    // FORCE YELLOW
    // -------------------------------------------------------------------------

    else if (
      cmd == "CMD:YELLOW" ||
      cmd == "SIGNAL:YELLOW"
    ) {

      currentState =
        STATE_NORMAL_YELLOW_TO_RED;


      stateStartTime =
        millis();


      setTrafficLight(
        false,
        true,
        false
      );


      Serial.println(
        F(
          "{\"event\":\"command_ack\",\"action\":\"FORCED_YELLOW\"}"
        )
      );

    }


    // -------------------------------------------------------------------------
    // RESET
    // -------------------------------------------------------------------------

    else if (
      cmd == "CMD:RESET"
    ) {

      currentState =
        STATE_NORMAL_RED;


      stateStartTime =
        millis();


      setTrafficLight(
        true,
        false,
        false
      );


      Serial.println(
        F(
          "{\"event\":\"command_ack\",\"action\":\"RESET_NORMAL\"}"
        )
      );

    }


    // -------------------------------------------------------------------------
    // CAMERA AMBULANCE VERIFICATION (VISION LAYER 2)
    // -------------------------------------------------------------------------

    else if (
      cmd.startsWith("CMD:CAM_AMB:")
    ) {

      String param = cmd.substring(12);

      if (param.startsWith("1")) {
        cameraAmbulanceConfirmed = true;
        lastCameraVerifyTime = millis();

        int colIdx = param.indexOf(':');
        if (colIdx >= 0) {
          cameraConfidence = param.substring(colIdx + 1).toFloat();
        } else {
          cameraConfidence = 85.0f;
        }

        Serial.print(F("{\"event\":\"camera_ack\",\"confirmed\":true,\"confidence\":"));
        Serial.print(cameraConfidence, 1);
        Serial.println(F("}"));

      } else {
        cameraAmbulanceConfirmed = false;
        emergencyHoldStartTime = 0;

        Serial.println(
          F("{\"event\":\"camera_ack\",\"confirmed\":false}")
        );
      }

    } else if (cmd == "CMD:IR_INV" || cmd == "CMD:IR_INVERT") {
      IR_ACTIVE_LOW = !IR_ACTIVE_LOW;
      Serial.print(F("{\"event\":\"ir_config\",\"active_low\":"));
      Serial.print(IR_ACTIVE_LOW ? F("true") : F("false"));
      Serial.println(F("}"));
    }

  }

}
/*
 * =====================================================================================
 *  STMS - ESP32-CAM Ambulance Vision Detector & Live Stream Node
 * =====================================================================================
 *  Hardware : AI-Thinker ESP32-CAM (OV2640 / RHYX M21-45 GC2145)
 *  Features :
 *    1. Universal Auto-Detection: Supports both hardware-JPEG sensors (OV2640)
 *       and raw sensors (RHYX M21-45 / GC2145).
 *    2. Adaptive Resolution: Automatically detects PSRAM and selects optimal
 *       resolution (QVGA/VGA for PSRAM, 96x96/QQVGA for internal DRAM).
 *    3. Thread-Safe Mutex: Prevents camera collision between local MJPEG stream
 *       and periodic backend classification uploads.
 *    4. Automated Snapshot POST to STMS Backend: http://192.168.0.155:8000/vision/classify-frame
 *    5. Flash LED pulse on multi-frame ambulance confirmation.
 * =====================================================================================
 */

#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <string.h>

#include "esp_camera.h"
#include "img_converters.h"
#include "esp_http_server.h"
#include "soc/soc.h"
#include "soc/rtc_cntl_reg.h"

// =====================================================================================
// 1. NETWORK & BACKEND CONFIGURATION
// =====================================================================================
const char* WIFI_SSID     = "san";
const char* WIFI_PASSWORD = "12345678";

// Target laptop backend IP (FastAPI server)
const char* BACKEND_CLASSIFY_URL = "http://10.240.71.148:8000/vision/classify-frame";

// =====================================================================================
// 2. OUTPUT PINS & TIMINGS
// =====================================================================================
const int PIN_VISION_TRIGGER_OUT = 12; // Optional: Secondary trigger output to Master ESP32
const int PIN_FLASH_LED          = 4;  // Onboard high-brightness Flash LED

const unsigned long CLASSIFY_INTERVAL_MS        = 1200; // Balanced interval: high-speed stream + timely AI classification
const unsigned long WIFI_CHECK_INTERVAL_MS      = 5000; // Wi-Fi health check interval
const unsigned long VISION_CONFIRMATION_TIMEOUT = 5000; // Positive status validity duration (5 seconds)

unsigned long lastClassifyTime  = 0;
unsigned long lastWifiCheckTime = 0;
unsigned long lastVerifiedTime  = 0;
bool visionVerified             = false;

float latestConfidence          = 0.0;
float latestProbability         = 0.0;
char  latestClassName[24]       = "MONITORING";
int   latestHits                = 0;
int   latestRequiredHits        = 3;

httpd_handle_t stream_httpd = NULL;
SemaphoreHandle_t cameraMutex = NULL; // Thread-safety between Web Server and AI upload

// =====================================================================================
// 3. CAMERA PIN DEFINITIONS (AI-THINKER ESP32-CAM)
// =====================================================================================
#define PWDN_GPIO_NUM     32
#define RESET_GPIO_NUM    -1
#define XCLK_GPIO_NUM      0
#define SIOD_GPIO_NUM     26
#define SIOC_GPIO_NUM     27

#define Y9_GPIO_NUM       35
#define Y8_GPIO_NUM       34
#define Y7_GPIO_NUM       39
#define Y6_GPIO_NUM       36
#define Y5_GPIO_NUM       21
#define Y4_GPIO_NUM       19
#define Y3_GPIO_NUM       18
#define Y2_GPIO_NUM        5

#define VSYNC_GPIO_NUM    25
#define HREF_GPIO_NUM     23
#define PCLK_GPIO_NUM     22

// =====================================================================================
// 4. MJPEG STREAM CONSTANTS
// =====================================================================================
#define PART_BOUNDARY "123456789000000000000987654321"
static const char* STREAM_CONTENT_TYPE = "multipart/x-mixed-replace;boundary=" PART_BOUNDARY;
static const char* STREAM_BOUNDARY     = "\r\n--" PART_BOUNDARY "\r\n";
static const char* STREAM_PART         = "Content-Type: image/jpeg\r\nContent-Length: %u\r\n\r\n";

// =====================================================================================
// 5. HELPER FUNCTIONS
// =====================================================================================
void setVisionOutput(bool active) {
  visionVerified = active;
  digitalWrite(PIN_VISION_TRIGGER_OUT, active ? HIGH : LOW);
}

void clearVisionConfirmation() {
  visionVerified = false;
  lastVerifiedTime = 0;
  digitalWrite(PIN_VISION_TRIGGER_OUT, LOW);
  if (millis() - lastClassifyTime > VISION_CONFIRMATION_TIMEOUT) {
    latestHits = 0;
    latestConfidence = 0.0;
    latestProbability = 0.0;
    strncpy(latestClassName, "MONITORING", sizeof(latestClassName));
  }
}

// Draws real-time visual indicator overlays directly onto RGB565 frame pixels
void drawStreamOverlay(camera_fb_t* fb) {
  if (fb == nullptr || fb->format != PIXFORMAT_RGB565) return;

  uint16_t* pixels = (uint16_t*)fb->buf;
  int w = fb->width;
  int h = fb->height;
  if (w < 40 || h < 40) return;

  // 1. Draw outer boundary frame (Red if verified, subtle slate when standby)
  uint16_t borderColor = visionVerified ? 0xF800 : 0x2124;
  int borderThick = visionVerified ? 3 : 1;

  for (int t = 0; t < borderThick; t++) {
    for (int x = 0; x < w; x++) {
      pixels[t * w + x] = borderColor;
      pixels[(h - 1 - t) * w + x] = borderColor;
    }
    for (int y = 0; y < h; y++) {
      pixels[y * w + t] = borderColor;
      pixels[y * w + (w - 1 - t)] = borderColor;
    }
  }

  // 2. Status Badge in Top-Left Corner
  if (visionVerified) {
    // Solid Red badge [46x12 px]
    for (int by = 4; by < 16 && by < h; by++) {
      for (int bx = 4; bx < 50 && bx < w; bx++) {
        pixels[by * w + bx] = 0xF800; // Red
      }
    }
    // White Cross in the badge
    for (int cy = 6; cy < 14 && cy < h; cy++) {
      pixels[cy * w + 12] = 0xFFFF;
      pixels[cy * w + 13] = 0xFFFF;
    }
    for (int cx = 8; cx < 18 && cx < w; cx++) {
      pixels[9 * w + cx] = 0xFFFF;
      pixels[10 * w + cx] = 0xFFFF;
    }
  } else {
    // Standby: Pulsing Emerald Green dot [6x6 px]
    static uint8_t blinkPhase = 0;
    blinkPhase = (blinkPhase + 1) % 24;
    uint16_t dotColor = (blinkPhase < 14) ? 0x07E0 : 0x0280;
    for (int dy = 5; dy < 11 && dy < h; dy++) {
      for (int dx = 5; dx < 11 && dx < w; dx++) {
        pixels[dy * w + dx] = dotColor;
      }
    }
  }

  // 3. Confidence meter bar along bottom edge
  if (latestProbability > 1.0) {
    int barLen = (int)((latestProbability / 100.0) * (w - 8));
    if (barLen > w - 8) barLen = w - 8;
    uint16_t barColor = (latestProbability >= 60.0) ? 0xF800 : 0x07E0;
    for (int by = h - 6; by < h - 3; by++) {
      for (int bx = 4; bx < 4 + barLen; bx++) {
        pixels[by * w + bx] = barColor;
      }
    }
  }
}

// Converts frame to JPEG buffer if not already JPEG
bool getJpegBuffer(camera_fb_t* fb, uint8_t** jpgBuffer, size_t* jpgLength, bool* converted) {
  if (fb == nullptr) return false;

  *jpgBuffer = nullptr;
  *jpgLength = 0;
  *converted = false;

  if (fb->format == PIXFORMAT_JPEG) {
    *jpgBuffer = fb->buf;
    *jpgLength = fb->len;
    return true;
  }

  // Raw RGB565 / YUV422 -> Software JPEG conversion
  if (!frame2jpg(fb, 80, jpgBuffer, jpgLength)) {
    Serial.println(F("[CAM] Frame to JPEG conversion failed"));
    return false;
  }

  *converted = true;
  return true;
}

// =====================================================================================
// 6. MJPEG STREAM & SNAPSHOT HANDLERS
// =====================================================================================
static esp_err_t stream_handler(httpd_req_t* req) {
  esp_err_t res = httpd_resp_set_type(req, STREAM_CONTENT_TYPE);
  if (res != ESP_OK) return res;

  char partBuffer[64];

  while (true) {
    camera_fb_t* fb = NULL;

    // Acquire camera lock with short timeout
    if (xSemaphoreTake(cameraMutex, pdMS_TO_TICKS(1000)) == pdTRUE) {
      fb = esp_camera_fb_get();
      if (fb == nullptr) {
        xSemaphoreGive(cameraMutex);
        vTaskDelay(pdMS_TO_TICKS(50));
        continue;
      }

      // Draw real-time on-screen indicators (Red border & badge if verified, live dot if standby)
      drawStreamOverlay(fb);

      uint8_t* jpgBuffer = nullptr;
      size_t jpgLength   = 0;
      bool converted     = false;

      bool ok = getJpegBuffer(fb, &jpgBuffer, &jpgLength, &converted);
      if (ok) {
        size_t headerLength = snprintf(partBuffer, sizeof(partBuffer), STREAM_PART, (unsigned int)jpgLength);
        res = httpd_resp_send_chunk(req, partBuffer, headerLength);
        if (res == ESP_OK) {
          res = httpd_resp_send_chunk(req, (const char*)jpgBuffer, jpgLength);
        }
        if (res == ESP_OK) {
          res = httpd_resp_send_chunk(req, STREAM_BOUNDARY, strlen(STREAM_BOUNDARY));
        }
        if (converted) free(jpgBuffer);
      }

      esp_camera_fb_return(fb);
      xSemaphoreGive(cameraMutex);
    }

    if (res != ESP_OK) break;
    vTaskDelay(pdMS_TO_TICKS(5)); // Minimal delay for maximum 25-30 FPS streaming
  }

  return res;
}

static esp_err_t capture_handler(httpd_req_t* req) {
  camera_fb_t* fb = NULL;
  esp_err_t res = ESP_FAIL;

  if (xSemaphoreTake(cameraMutex, pdMS_TO_TICKS(1500)) == pdTRUE) {
    fb = esp_camera_fb_get();
    if (fb == nullptr) {
      xSemaphoreGive(cameraMutex);
      httpd_resp_send_500(req);
      return ESP_FAIL;
    }

    uint8_t* jpgBuffer = nullptr;
    size_t jpgLength   = 0;
    bool converted     = false;

    if (getJpegBuffer(fb, &jpgBuffer, &jpgLength, &converted)) {
      httpd_resp_set_type(req, "image/jpeg");
      httpd_resp_set_hdr(req, "Content-Disposition", "inline; filename=capture.jpg");
      res = httpd_resp_send(req, (const char*)jpgBuffer, jpgLength);
      if (converted) free(jpgBuffer);
    } else {
      httpd_resp_send_500(req);
    }

    esp_camera_fb_return(fb);
    xSemaphoreGive(cameraMutex);
  } else {
    httpd_resp_send_500(req);
  }

  return res;
}

// Interactive High-Tech AI HUD Web Interface
static const char INDEX_HTML[] PROGMEM = R"rawliteral(
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>STMS AI Vision — ESP32-CAM HUD</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #060913;
      color: #e2e8f0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .hud-card {
      width: 100%;
      max-width: 760px;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 18px;
      overflow: hidden;
      box-shadow: 0 25px 60px rgba(0, 0, 0, 0.85);
    }
    .hud-header {
      padding: 14px 20px;
      background: #090d16;
      border-bottom: 1px solid #1e293b;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
    }
    .brand-title {
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 1px;
      text-transform: uppercase;
      color: #f8fafc;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .live-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      transition: all 0.3s ease;
    }
    .badge-idle {
      background: rgba(30, 41, 59, 0.8);
      color: #94a3b8;
      border: 1px solid #334155;
    }
    .badge-alert {
      background: rgba(239, 68, 68, 0.2);
      color: #f87171;
      border: 1px solid #ef4444;
      box-shadow: 0 0 15px rgba(239, 68, 68, 0.5);
      animation: pulseAlert 1s infinite alternate;
    }
    @keyframes pulseAlert {
      from { box-shadow: 0 0 10px rgba(239, 68, 68, 0.4); }
      to { box-shadow: 0 0 25px rgba(239, 68, 68, 0.9); }
    }
    .stream-viewport {
      position: relative;
      background: #000;
      width: 100%;
      aspect-ratio: 4/3;
      max-height: 520px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .stream-feed {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }
    .target-box {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 62%;
      height: 68%;
      border: 2px dashed rgba(148, 163, 184, 0.3);
      border-radius: 12px;
      pointer-events: none;
      transition: all 0.3s ease;
    }
    .target-box.locked {
      border: 2px solid #ef4444;
      background: rgba(239, 68, 68, 0.08);
      box-shadow: 0 0 30px rgba(239, 68, 68, 0.4);
    }
    .corner {
      position: absolute;
      width: 14px;
      height: 14px;
      border-color: #38bdf8;
      transition: all 0.3s ease;
    }
    .corner-tl { top: -2px; left: -2px; border-top: 3px solid; border-left: 3px solid; }
    .corner-tr { top: -2px; right: -2px; border-top: 3px solid; border-right: 3px solid; }
    .corner-bl { bottom: -2px; left: -2px; border-bottom: 3px solid; border-left: 3px solid; }
    .corner-br { bottom: -2px; right: -2px; border-bottom: 3px solid; border-right: 3px solid; }
    .target-box.locked .corner { border-color: #ef4444; }
    .target-label {
      position: absolute;
      top: -24px;
      left: 0;
      background: #ef4444;
      color: #000;
      font-size: 10px;
      font-weight: 900;
      padding: 2px 8px;
      border-radius: 4px;
      letter-spacing: 0.5px;
      display: none;
    }
    .target-box.locked .target-label { display: block; }
    .hud-tag {
      position: absolute;
      background: rgba(0, 0, 0, 0.7);
      backdrop-filter: blur(4px);
      border: 1px solid rgba(255, 255, 255, 0.1);
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 10px;
      font-family: monospace;
      font-weight: 700;
      color: #cbd5e1;
      pointer-events: none;
    }
    .hud-tl { top: 12px; left: 12px; }
    .hud-tr { top: 12px; right: 12px; color: #38bdf8; }
    .hud-footer {
      padding: 16px 20px;
      background: #090d16;
      border-top: 1px solid #1e293b;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
    }
    .metric-box {
      background: rgba(15, 23, 42, 0.8);
      border: 1px solid #1e293b;
      border-radius: 10px;
      padding: 10px 14px;
    }
    .metric-label {
      font-size: 10px;
      color: #64748b;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .metric-val {
      font-size: 14px;
      font-weight: 800;
      font-family: monospace;
      color: #f8fafc;
      margin-top: 3px;
    }
    .meter-track {
      height: 6px;
      background: #1e293b;
      border-radius: 9999px;
      overflow: hidden;
      margin-top: 6px;
    }
    .meter-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #38bdf8, #ef4444);
      transition: width 0.3s ease;
    }
    .btn-row {
      margin-top: 14px;
      display: flex;
      gap: 10px;
      justify-content: center;
      flex-wrap: wrap;
    }
    .hud-btn {
      background: #1e293b;
      color: #94a3b8;
      border: 1px solid #334155;
      padding: 6px 14px;
      border-radius: 8px;
      font-size: 11px;
      font-weight: 700;
      text-decoration: none;
      transition: all 0.2s;
    }
    .hud-btn:hover { background: #334155; color: #fff; }
  </style>
</head>
<body>
  <div class="hud-card">
    <div class="hud-header">
      <div class="brand-title">
        <span>🚑</span>
        <span>STMS AI Vision Verifier</span>
      </div>
      <div id="statusBadge" class="live-badge badge-idle">
        <span>●</span>
        <span id="statusText">Monitoring Intersection</span>
      </div>
    </div>

    <div class="stream-viewport">
      <img id="streamFeed" class="stream-feed" src="/stream" alt="ESP32-CAM Feed" />
      <div class="hud-tag hud-tl">● LIVE • ESP32-CAM OV2640 / RHYX</div>
      <div class="hud-tag hud-tr">CNN: Multi-Patch 96x96</div>
      
      <div id="targetBox" class="target-box">
        <div class="corner corner-tl"></div>
        <div class="corner corner-tr"></div>
        <div class="corner corner-bl"></div>
        <div class="corner corner-br"></div>
        <div class="target-label" id="targetLabel">🚨 AMBULANCE LOCKED [99.7%]</div>
      </div>
    </div>

    <div class="hud-footer">
      <div class="metric-box">
        <div class="metric-label">Optical Confidence</div>
        <div class="metric-val" id="probText">0.0%</div>
        <div class="meter-track">
          <div class="meter-fill" id="meterFill"></div>
        </div>
      </div>

      <div class="metric-box">
        <div class="metric-label">Temporal Verification</div>
        <div class="metric-val" id="hitsText">0 / 3 Frames</div>
        <div class="meter-track">
          <div class="meter-fill" id="hitsFill" style="background:#f59e0b;"></div>
        </div>
      </div>

      <div class="metric-box">
        <div class="metric-label">Master Signal Override</div>
        <div class="metric-val" id="overrideText" style="color:#94a3b8;">STANDBY</div>
        <div class="metric-label" style="margin-top:4px;" id="heapText">Heap: -- KB</div>
      </div>
    </div>
  </div>

  <div class="btn-row">
    <a class="hud-btn" href="http://192.168.0.155:5173" target="_blank">Open Central Command</a>
    <a class="hud-btn" href="/stream" target="_blank">Raw Stream</a>
    <a class="hud-btn" href="/capture" target="_blank">Snapshot JPG</a>
  </div>

  <script>
    async function updateHUD() {
      try {
        const res = await fetch('/status');
        if (!res.ok) return;
        const d = await res.json();
        
        const badge = document.getElementById('statusBadge');
        const statusText = document.getElementById('statusText');
        const targetBox = document.getElementById('targetBox');
        const targetLabel = document.getElementById('targetLabel');
        const probText = document.getElementById('probText');
        const meterFill = document.getElementById('meterFill');
        const hitsText = document.getElementById('hitsText');
        const hitsFill = document.getElementById('hitsFill');
        const overrideText = document.getElementById('overrideText');
        const heapText = document.getElementById('heapText');

        const prob = Number(d.probability || d.confidence || 0);
        probText.textContent = prob.toFixed(1) + '%';
        meterFill.style.width = Math.min(100, Math.max(0, prob)) + '%';

        const hits = Number(d.hits || 0);
        hitsText.textContent = hits + ' / 3 Frames';
        hitsFill.style.width = Math.min(100, (hits / 3) * 100) + '%';

        if (d.heap) heapText.textContent = 'Free Heap: ' + Math.round(d.heap / 1024) + ' KB';

        if (d.verified) {
          badge.className = 'live-badge badge-alert';
          statusText.textContent = '🚨 Ambulance Verified (Pre-emption Active)';
          targetBox.className = 'target-box locked';
          targetLabel.textContent = '🚨 AMBULANCE LOCKED [' + prob.toFixed(1) + '%]';
          overrideText.textContent = 'ACTIVE (GREEN CORRIDOR)';
          overrideText.style.color = '#ef4444';
        } else if (prob >= 50.0) {
          badge.className = 'live-badge badge-alert';
          statusText.textContent = 'Target Candidate (' + prob.toFixed(1) + '%)';
          targetBox.className = 'target-box locked';
          targetLabel.textContent = 'ANALYZING [' + prob.toFixed(1) + '%]';
          overrideText.textContent = 'VERIFYING (' + hits + '/3)';
          overrideText.style.color = '#f59e0b';
        } else {
          badge.className = 'live-badge badge-idle';
          statusText.textContent = 'Monitoring Intersection';
          targetBox.className = 'target-box';
          overrideText.textContent = 'STANDBY';
          overrideText.style.color = '#94a3b8';
        }
      } catch (e) {
      }
    }
    setInterval(updateHUD, 300);
    updateHUD();
  </script>
</body>
</html>
)rawliteral";

static esp_err_t index_handler(httpd_req_t* req) {
  httpd_resp_set_type(req, "text/html");
  return httpd_resp_send(req, INDEX_HTML, HTTPD_RESP_USE_STRLEN);
}

static esp_err_t status_handler(httpd_req_t* req) {
  char jsonBuffer[256];
  snprintf(jsonBuffer, sizeof(jsonBuffer),
    "{\"verified\":%s,\"class_name\":\"%s\",\"probability\":%.1f,\"confidence\":%.1f,\"hits\":%d,\"required_hits\":3,\"heap\":%u,\"uptime\":%lu}",
    visionVerified ? "true" : "false",
    latestClassName,
    latestProbability,
    latestConfidence,
    latestHits,
    (unsigned int)ESP.getFreeHeap(),
    millis() / 1000
  );
  httpd_resp_set_type(req, "application/json");
  httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*");
  return httpd_resp_send(req, jsonBuffer, strlen(jsonBuffer));
}

void startCameraServer() {
  httpd_config_t config = HTTPD_DEFAULT_CONFIG();
  config.server_port = 80;

  httpd_uri_t index_uri = {
    .uri      = "/",
    .method   = HTTP_GET,
    .handler  = index_handler,
    .user_ctx = NULL
  };

  httpd_uri_t status_uri = {
    .uri      = "/status",
    .method   = HTTP_GET,
    .handler  = status_handler,
    .user_ctx = NULL
  };

  httpd_uri_t stream_uri = {
    .uri      = "/stream",
    .method   = HTTP_GET,
    .handler  = stream_handler,
    .user_ctx = NULL
  };

  httpd_uri_t capture_uri = {
    .uri      = "/capture",
    .method   = HTTP_GET,
    .handler  = capture_handler,
    .user_ctx = NULL
  };

  if (httpd_start(&stream_httpd, &config) == ESP_OK) {
    httpd_register_uri_handler(stream_httpd, &index_uri);
    httpd_register_uri_handler(stream_httpd, &status_uri);
    httpd_register_uri_handler(stream_httpd, &stream_uri);
    httpd_register_uri_handler(stream_httpd, &capture_uri);
    Serial.println(F("[CAM] Local HTTP Stream server listening on port 80 (/ , /stream , /status , /capture)"));
  }
}

// =====================================================================================
// 7. BACKEND INFERENCE CLASSIFICATION
// =====================================================================================
void classifyFrameWithBackend() {
  if (WiFi.status() != WL_CONNECTED) {
    clearVisionConfirmation();
    return;
  }

  camera_fb_t* fb = NULL;

  // Safely obtain frame buffer lock
  if (xSemaphoreTake(cameraMutex, pdMS_TO_TICKS(1000)) != pdTRUE) {
    Serial.println(F("[AI] Camera busy with stream, skipping frame"));
    return;
  }

  fb = esp_camera_fb_get();
  if (fb == nullptr) {
    Serial.println(F("[AI] Camera capture failed"));
    xSemaphoreGive(cameraMutex);
    clearVisionConfirmation();
    return;
  }

  uint8_t* jpgBuffer = nullptr;
  size_t jpgLength   = 0;
  bool converted     = false;

  if (!getJpegBuffer(fb, &jpgBuffer, &jpgLength, &converted)) {
    esp_camera_fb_return(fb);
    xSemaphoreGive(cameraMutex);
    clearVisionConfirmation();
    return;
  }

  // Construct multipart/form-data request
  String boundary = "----STMSCameraBoundaryXYZ";
  String head =
    "--" + boundary + "\r\n"
    "Content-Disposition: form-data; name=\"file\"; filename=\"frame.jpg\"\r\n"
    "Content-Type: image/jpeg\r\n\r\n";
  String tail = "\r\n--" + boundary + "--\r\n";

  size_t totalLength = head.length() + jpgLength + tail.length();
  uint8_t* payload = (uint8_t*)malloc(totalLength);

  if (payload == nullptr) {
    Serial.println(F("[AI] Memory allocation failed for payload"));
    if (converted) free(jpgBuffer);
    esp_camera_fb_return(fb);
    xSemaphoreGive(cameraMutex);
    clearVisionConfirmation();
    return;
  }

  memcpy(payload, head.c_str(), head.length());
  memcpy(payload + head.length(), jpgBuffer, jpgLength);
  memcpy(payload + head.length() + jpgLength, tail.c_str(), tail.length());

  // Release camera frame buffer immediately
  if (converted) free(jpgBuffer);
  esp_camera_fb_return(fb);
  xSemaphoreGive(cameraMutex);

  // Send HTTP POST to FastAPI backend
  HTTPClient http;
  http.setConnectTimeout(3000);
  http.setTimeout(8000);

  bool requestStarted = http.begin(BACKEND_CLASSIFY_URL);
  bool ambulanceVerified = false;

  if (requestStarted) {
    http.addHeader("Content-Type", "multipart/form-data; boundary=" + boundary);
    int httpCode = http.POST(payload, totalLength);

    if (httpCode >= 200 && httpCode < 300) {
      String response = http.getString();
      Serial.printf("[AI] HTTP %d: %s\n", httpCode, response.c_str());

      ambulanceVerified =
        response.indexOf("\"is_verified\":true") >= 0 ||
        response.indexOf("\"is_verified\": true") >= 0;

      // Extract latest inference metrics for on-stream display and HUD
      int probIdx = response.indexOf("\"ambulance_probability\":");
      if (probIdx >= 0) {
        latestProbability = response.substring(probIdx + 24).toFloat();
      }

      int confIdx = response.indexOf("\"confidence\":");
      if (confIdx >= 0) {
        latestConfidence = response.substring(confIdx + 13).toFloat();
      }

      int hitsIdx = response.indexOf("\"hits\":");
      if (hitsIdx >= 0) {
        latestHits = response.substring(hitsIdx + 7).toInt();
      }

      if (response.indexOf("\"class_name\":\"AMBULANCE\"") >= 0) {
        strncpy(latestClassName, "AMBULANCE", sizeof(latestClassName));
      } else {
        strncpy(latestClassName, "NON_AMBULANCE", sizeof(latestClassName));
      }
    } else {
      Serial.printf("[AI] Backend HTTP error: %d\n", httpCode);
    }
    http.end();
  } else {
    Serial.println(F("[AI] Could not open backend URL"));
  }

  free(payload);

  if (ambulanceVerified) {
    Serial.println(F("🚨 >>> [AI] MULTI-FRAME AMBULANCE VERIFICATION CONFIRMED! <<< 🚨"));
    lastVerifiedTime = millis();
    setVisionOutput(true);

    // Pulse flash LED briefly
    digitalWrite(PIN_FLASH_LED, HIGH);
    delay(40);
    digitalWrite(PIN_FLASH_LED, LOW);
  } else {
    clearVisionConfirmation();
  }
}

// =====================================================================================
// 8. UNIVERSAL ADAPTIVE CAMERA INITIALIZATION
// =====================================================================================
bool initializeCamera() {
  camera_config_t config = {};

  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer   = LEDC_TIMER_0;

  config.pin_d0 = Y2_GPIO_NUM;
  config.pin_d1 = Y3_GPIO_NUM;
  config.pin_d2 = Y4_GPIO_NUM;
  config.pin_d3 = Y5_GPIO_NUM;
  config.pin_d4 = Y6_GPIO_NUM;
  config.pin_d5 = Y7_GPIO_NUM;
  config.pin_d6 = Y8_GPIO_NUM;
  config.pin_d7 = Y9_GPIO_NUM;

  config.pin_xclk = XCLK_GPIO_NUM;
  config.pin_pclk = PCLK_GPIO_NUM;
  config.pin_vsync = VSYNC_GPIO_NUM;
  config.pin_href = HREF_GPIO_NUM;

  config.pin_sscb_sda = SIOD_GPIO_NUM;
  config.pin_sscb_scl = SIOC_GPIO_NUM;

  config.pin_pwdn = PWDN_GPIO_NUM;
  config.pin_reset = RESET_GPIO_NUM;

  bool hasPsram = psramFound();
  Serial.println(F("--------------------------------------------------"));
  Serial.printf("[SYSTEM] Free Internal Heap: %u bytes\n", (unsigned int)ESP.getFreeHeap());
  Serial.printf("[SYSTEM] PSRAM Detected: %s\n", hasPsram ? "YES (4MB)" : "NO / DISABLED");
  if (hasPsram) {
    Serial.printf("[SYSTEM] Free PSRAM: %u bytes\n", (unsigned int)ESP.getFreePsram());
  } else {
    Serial.println(F("[WARNING] PSRAM not detected! Ensure Tools -> PSRAM: 'Enabled' in Arduino IDE"));
  }
  Serial.println(F("--------------------------------------------------"));

  // ATTEMPT 1: Hardware JPEG (Standard OV2640 / OV3660) - High-FPS & Zero-Lag
  Serial.println(F("[CAM] Attempting Hardware JPEG Configuration (OV2640)..."));
  config.xclk_freq_hz = 20000000;
  config.pixel_format = PIXFORMAT_JPEG;
  config.frame_size   = FRAMESIZE_QVGA;     // 320x240 for 25-30 FPS smooth video with no Wi-Fi choke
  config.jpeg_quality = 14;                 // Optimal compression for rapid wireless transmission
  config.fb_count     = 2;                  // Double buffering for smooth DMA streaming
  config.grab_mode    = CAMERA_GRAB_LATEST; // Eliminates all delay: Always returns the freshest real-time frame!

  esp_err_t err = esp_camera_init(&config);
  bool initSuccess = false;

  if (err == ESP_OK) {
    // Verify frame capture actually works in JPEG mode
    camera_fb_t* test_fb = esp_camera_fb_get();
    if (test_fb != nullptr) {
      Serial.printf("[CAM] Success! OV2640 Hardware JPEG Active (%u bytes captured)\n", (unsigned int)test_fb->len);
      esp_camera_fb_return(test_fb);
      initSuccess = true;
    } else {
      Serial.println(F("[CAM] JPEG init passed, but sensor does not deliver JPEG stream."));
      esp_camera_deinit();
      delay(150);
    }
  } else {
    Serial.printf("[CAM] JPEG mode not supported: 0x%x\n", err);
    delay(100);
  }

  // ATTEMPT 2: Raw RGB565 (RHYX M21-45 / GalaxyCore GC2145)
  if (!initSuccess) {
    Serial.println(F("[CAM] Switching to Raw RGB565 Mode for RHYX M21-45 / GC2145..."));
    config.xclk_freq_hz = 10000000; // GC2145 clock limit
    config.pixel_format = PIXFORMAT_RGB565;
    
    // Crucial memory protection: If no PSRAM, use 96x96 to fit within internal DRAM!
    config.frame_size   = hasPsram ? FRAMESIZE_QVGA : FRAMESIZE_96X96;
    config.fb_count     = 1;

    Serial.printf("[CAM] Selected Resolution: %s\n", hasPsram ? "QVGA 320x240 (PSRAM)" : "96x96 (Internal DRAM)");

    err = esp_camera_init(&config);
    if (err == ESP_OK) {
      delay(100);
      camera_fb_t* test_fb = esp_camera_fb_get();
      if (test_fb != nullptr) {
        Serial.printf("[CAM] Success! RHYX M21-45 Frame Received (%u bytes, format=%d)\n",
                      (unsigned int)test_fb->len, (int)test_fb->format);
        esp_camera_fb_return(test_fb);
        initSuccess = true;
      } else {
        Serial.println(F("[CAM] Error: RGB565 init passed but DMA capture timed out."));
        esp_camera_deinit();
      }
    } else {
      Serial.printf("[CAM] RGB565 init failed: 0x%x\n", err);
    }
  }

  // ATTEMPT 3: Minimal DRAM Fallback (96x96 at 10 MHz)
  if (!initSuccess) {
    Serial.println(F("[CAM] Fallback: Minimal 96x96 Frame in Internal DRAM..."));
    config.xclk_freq_hz = 10000000;
    config.pixel_format = PIXFORMAT_RGB565;
    config.frame_size   = FRAMESIZE_96X96;
    config.fb_count     = 1;

    err = esp_camera_init(&config);
    if (err == ESP_OK) {
      camera_fb_t* test_fb = esp_camera_fb_get();
      if (test_fb != nullptr) {
        Serial.println(F("[CAM] Success! Minimal 96x96 mode active"));
        esp_camera_fb_return(test_fb);
        initSuccess = true;
      }
    }
  }

  if (!initSuccess) {
    Serial.println(F("\n[CAM] FATAL: All camera configurations failed to capture frames."));
    Serial.println(F("[CAM] >>> Hardware Checklist:"));
    Serial.println(F("[CAM] 1. Arduino IDE: Tools -> PSRAM must be 'Enabled'."));
    Serial.println(F("[CAM] 2. Reseat camera ribbon cable into FPC connector."));
    Serial.println(F("[CAM] 3. Power ESP32-CAM via 5V pin (not 3.3V FTDI pin)."));
    return false;
  }

  sensor_t* s = esp_camera_sensor_get();
  if (s != nullptr) {
    Serial.printf("[CAM] Sensor Model PID: 0x%02X\n", s->id.PID);
  }

  Serial.println(F("[CAM] Camera pipeline ready."));
  return true;
}

// =====================================================================================
// 9. WIFI CONNECTION
// =====================================================================================
void connectWiFi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  Serial.printf("[WiFi] Connecting to SSID: %s", WIFI_SSID);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 25) {
    delay(500);
    Serial.print(F("."));
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println();
    Serial.println(F("[WiFi] Connected successfully!"));
    Serial.print(F("[WiFi] ESP32-CAM IP Address: "));
    Serial.println(WiFi.localIP());

    startCameraServer();

    Serial.print(F("[CAM] Stream URL: http://"));
    Serial.print(WiFi.localIP());
    Serial.println(F("/stream"));

    Serial.print(F("[CAM] Snapshot URL: http://"));
    Serial.print(WiFi.localIP());
    Serial.println(F("/capture"));
  } else {
    Serial.println();
    Serial.println(F("[WiFi] Initial connection failed. Will auto-retry in loop."));
  }
}

// =====================================================================================
// 10. SETUP & MAIN LOOP
// =====================================================================================
void setup() {
  WRITE_PERI_REG(RTC_CNTL_BROWN_OUT_REG, 0); // Disable brownout detector
  Serial.begin(115200);
  delay(1000);

  pinMode(PIN_VISION_TRIGGER_OUT, OUTPUT);
  pinMode(PIN_FLASH_LED, OUTPUT);
  digitalWrite(PIN_VISION_TRIGGER_OUT, LOW);
  digitalWrite(PIN_FLASH_LED, LOW);

  cameraMutex = xSemaphoreCreateMutex();

  Serial.println(F("\n======================================================="));
  Serial.println(F(" STMS - ESP32-CAM Adaptive Vision Node"));
  Serial.println(F("======================================================="));

  if (!initializeCamera()) {
    clearVisionConfirmation();
    while (true) {
      delay(2000);
      Serial.println(F("[CAM] Halted: Camera hardware not delivering frames."));
    }
  }

  connectWiFi();
}

void loop() {
  unsigned long now = millis();

  // Periodic Wi-Fi reconnection check
  if (now - lastWifiCheckTime >= WIFI_CHECK_INTERVAL_MS) {
    lastWifiCheckTime = now;
    if (WiFi.status() != WL_CONNECTED) {
      Serial.println(F("[WiFi] Disconnected. Reconnecting..."));
      clearVisionConfirmation();
      WiFi.reconnect();
    }
  }

  // Vision TTL expiration check
  if (visionVerified && (now - lastVerifiedTime >= VISION_CONFIRMATION_TIMEOUT)) {
    Serial.println(F("[AI] Vision confirmation expired"));
    clearVisionConfirmation();
  }

  // Periodic frame inference snapshot upload
  if (WiFi.status() == WL_CONNECTED && (now - lastClassifyTime >= CLASSIFY_INTERVAL_MS)) {
    lastClassifyTime = now;
    classifyFrameWithBackend();
  }

  delay(10);
}

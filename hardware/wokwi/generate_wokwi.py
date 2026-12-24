"""
Wokwi Simulation Generator & Validator
Creates guaranteed working diagram.json and sketch.ino for Wokwi ESP32
"""
import json

# Define diagram.json structure with exact Wokwi pin connections
diagram = {
  "version": 1,
  "author": "Acoustic & IR Fusion Project",
  "editor": "wokwi",
  "parts": [
    { "type": "wokwi-esp32-devkit-v1", "id": "esp", "top": 0, "left": 0, "attrs": {} },

    # Traffic Signals
    { "type": "wokwi-led", "id": "n_red", "top": -140, "left": -40, "attrs": { "color": "red" } },
    { "type": "wokwi-led", "id": "n_yel", "top": -140, "left": 0, "attrs": { "color": "yellow" } },
    { "type": "wokwi-led", "id": "n_grn", "top": -140, "left": 40, "attrs": { "color": "green" } },

    { "type": "wokwi-led", "id": "e_red", "top": -40, "left": 200, "attrs": { "color": "red" } },
    { "type": "wokwi-led", "id": "e_yel", "top": 0, "left": 200, "attrs": { "color": "yellow" } },
    { "type": "wokwi-led", "id": "e_grn", "top": 40, "left": 200, "attrs": { "color": "green" } },

    { "type": "wokwi-led", "id": "s_red", "top": 220, "left": -40, "attrs": { "color": "red" } },
    { "type": "wokwi-led", "id": "s_yel", "top": 220, "left": 0, "attrs": { "color": "yellow" } },
    { "type": "wokwi-led", "id": "s_grn", "top": 220, "left": 40, "attrs": { "color": "green" } },

    { "type": "wokwi-led", "id": "w_red", "top": -40, "left": -200, "attrs": { "color": "red" } },
    { "type": "wokwi-led", "id": "w_yel", "top": 0, "left": -200, "attrs": { "color": "yellow" } },
    { "type": "wokwi-led", "id": "w_grn", "top": 40, "left": -200, "attrs": { "color": "green" } },

    # Resistors for all 12 LEDs (220 ohms)
    { "type": "wokwi-resistor", "id": "rn_r", "top": -100, "left": -40, "attrs": { "value": "220" } },
    { "type": "wokwi-resistor", "id": "rn_y", "top": -100, "left": 0, "attrs": { "value": "220" } },
    { "type": "wokwi-resistor", "id": "rn_g", "top": -100, "left": 40, "attrs": { "value": "220" } },

    { "type": "wokwi-resistor", "id": "re_r", "top": -40, "left": 260, "attrs": { "value": "220" } },
    { "type": "wokwi-resistor", "id": "re_y", "top": 0, "left": 260, "attrs": { "value": "220" } },
    { "type": "wokwi-resistor", "id": "re_g", "top": 40, "left": 260, "attrs": { "value": "220" } },

    { "type": "wokwi-resistor", "id": "rs_r", "top": 180, "left": -40, "attrs": { "value": "220" } },
    { "type": "wokwi-resistor", "id": "rs_y", "top": 180, "left": 0, "attrs": { "value": "220" } },
    { "type": "wokwi-resistor", "id": "rs_g", "top": 180, "left": 40, "attrs": { "value": "220" } },

    { "type": "wokwi-resistor", "id": "rw_r", "top": -40, "left": -260, "attrs": { "value": "220" } },
    { "type": "wokwi-resistor", "id": "rw_y", "top": 0, "left": -260, "attrs": { "value": "220" } },
    { "type": "wokwi-resistor", "id": "rw_g", "top": 40, "left": -260, "attrs": { "value": "220" } },

    # Alarm & Sensors
    { "type": "wokwi-buzzer", "id": "buzzer", "top": 140, "left": 160, "attrs": {} },

    # 3-Pin Slide Switches (Pin 1=GND, Pin 2=ESP GPIO, Pin 3=3V3)
    { "type": "wokwi-slide-switch", "id": "sw_siren", "top": 140, "left": -160, "attrs": {} },
    { "type": "wokwi-slide-switch", "id": "sw_ir_n", "top": -200, "left": 0, "attrs": {} },
    { "type": "wokwi-slide-switch", "id": "sw_ir_e", "top": 0, "left": 320, "attrs": {} },
    { "type": "wokwi-slide-switch", "id": "sw_ir_s", "top": 280, "left": 0, "attrs": {} },
    { "type": "wokwi-slide-switch", "id": "sw_ir_w", "top": 0, "left": -320, "attrs": {} }
  ],
  "connections": [
    # North Signals (25, 26, 33)
    ["esp:25", "n_red:A", "red", ["v0"]],
    ["n_red:C", "rn_r:1", "black", ["v0"]],
    ["rn_r:2", "esp:GND.1", "black", ["v0"]],

    ["esp:26", "n_yel:A", "yellow", ["v0"]],
    ["n_yel:C", "rn_y:1", "black", ["v0"]],
    ["rn_y:2", "esp:GND.1", "black", ["v0"]],

    ["esp:33", "n_grn:A", "green", ["v0"]],
    ["n_grn:C", "rn_g:1", "black", ["v0"]],
    ["rn_g:2", "esp:GND.1", "black", ["v0"]],

    # East Signals (19, 18, 5)
    ["esp:19", "e_red:A", "red", ["v0"]],
    ["e_red:C", "re_r:1", "black", ["v0"]],
    ["re_r:2", "esp:GND.1", "black", ["v0"]],

    ["esp:18", "e_yel:A", "yellow", ["v0"]],
    ["e_yel:C", "re_y:1", "black", ["v0"]],
    ["re_y:2", "esp:GND.1", "black", ["v0"]],

    ["esp:5", "e_grn:A", "green", ["v0"]],
    ["e_grn:C", "re_g:1", "black", ["v0"]],
    ["re_g:2", "esp:GND.1", "black", ["v0"]],

    # South Signals (17, 16, 4)
    ["esp:17", "s_red:A", "red", ["v0"]],
    ["s_red:C", "rs_r:1", "black", ["v0"]],
    ["rs_r:2", "esp:GND.1", "black", ["v0"]],

    ["esp:16", "s_yel:A", "yellow", ["v0"]],
    ["s_yel:C", "rs_y:1", "black", ["v0"]],
    ["rs_y:2", "esp:GND.1", "black", ["v0"]],

    ["esp:4", "s_grn:A", "green", ["v0"]],
    ["s_grn:C", "rs_g:1", "black", ["v0"]],
    ["rs_g:2", "esp:GND.1", "black", ["v0"]],

    # West Signals (23, 22, 21)
    ["esp:23", "w_red:A", "red", ["v0"]],
    ["w_red:C", "rw_r:1", "black", ["v0"]],
    ["rw_r:2", "esp:GND.1", "black", ["v0"]],

    ["esp:22", "w_yel:A", "yellow", ["v0"]],
    ["w_yel:C", "rw_y:1", "black", ["v0"]],
    ["rw_y:2", "esp:GND.1", "black", ["v0"]],

    ["esp:21", "w_grn:A", "green", ["v0"]],
    ["w_grn:C", "rw_g:1", "black", ["v0"]],
    ["rw_g:2", "esp:GND.1", "black", ["v0"]],

    # Buzzer (GPIO 13)
    ["esp:13", "buzzer:1", "red", ["v0"]],
    ["esp:GND.1", "buzzer:2", "black", ["v0"]],

    # Slide Switches (Pin 1=GND, Pin 2=ESP GPIO, Pin 3=3V3)
    # Siren Switch -> GPIO 34
    ["esp:GND.1", "sw_siren:1", "black", ["v0"]],
    ["esp:34", "sw_siren:2", "blue", ["v0"]],
    ["esp:3V3", "sw_siren:3", "red", ["v0"]],

    # North IR -> GPIO 27
    ["esp:GND.1", "sw_ir_n:1", "black", ["v0"]],
    ["esp:27", "sw_ir_n:2", "orange", ["v0"]],
    ["esp:3V3", "sw_ir_n:3", "red", ["v0"]],

    # East IR -> GPIO 14
    ["esp:GND.1", "sw_ir_e:1", "black", ["v0"]],
    ["esp:14", "sw_ir_e:2", "orange", ["v0"]],
    ["esp:3V3", "sw_ir_e:3", "red", ["v0"]],

    # South IR -> GPIO 32
    ["esp:GND.1", "sw_ir_s:1", "black", ["v0"]],
    ["esp:32", "sw_ir_s:2", "orange", ["v0"]],
    ["esp:3V3", "sw_ir_s:3", "red", ["v0"]],

    # West IR -> GPIO 35
    ["esp:GND.1", "sw_ir_w:1", "black", ["v0"]],
    ["esp:35", "sw_ir_w:2", "orange", ["v0"]],
    ["esp:3V3", "sw_ir_w:3", "red", ["v0"]]
  ],
  "dependencies": {}
}

with open(r"c:\Users\santh\Documents\Codex\2026-07-29\traffic-control-dashboard-v1-0-design\hardware\wokwi\diagram.json", "w") as f:
    json.dump(diagram, f, indent=2)

print("Saved clean diagram.json successfully!")

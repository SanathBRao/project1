"""
Generate 100% clean Wokwi diagram.json without floating resistors.
Direct LED anode to GPIO, cathode to GND.1 / GND.2.
"""
import json

diagram = {
  "version": 1,
  "author": "Acoustic & IR Fusion Project",
  "editor": "wokwi",
  "parts": [
    { "type": "wokwi-esp32-devkit-v1", "id": "esp", "top": 0, "left": 0, "attrs": {} },

    # North Traffic Signals
    { "type": "wokwi-led", "id": "n_red", "top": -140, "left": -50, "attrs": { "color": "red" } },
    { "type": "wokwi-led", "id": "n_yel", "top": -140, "left": 0, "attrs": { "color": "yellow" } },
    { "type": "wokwi-led", "id": "n_grn", "top": -140, "left": 50, "attrs": { "color": "green" } },

    # East Traffic Signals
    { "type": "wokwi-led", "id": "e_red", "top": -50, "left": 180, "attrs": { "color": "red" } },
    { "type": "wokwi-led", "id": "e_yel", "top": 0, "left": 180, "attrs": { "color": "yellow" } },
    { "type": "wokwi-led", "id": "e_grn", "top": 50, "left": 180, "attrs": { "color": "green" } },

    # South Traffic Signals
    { "type": "wokwi-led", "id": "s_red", "top": 200, "left": -50, "attrs": { "color": "red" } },
    { "type": "wokwi-led", "id": "s_yel", "top": 200, "left": 0, "attrs": { "color": "yellow" } },
    { "type": "wokwi-led", "id": "s_grn", "top": 200, "left": 50, "attrs": { "color": "green" } },

    # West Traffic Signals
    { "type": "wokwi-led", "id": "w_red", "top": -50, "left": -180, "attrs": { "color": "red" } },
    { "type": "wokwi-led", "id": "w_yel", "top": 0, "left": -180, "attrs": { "color": "yellow" } },
    { "type": "wokwi-led", "id": "w_grn", "top": 50, "left": -180, "attrs": { "color": "green" } },

    # Alarm & Sensors
    { "type": "wokwi-buzzer", "id": "buzzer", "top": 140, "left": 140, "attrs": {} },

    # Slide Switches (Pin 1=GND, Pin 2=ESP GPIO, Pin 3=3V3)
    { "type": "wokwi-slide-switch", "id": "sw_siren", "top": 140, "left": -140, "attrs": {} },
    { "type": "wokwi-slide-switch", "id": "sw_ir_n", "top": -200, "left": 0, "attrs": {} },
    { "type": "wokwi-slide-switch", "id": "sw_ir_e", "top": 0, "left": 260, "attrs": {} },
    { "type": "wokwi-slide-switch", "id": "sw_ir_s", "top": 260, "left": 0, "attrs": {} },
    { "type": "wokwi-slide-switch", "id": "sw_ir_w", "top": 0, "left": -260, "attrs": {} }
  ],
  "connections": [
    # North Traffic Signals (25, 26, 33)
    ["esp:25", "n_red:A", "red", ["v0"]],
    ["n_red:C", "esp:GND.1", "black", ["v0"]],

    ["esp:26", "n_yel:A", "yellow", ["v0"]],
    ["n_yel:C", "esp:GND.1", "black", ["v0"]],

    ["esp:33", "n_grn:A", "green", ["v0"]],
    ["n_grn:C", "esp:GND.1", "black", ["v0"]],

    # East Traffic Signals (19, 18, 5)
    ["esp:19", "e_red:A", "red", ["v0"]],
    ["e_red:C", "esp:GND.1", "black", ["v0"]],

    ["esp:18", "e_yel:A", "yellow", ["v0"]],
    ["e_yel:C", "esp:GND.1", "black", ["v0"]],

    ["esp:5", "e_grn:A", "green", ["v0"]],
    ["e_grn:C", "esp:GND.1", "black", ["v0"]],

    # South Traffic Signals (17, 16, 4)
    ["esp:17", "s_red:A", "red", ["v0"]],
    ["s_red:C", "esp:GND.2", "black", ["v0"]],

    ["esp:16", "s_yel:A", "yellow", ["v0"]],
    ["s_yel:C", "esp:GND.2", "black", ["v0"]],

    ["esp:4", "s_grn:A", "green", ["v0"]],
    ["s_grn:C", "esp:GND.2", "black", ["v0"]],

    # West Traffic Signals (23, 22, 21)
    ["esp:23", "w_red:A", "red", ["v0"]],
    ["w_red:C", "esp:GND.2", "black", ["v0"]],

    ["esp:22", "w_yel:A", "yellow", ["v0"]],
    ["w_yel:C", "esp:GND.2", "black", ["v0"]],

    ["esp:21", "w_grn:A", "green", ["v0"]],
    ["w_grn:C", "esp:GND.2", "black", ["v0"]],

    # Buzzer (GPIO 13)
    ["esp:13", "buzzer:1", "red", ["v0"]],
    ["esp:GND.2", "buzzer:2", "black", ["v0"]],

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
    ["esp:GND.2", "sw_ir_s:1", "black", ["v0"]],
    ["esp:32", "sw_ir_s:2", "orange", ["v0"]],
    ["esp:3V3", "sw_ir_s:3", "red", ["v0"]],

    # West IR -> GPIO 35
    ["esp:GND.2", "sw_ir_w:1", "black", ["v0"]],
    ["esp:35", "sw_ir_w:2", "orange", ["v0"]],
    ["esp:3V3", "sw_ir_w:3", "red", ["v0"]]
  ],
  "dependencies": {}
}

with open(r"c:\Users\santh\Documents\Codex\2026-07-29\traffic-control-dashboard-v1-0-design\hardware\wokwi\diagram.json", "w") as f:
    json.dump(diagram, f, indent=2)

print("Generated diagram.json without floating resistors!")

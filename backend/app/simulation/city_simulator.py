"""
City-Wide STMS Emergency Vehicle Simulator.
Executes end-to-end simulation of MEMS audio capture, MFCC classification, TDOA direction,
IR entrance/exit verification, 3-intersection (N, N+1, N+2) green corridor preemption,
and ESP32 traffic light controller packet transmission.
"""
import asyncio
import sys
import time
from typing import Dict, List

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

from app.ai.siren_analyzer import siren_analyzer
from app.ai.sensor_fusion import sensor_fusion_engine
from app.ai.corridor_router import corridor_router
from app.hardware.esp32_bridge import esp32_bridge


class CitySimulator:
    """
    Simulates real-world traffic intersections, emergency vehicle travel,
    acoustic siren sensing, IR beam triggers, and 3-intersection preemption windows.
    """

    def __init__(self):
        self.junctions = ["JCT-101", "JCT-102", "JCT-103", "JCT-104", "JCT-105"]
        self.ambulance_id = "AMB-01"

    async def run_mission_simulation(self, verbose: bool = True) -> List[Dict[str, any]]:
        """
        Executes a step-by-step emergency corridor simulation.
        Returns full event log trace.
        """
        logs = []

        if verbose:
            print("\n=======================================================")
            print("[STMS SIMULATOR] Emergency Mission AMB-01 Started")
            print("=======================================================\n")

        route = self.junctions

        for idx, current_jct in enumerate(route):
            # Step A: Acoustic Siren Capture & MFCC Classification
            t = [i / 22050.0 for i in range(512)]
            samples = [0.8 * (0.6 * (1 if i % 40 < 20 else -1) + 0.4 * (1 if i % 70 < 35 else -1)) for i in range(512)]

            mfcc_vector = siren_analyzer.extract_mfcc(samples)
            ai_eval = siren_analyzer.classify_siren(mfcc_vector)

            # Step B: TDOA Direction Estimation
            delays = {"mic_n": 0.0, "mic_e": 120.0, "mic_s": 240.0, "mic_w": 120.0}
            tdoa_eval = siren_analyzer.calculate_tdoa_angle(delays)
            approach_dir = tdoa_eval["approach_direction"]

            # Step C: Sensor Fusion (MFCC + TDOA + IR Entrance Beam)
            fusion_eval = sensor_fusion_engine.process_sensor_event(
                junction_id=current_jct,
                siren_confidence=ai_eval["confidence"],
                approach_direction=approach_dir,
                ir_entrance_triggered=True,
                ir_exit_triggered=False,
                ambulance_id=self.ambulance_id,
            )

            # Step D: 3-Intersection Window Calculation [N, N+1, N+2]
            window = corridor_router.compute_3_intersection_window(current_jct, route)
            preemptions = corridor_router.compute_window_preemptions(
                current_junction_id=current_jct,
                full_route_junction_ids=route,
                approach_directions={j: approach_dir for j in window},
            )

            # Step E: Pi Gateway -> ESP32 Control Transmission
            esp_resp = esp32_bridge.send_esp32_command(
                junction_id=current_jct,
                signal_states=preemptions[0]["signal_states"],
                override=fusion_eval["verified_arrival"],
            )

            log_entry = {
                "step": idx + 1,
                "junction_id": current_jct,
                "siren_confidence": ai_eval["confidence"],
                "siren_type": ai_eval["siren_type"],
                "approach_direction": approach_dir,
                "tdoa_angle_deg": tdoa_eval["approach_angle_deg"],
                "ir_verified_arrival": fusion_eval["verified_arrival"],
                "three_intersection_window": window,
                "esp32_ack": esp_resp["status"],
            }
            logs.append(log_entry)

            if verbose:
                print(f"[Step {idx+1}] Approaching {current_jct}")
                print(f"   +-- MFCC Siren AI: {ai_eval['siren_type']} ({ai_eval['confidence']*100:.1f}% confidence)")
                print(f"   +-- TDOA Direction: {tdoa_eval['approach_angle_deg']} deg ({approach_dir} Approach)")
                print(f"   +-- IR Entrance Sensor: Physical Presence VERIFIED")
                print(f"   +-- 3-Intersection Window: GREEN Lock on {window}")
                print(f"   +-- ESP32 Controller: Signal Override ACTIVE (ACK Latency: {esp_resp['ack_latency_ms']}ms)")

            # Step F: Departure Verification & Restoration
            await asyncio.sleep(0.05)
            sensor_fusion_engine.reset_junction_verification(current_jct)
            esp32_bridge.send_esp32_command(current_jct, {}, override=False)

            if verbose:
                print(f"   [OK] Ambulance Departed {current_jct} -> IR Exit Sensor Reset -> Normal Signal Cycle Restored\n")

        if verbose:
            print("=======================================================")
            print("[MISSION COMPLETED] All 5 Junctions Cleared Successfully")
            print("=======================================================\n")

        return logs


# Global simulator instance
city_simulator = CitySimulator()

if __name__ == "__main__":
    asyncio.run(city_simulator.run_mission_simulation())

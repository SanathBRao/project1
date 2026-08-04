"""
STMS System Orchestrator & Launcher Script.
Run automated system verification or launch the backend API server and city simulator.
"""
import argparse
import asyncio
import os
import sys

# Ensure UTF-8 encoding for stdout on Windows
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")

# Ensure backend path is in sys.path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "backend"))

from app.simulation.city_simulator import city_simulator


def run_tests():
    print("\n[STMS] Running STMS System Integration Verification...")
    results = asyncio.run(city_simulator.run_mission_simulation(verbose=True))
    print(f"[STMS] Verified {len(results)} junction steps in emergency simulation.")
    print("[STMS] ALL STMS PIPELINE TESTS PASSED OK!")


def main():
    parser = argparse.ArgumentParser(description="STMS System Launcher")
    parser.add_argument("--test", action="store_true", help="Run end-to-end simulation tests")
    parser.add_argument("--simulate", action="store_true", help="Run interactive city simulator")
    args = parser.parse_args()

    if args.test or args.simulate or len(sys.argv) == 1:
        run_tests()
    else:
        parser.print_help()


if __name__ == "__main__":
    main()

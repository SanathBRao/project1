"""
Verification script for C:\\Users\\santh\\Downloads\\siren\\sounds dataset.
"""
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from app.ai.siren_analyzer import siren_analyzer

BASE_DIR = r"C:\Users\santh\Downloads\siren\sounds"

def main():
    print("=" * 70, flush=True)
    print("[SIREN DATASET VERIFICATION] Testing on Siren Folder Audio Files", flush=True)
    print("=" * 70, flush=True)

    print("\n--- 1. Ambulance Siren Audio Files ---", flush=True)
    for i in [1, 25, 50, 100, 150, 200]:
        path = os.path.join(BASE_DIR, "ambulance", f"sound_{i}.wav")
        if os.path.exists(path):
            r = siren_analyzer.classify_wav_file(path)
            status = "PASSED" if r["is_ambulance"] else "FAILED"
            print(f"  sound_{i}.wav -> {r['siren_type']} ({r['confidence']}% confidence) [Siren Prob: {r['siren_probability']}%] | Status: {status}", flush=True)

    print("\n--- 2. Firetruck Siren Audio Files ---", flush=True)
    for i in [201, 225, 250, 300, 350, 400]:
        path = os.path.join(BASE_DIR, "firetruck", f"sound_{i}.wav")
        if os.path.exists(path):
            r = siren_analyzer.classify_wav_file(path)
            status = "PASSED" if r["is_ambulance"] else "FAILED"
            print(f"  sound_{i}.wav -> {r['siren_type']} ({r['confidence']}% confidence) [Siren Prob: {r['siren_probability']}%] | Status: {status}", flush=True)

    print("\n--- 3. Traffic Noise Audio Files (Non-Emergency) ---", flush=True)
    for i in [401, 425, 450, 500, 550, 600]:
        path = os.path.join(BASE_DIR, "traffic", f"sound_{i}.wav")
        if os.path.exists(path):
            r = siren_analyzer.classify_wav_file(path)
            status = "PASSED (Correctly Ignored)" if not r["is_ambulance"] else "FALSE POSITIVE"
            print(f"  sound_{i}.wav -> {r['siren_type']} ({r['confidence']}% confidence) [Siren Prob: {r['siren_probability']}%] | Status: {status}", flush=True)

    print("=" * 70, flush=True)

if __name__ == "__main__":
    main()

"""
Verification Test Script: Evaluates SirenAnalyzer on real UrbanSound8K WAV files from disk.
"""
import os
import sys
import csv

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from app.ai.siren_analyzer import siren_analyzer

URBAN_DATASET_DIR = r"C:\Users\santh\Downloads\urban"
CSV_PATH = os.path.join(URBAN_DATASET_DIR, "UrbanSound8K.csv")


def main():
    print("=" * 70)
    print("[STMS AI VERIFICATION] Testing SirenAnalyzer on Real UrbanSound8K WAV Files")
    print("=" * 70)

    siren_samples = []
    non_siren_samples = []

    with open(CSV_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            fold_str = f"fold{row['fold']}"
            fname = row["slice_file_name"]
            path = os.path.join(URBAN_DATASET_DIR, fold_str, fname)
            if not os.path.exists(path):
                continue
            if row["class"] == "siren" and len(siren_samples) < 5:
                siren_samples.append((path, row["slice_file_name"]))
            elif row["class"] != "siren" and len(non_siren_samples) < 5:
                non_siren_samples.append((path, row["class"], row["slice_file_name"]))

    print("\n--- 1. Testing Genuine Urban Siren WAV Audio Files ---")
    for path, fname in siren_samples:
        res = siren_analyzer.classify_wav_file(path)
        status = "PASSED (Siren Detected)" if res["is_ambulance"] else "FAILED"
        print(f"File: {fname}")
        print(f"  -> Model: {res['model']}")
        print(f"  -> Prediction: {res['siren_type']} (Confidence: {res['confidence']}%) | Status: {status}")
        print(f"  -> MFCC Vector: {res['mfcc_vector'][:5]}...\n")

    print("--- 2. Testing Non-Siren Urban Noise WAV Audio Files (Car Horn, Air Conditioner, Dog Bark, etc.) ---")
    for path, true_class, fname in non_siren_samples:
        res = siren_analyzer.classify_wav_file(path)
        status = "PASSED (Correctly Ignored)" if not res["is_ambulance"] else "FALSE POSITIVE"
        print(f"File: {fname} (True Class: {true_class})")
        print(f"  -> Model: {res['model']}")
        print(f"  -> Prediction: {res['siren_type']} (Confidence: {res['confidence']}%) | Status: {status}\n")

    print("=" * 70)
    print("[STMS AI VERIFICATION COMPLETE]")
    print("=" * 70)


if __name__ == "__main__":
    main()

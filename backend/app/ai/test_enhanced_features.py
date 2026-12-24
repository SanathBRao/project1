"""
Enhanced Acoustic Feature Extractor Test Script.
Extracts 60 rich acoustic features per audio sample:
 - MFCC Mean (13) + MFCC Std (13)
 - Delta MFCC Mean (13) + Delta MFCC Std (13)
 - Spectral Centroid Mean & Std (2)
 - Spectral Rolloff Mean & Std (2)
 - Zero Crossing Rate Mean & Std (2)
 - RMS Energy Mean & Std (2)
Evaluates ExtraTrees & MLP Classifiers on combined Urban + Siren dataset.
"""
import os
import sys
import glob
import csv
import json
import numpy as np
import librosa
import joblib
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score, confusion_matrix

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

URBAN_DATASET_DIR = r"C:\Users\santh\Downloads\urban"
URBAN_CSV_PATH    = os.path.join(URBAN_DATASET_DIR, "UrbanSound8K.csv")
SIREN_DATASET_DIR = r"C:\Users\santh\Downloads\siren\sounds"
MODELS_DIR        = os.path.join(os.path.dirname(__file__), "models")
ENHANCED_CACHE    = os.path.join(MODELS_DIR, "enhanced_features_cache.npz")


def extract_rich_acoustic_features(file_path: str) -> np.ndarray:
    """
    Extracts 60 acoustic features per audio file:
    - 13 MFCC means + 13 MFCC stds
    - 13 Delta MFCC means + 13 Delta MFCC stds
    - Spectral Centroid (mean, std)
    - Spectral Rolloff (mean, std)
    - Zero Crossing Rate (mean, std)
    - RMS Energy (mean, std)
    """
    try:
        y, sr = librosa.load(file_path, sr=22050, duration=4.0)
        if len(y) < 2048:
            y = np.pad(y, (0, 2048 - len(y)))

        mfccs = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
        mfcc_mean = np.mean(mfccs, axis=1)
        mfcc_std = np.std(mfccs, axis=1)

        delta_mfccs = librosa.feature.delta(mfccs)
        delta_mean = np.mean(delta_mfccs, axis=1)
        delta_std = np.std(delta_mfccs, axis=1)

        spec_cent = librosa.feature.spectral_centroid(y=y, sr=sr)
        cent_mean, cent_std = float(np.mean(spec_cent)), float(np.std(spec_cent))

        spec_roll = librosa.feature.spectral_rolloff(y=y, sr=sr)
        roll_mean, roll_std = float(np.mean(spec_roll)), float(np.std(spec_roll))

        zcr = librosa.feature.zero_crossing_rate(y)
        zcr_mean, zcr_std = float(np.mean(zcr)), float(np.std(zcr))

        rms = librosa.feature.rms(y=y)
        rms_mean, rms_std = float(np.mean(rms)), float(np.std(rms))

        feature_vector = np.hstack([
            mfcc_mean, mfcc_std,
            delta_mean, delta_std,
            cent_mean, cent_std,
            roll_mean, roll_std,
            zcr_mean, zcr_std,
            rms_mean, rms_std
        ])

        return feature_vector
    except Exception as e:
        print(f"Error processing {os.path.basename(file_path)}: {e}", flush=True)
        return None


def load_or_extract_enhanced_dataset():
    if os.path.exists(ENHANCED_CACHE):
        print(f"[STMS AI] Loading cached 60-feature dataset from: {ENHANCED_CACHE}", flush=True)
        data = np.load(ENHANCED_CACHE)
        return data["X"], data["y"]

    print("=" * 70, flush=True)
    print("[STMS AI] Extracting 60 Rich Acoustic Features across Siren & Urban Datasets...", flush=True)
    print("=" * 70, flush=True)

    siren_pos = []
    siren_neg = []

    for p in sorted(glob.glob(os.path.join(SIREN_DATASET_DIR, "ambulance", "*.wav"))):
        siren_pos.append(p)
    for p in sorted(glob.glob(os.path.join(SIREN_DATASET_DIR, "firetruck", "*.wav"))):
        siren_pos.append(p)
    for p in sorted(glob.glob(os.path.join(SIREN_DATASET_DIR, "traffic", "*.wav"))):
        siren_neg.append(p)

    urban_siren = []
    urban_neg = []
    with open(URBAN_CSV_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            fold_str = "fold" + str(row["fold"])
            fname = row["slice_file_name"]
            path = os.path.join(URBAN_DATASET_DIR, fold_str, fname)
            if not os.path.exists(path):
                continue
            if row["class"] == "siren":
                urban_siren.append(path)
            else:
                urban_neg.append(path)

    np.random.seed(42)
    sample_count = min(len(urban_neg), len(urban_siren))
    urban_neg_sampled = list(np.random.choice(urban_neg, size=sample_count, replace=False))

    all_pos = siren_pos + urban_siren
    all_neg = siren_neg + urban_neg_sampled

    print(f"[STMS AI] Total Emergency Siren Files: {len(all_pos)}", flush=True)
    print(f"[STMS AI] Total Non-Siren Noise Files: {len(all_neg)}", flush=True)

    X, y = [], []

    print("\nExtracting 60 features for Emergency Siren audio files...", flush=True)
    for idx, path in enumerate(all_pos):
        if (idx + 1) % 200 == 0 or (idx + 1) == len(all_pos):
            print(f"  Processed {idx + 1}/{len(all_pos)} sirens...", flush=True)
        feat = extract_rich_acoustic_features(path)
        if feat is not None:
            X.append(feat)
            y.append(1)

    print("\nExtracting 60 features for Non-Siren Noise audio files...", flush=True)
    for idx, path in enumerate(all_neg):
        if (idx + 1) % 200 == 0 or (idx + 1) == len(all_neg):
            print(f"  Processed {idx + 1}/{len(all_neg)} noise samples...", flush=True)
        feat = extract_rich_acoustic_features(path)
        if feat is not None:
            X.append(feat)
            y.append(0)

    X = np.array(X)
    y = np.array(y)

    indices = np.arange(len(X))
    np.random.shuffle(indices)
    X, y = X[indices], y[indices]

    np.savez_compressed(ENHANCED_CACHE, X=X, y=y)
    print(f"[STMS AI] Saved 60-feature dataset cache to: {ENHANCED_CACHE}", flush=True)
    return X, y


def main():
    X, y = load_or_extract_enhanced_dataset()
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

    print(f"\nDataset Shape: X_train={X_train.shape}, X_test={X_test.shape}", flush=True)

    print("\n[STMS AI] Training ExtraTrees Classifier (60 Acoustic Features)...", flush=True)
    clf = ExtraTreesClassifier(n_estimators=250, max_depth=22, random_state=42)
    clf.fit(X_train, y_train)

    y_pred = clf.predict(X_test)
    y_prob = clf.predict_proba(X_test)[:, 1]

    acc = accuracy_score(y_test, y_pred)
    print("=" * 70, flush=True)
    print(f"ENHANCED MODEL VALIDATION ACCURACY: {acc * 100:.2f}%", flush=True)
    print("=" * 70, flush=True)
    print(classification_report(y_test, y_pred, target_names=["Non-Siren Noise", "Emergency Siren"]), flush=True)

    siren_test_indices = np.where(y_test == 1)[0]
    siren_probs = y_prob[siren_test_indices]
    mean_siren_conf = np.mean(siren_probs) * 100.0
    high_conf_pct = (np.sum(siren_probs >= 0.85) / len(siren_probs)) * 100.0

    print(f"\n[CONFIDENCE METRICS - ENHANCED 60-FEATURE MODEL]", flush=True)
    print(f"  - Average Siren Detection Confidence: {mean_siren_conf:.1f}%", flush=True)
    print(f"  - % of Sirens Detected at High Confidence (>=85%): {high_conf_pct:.1f}%", flush=True)
    print("=" * 70, flush=True)


if __name__ == "__main__":
    main()

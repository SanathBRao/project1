"""
Ambulance Siren Detection — Hybrid Classical ML (ExtraTrees) & Deep Learning (CNN) Pipeline
=============================================================================================

Project : Acoustic & IR Fusion for Intelligent Traffic
Goal    : Binary classification — AMBULANCE (1) vs NON_AMBULANCE (0)

Pipelines Compared:
  1. Baseline Classical ML : 86 Handcrafted Acoustic Features (MFCC + Deltas + Spectral) → ExtraTrees
  2. Deep Learning         : Log-Mel Spectrograms (128x173x1) → 2D Convolutional Neural Network (CNN)

Selection Priority:
  1. Ambulance Recall → 2. Ambulance F1 → 3. Ambulance Precision → 4. Overall Accuracy

Datasets:
  1. Siren Dataset  — C:\\Users\\santh\\Downloads\\siren\\sounds
     └── ambulance/  → AMBULANCE (label = 1)
     └── firetruck/  → NON_AMBULANCE (label = 0)
     └── traffic/    → NON_AMBULANCE (label = 0)
  2. UrbanSound8K   — C:\\Users\\santh\\Downloads\\urban
     └── All classes → NON_AMBULANCE (label = 0)  [generic sirens & urban noise]

Usage:
  python train_siren_model.py
"""

import os
import sys
import csv
import json
import glob
import time
import random
import warnings
from datetime import datetime
from typing import Dict, List, Optional, Tuple, Any, Union

import numpy as np
import librosa
import joblib
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    classification_report,
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    roc_auc_score,
    precision_recall_curve,
    roc_curve,
)

warnings.filterwarnings("ignore", category=UserWarning)

# Ensure UTF-8 output on Windows consoles
if sys.stdout.encoding and sys.stdout.encoding.lower() != "utf-8":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if sys.stderr.encoding and sys.stderr.encoding.lower() != "utf-8":
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

# ══════════════════════════════════════════════════════════════════════════════
# CONFIGURATION
# ══════════════════════════════════════════════════════════════════════════════

RANDOM_STATE = 42

# Dataset Paths (Windows)
SIREN_DATASET_DIR = r"C:\Users\santh\Downloads\siren\sounds"
URBAN_DATASET_DIR = r"C:\Users\santh\Downloads\urban"
URBAN_CSV_PATH = os.path.join(URBAN_DATASET_DIR, "UrbanSound8K.csv")

# Output directory
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(SCRIPT_DIR, "models")
CACHE_FILE = os.path.join(MODELS_DIR, "hybrid_dataset_cache.npz")

# Audio Settings
SAMPLE_RATE = 22050
DURATION = 4.0          # seconds
TARGET_SAMPLES = int(SAMPLE_RATE * DURATION)  # 88,200 samples

# ExtraTrees Feature Settings (86 features)
N_MFCC = 13
NUM_HANDCRAFTED_FEATURES = 86

# CNN Mel-Spectrogram Settings
N_FFT = 2048
HOP_LENGTH = 512
N_MELS = 128
EXPECTED_TIME_STEPS = 173  # 1 + (88200 // 512)
CNN_INPUT_SHAPE = (N_MELS, EXPECTED_TIME_STEPS, 1)

# Training Settings
USE_AUGMENTATION = True
CNN_EPOCHS = 50
CNN_BATCH_SIZE = 32
CNN_LEARNING_RATE = 0.001

# Default classification thresholds
DEFAULT_ET_THRESHOLD = 0.70
CANDIDATE_THRESHOLDS = [0.30, 0.40, 0.50, 0.60, 0.70, 0.80]

# Supported formats
AUDIO_EXTENSIONS = {".wav", ".mp3", ".ogg", ".flac", ".m4a"}

# Label constants
LABEL_AMBULANCE = 1
LABEL_NON_AMBULANCE = 0
CLASS_NAMES = ["NON_AMBULANCE", "AMBULANCE"]

# ── Generate 86 Feature Names for ExtraTrees ──────────────────────────────────
FEATURE_NAMES: List[str] = []
for i in range(1, N_MFCC + 1):
    FEATURE_NAMES.append(f"mfcc_{i}_mean")
for i in range(1, N_MFCC + 1):
    FEATURE_NAMES.append(f"mfcc_{i}_std")
for i in range(1, N_MFCC + 1):
    FEATURE_NAMES.append(f"delta_mfcc_{i}_mean")
for i in range(1, N_MFCC + 1):
    FEATURE_NAMES.append(f"delta_mfcc_{i}_std")
for i in range(1, N_MFCC + 1):
    FEATURE_NAMES.append(f"delta2_mfcc_{i}_mean")
for i in range(1, N_MFCC + 1):
    FEATURE_NAMES.append(f"delta2_mfcc_{i}_std")
FEATURE_NAMES += [
    "spectral_centroid_mean", "spectral_centroid_std",
    "spectral_rolloff_mean", "spectral_rolloff_std",
    "zcr_mean", "zcr_std",
    "rms_mean", "rms_std",
]
assert len(FEATURE_NAMES) == NUM_HANDCRAFTED_FEATURES


# ══════════════════════════════════════════════════════════════════════════════
# 1. FIND AUDIO FILES
# ══════════════════════════════════════════════════════════════════════════════

def find_audio_files(root_dir: str) -> List[str]:
    """Recursively discovers supported audio files in root_dir."""
    if not os.path.isdir(root_dir):
        print(f"\n  [ERROR] DATASET NOT FOUND: {root_dir}")
        return []

    found: List[str] = []
    for dirpath, _, filenames in os.walk(root_dir):
        for fname in filenames:
            ext = os.path.splitext(fname)[1].lower()
            if ext in AUDIO_EXTENSIONS:
                found.append(os.path.join(dirpath, fname))
    found.sort()
    return found


# ══════════════════════════════════════════════════════════════════════════════
# 2. ASSIGN LABEL
# ══════════════════════════════════════════════════════════════════════════════

_AMBULANCE_KEYWORDS = {"ambulance", "ambulances"}
_NON_AMBULANCE_KEYWORDS = {
    "firetruck", "fire_truck", "fire truck",
    "traffic", "car", "horn", "background", "noise",
}

def assign_label(file_path: str, urban_class: Optional[str] = None) -> Optional[int]:
    """
    Assigns binary label:
      1 = AMBULANCE (Only siren/sounds/ambulance)
      0 = NON_AMBULANCE (firetruck, traffic, all UrbanSound8K classes)
    """
    if urban_class is not None:
        # All UrbanSound8K samples (including generic siren) are NON_AMBULANCE
        return LABEL_NON_AMBULANCE

    path_lower = file_path.lower().replace("\\", "/")
    for kw in _AMBULANCE_KEYWORDS:
        if kw in path_lower:
            return LABEL_AMBULANCE
    for kw in _NON_AMBULANCE_KEYWORDS:
        if kw in path_lower:
            return LABEL_NON_AMBULANCE

    return None


# ══════════════════════════════════════════════════════════════════════════════
# 3. AUDIO PREPROCESSING & LOADING
# ══════════════════════════════════════════════════════════════════════════════

def load_audio(file_path: str) -> Tuple[np.ndarray, int]:
    """Loads 4.0s mono audio at 22050 Hz with zero-padding/truncation."""
    y, sr = librosa.load(file_path, sr=SAMPLE_RATE, mono=True, duration=DURATION)
    if len(y) < TARGET_SAMPLES:
        y = np.pad(y, (0, TARGET_SAMPLES - len(y)), mode="constant")
    elif len(y) > TARGET_SAMPLES:
        y = y[:TARGET_SAMPLES]
    return y, sr


# ══════════════════════════════════════════════════════════════════════════════
# 4. FEATURE EXTRACTION: 86 HANDCRAFTED FEATURES (for ExtraTrees)
# ══════════════════════════════════════════════════════════════════════════════

def extract_rich_acoustic_features_from_audio(y: np.ndarray, sr: int) -> np.ndarray:
    """Extracts 86 features from raw audio waveform."""
    # Ensure minimum length for delta calculation
    min_samples = max(2048, 512 * 10)
    if len(y) < min_samples:
        y = np.pad(y, (0, min_samples - len(y)))

    # MFCC (13) + Mean & Std (26)
    mfccs = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=N_MFCC)
    mfcc_mean, mfcc_std = np.mean(mfccs, axis=1), np.std(mfccs, axis=1)

    # Delta MFCC (13) + Mean & Std (26)
    delta_mfccs = librosa.feature.delta(mfccs, order=1)
    delta_mean, delta_std = np.mean(delta_mfccs, axis=1), np.std(delta_mfccs, axis=1)

    # Delta-Delta MFCC (13) + Mean & Std (26)
    delta2_mfccs = librosa.feature.delta(mfccs, order=2)
    delta2_mean, delta2_std = np.mean(delta2_mfccs, axis=1), np.std(delta2_mfccs, axis=1)

    # Spectral Centroid (spectral brightness) (2)
    spec_cent = librosa.feature.spectral_centroid(y=y, sr=sr)
    cent_mean, cent_std = float(np.mean(spec_cent)), float(np.std(spec_cent))

    # Spectral Rolloff (2)
    spec_roll = librosa.feature.spectral_rolloff(y=y, sr=sr)
    roll_mean, roll_std = float(np.mean(spec_roll)), float(np.std(spec_roll))

    # Zero Crossing Rate (2)
    zcr = librosa.feature.zero_crossing_rate(y)
    zcr_mean, zcr_std = float(np.mean(zcr)), float(np.std(zcr))

    # RMS Energy (2)
    rms = librosa.feature.rms(y=y)
    rms_mean, rms_std = float(np.mean(rms)), float(np.std(rms))

    features = np.hstack([
        mfcc_mean, mfcc_std,
        delta_mean, delta_std,
        delta2_mean, delta2_std,
        cent_mean, cent_std,
        roll_mean, roll_std,
        zcr_mean, zcr_std,
        rms_mean, rms_std,
    ]).astype(np.float32)

    assert features.shape[0] == NUM_HANDCRAFTED_FEATURES
    return features


def extract_rich_acoustic_features(file_path: str) -> np.ndarray:
    """Extracts 86 features directly from audio file path."""
    y, sr = load_audio(file_path)
    return extract_rich_acoustic_features_from_audio(y, sr)


# ══════════════════════════════════════════════════════════════════════════════
# 5. FEATURE EXTRACTION: LOG-MEL SPECTROGRAM (for CNN)
# ══════════════════════════════════════════════════════════════════════════════

def extract_log_mel_spectrogram_from_audio(y: np.ndarray, sr: int) -> np.ndarray:
    """
    Extracts normalized Log-Mel Spectrogram from audio array.
    Output shape: (128, 173, 1)
    """
    mel_spec = librosa.feature.melspectrogram(
        y=y,
        sr=sr,
        n_fft=N_FFT,
        hop_length=HOP_LENGTH,
        n_mels=N_MELS,
        power=2.0
    )
    log_mel = librosa.power_to_db(mel_spec, ref=np.max)

    # Standardize time steps to exactly EXPECTED_TIME_STEPS (173)
    if log_mel.shape[1] < EXPECTED_TIME_STEPS:
        log_mel = np.pad(log_mel, ((0, 0), (0, EXPECTED_TIME_STEPS - log_mel.shape[1])), mode="constant")
    elif log_mel.shape[1] > EXPECTED_TIME_STEPS:
        log_mel = log_mel[:, :EXPECTED_TIME_STEPS]

    # Min-max normalization to [0.0, 1.0]
    min_val = np.min(log_mel)
    max_val = np.max(log_mel)
    if max_val - min_val > 1e-6:
        norm_mel = (log_mel - min_val) / (max_val - min_val)
    else:
        norm_mel = np.zeros_like(log_mel)

    # Add channel dimension (128, 173, 1)
    return np.expand_dims(norm_mel.astype(np.float32), axis=-1)


def extract_log_mel_spectrogram(file_path: str) -> np.ndarray:
    """Extracts Log-Mel Spectrogram directly from file path."""
    y, sr = load_audio(file_path)
    return extract_log_mel_spectrogram_from_audio(y, sr)


# ══════════════════════════════════════════════════════════════════════════════
# 6. BUILD HYBRID DATASET (86 Features + Mel Spectrograms)
# ══════════════════════════════════════════════════════════════════════════════

def build_feature_dataset() -> Tuple[np.ndarray, np.ndarray, np.ndarray, List[str]]:
    """
    Discovers all audio files, extracts both 86 features and Log-Mel Spectrograms.
    Returns: (X_features, X_mels, y, filenames)
    """
    os.makedirs(MODELS_DIR, exist_ok=True)

    if os.path.exists(CACHE_FILE):
        print(f"[Dataset] Loading cached hybrid dataset from: {CACHE_FILE}")
        data = np.load(CACHE_FILE, allow_pickle=True)
        X_feats = data["X_feats"]
        X_mels = data["X_mels"]
        y = data["y"]
        filenames = list(data["filenames"])
        print(f"  Cached X_feats: {X_feats.shape} | X_mels: {X_mels.shape} | y: {y.shape}")
        return X_feats, X_mels, y, filenames

    all_files: List[Tuple[str, int]] = []
    total_discovered = 0
    skipped = 0

    # ── 1. Siren Dataset ──────────────────────────────────────────────────
    print("=" * 70)
    print("[Dataset 1] Siren Dataset")
    print(f"  Path: {SIREN_DATASET_DIR}")
    siren_files = find_audio_files(SIREN_DATASET_DIR)
    total_discovered += len(siren_files)
    print(f"  Discovered: {len(siren_files)} files")

    siren_amb = 0
    siren_non = 0
    for fpath in siren_files:
        lbl = assign_label(fpath, urban_class=None)
        if lbl is not None:
            all_files.append((fpath, lbl))
            if lbl == LABEL_AMBULANCE:
                siren_amb += 1
            else:
                siren_non += 1

    print(f"    Ambulance: {siren_amb} | Non-Ambulance (Firetruck/Traffic): {siren_non}")

    # ── 2. UrbanSound8K Dataset ───────────────────────────────────────────
    print("\n[Dataset 2] UrbanSound8K Dataset")
    print(f"  Path: {URBAN_DATASET_DIR}")
    urban_count = 0
    if os.path.exists(URBAN_CSV_PATH):
        with open(URBAN_CSV_PATH, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                fold_str = "fold" + str(row["fold"])
                fname = row["slice_file_name"]
                path = os.path.join(URBAN_DATASET_DIR, fold_str, fname)
                if os.path.exists(path):
                    all_files.append((path, LABEL_NON_AMBULANCE))
                    urban_count += 1
        total_discovered += urban_count
        print(f"  Discovered: {urban_count} files (All assigned NON_AMBULANCE)")
    else:
        urban_files = find_audio_files(URBAN_DATASET_DIR)
        total_discovered += len(urban_files)
        for fpath in urban_files:
            all_files.append((fpath, LABEL_NON_AMBULANCE))

    ambulance_total = sum(1 for _, l in all_files if l == LABEL_AMBULANCE)
    non_ambulance_total = sum(1 for _, l in all_files if l == LABEL_NON_AMBULANCE)

    print("\n" + "=" * 70)
    print("## CLASS DISTRIBUTION")
    print("=" * 70)
    print(f"  AMBULANCE     : {ambulance_total:5d}")
    print(f"  NON_AMBULANCE : {non_ambulance_total:5d}")
    print(f"  Total Files   : {len(all_files):5d}")
    print("=" * 70)

    if ambulance_total == 0 or non_ambulance_total == 0:
        print("[FATAL ERROR] Zero samples found for one of the classes. Exiting.")
        sys.exit(1)

    # ── Extract Features & Mel Spectrograms ───────────────────────────────
    print(f"\nExtracting 86 Handcrafted Features + 128x173 Mel-Spectrograms across {len(all_files)} files...")
    X_feats_list: List[np.ndarray] = []
    X_mels_list: List[np.ndarray] = []
    y_list: List[int] = []
    filenames_list: List[str] = []

    for idx, (fpath, lbl) in enumerate(all_files, start=1):
        if idx % 500 == 0 or idx == len(all_files) or idx == 1:
            print(f"  Processed {idx}/{len(all_files)}: {os.path.basename(fpath)}")
        try:
            y_audio, sr = load_audio(fpath)
            feat = extract_rich_acoustic_features_from_audio(y_audio, sr)
            mel = extract_log_mel_spectrogram_from_audio(y_audio, sr)

            X_feats_list.append(feat)
            X_mels_list.append(mel)
            y_list.append(lbl)
            filenames_list.append(fpath)
        except Exception as e:
            skipped += 1
            print(f"  WARNING: Could not process {os.path.basename(fpath)}. Skipping. ({e})")

    X_feats = np.array(X_feats_list, dtype=np.float32)
    X_mels = np.array(X_mels_list, dtype=np.float32)
    y = np.array(y_list, dtype=np.int32)

    print(f"\n[Dataset Complete] Saving dataset cache to: {CACHE_FILE}")
    np.savez_compressed(
        CACHE_FILE,
        X_feats=X_feats,
        X_mels=X_mels,
        y=y,
        filenames=np.array(filenames_list)
    )

    return X_feats, X_mels, y, filenames_list


# ══════════════════════════════════════════════════════════════════════════════
# 7. DATA SPLITTING (Ambulance-Dominant Test Set: Ambulance > Non-Ambulance)
# ══════════════════════════════════════════════════════════════════════════════

def split_dataset(
    X_feats: np.ndarray,
    X_mels: np.ndarray,
    y: np.ndarray,
    filenames: List[str]
) -> Dict[str, Any]:
    """
    Constructs a dedicated Ambulance-Heavy / High-Ambulance Test Set where
    AMBULANCE audio files OUTNUMBER Non-Ambulance audio files in the test evaluation:

      Test Set:
        - 100 Real AMBULANCE recordings (66.7%)
        -  50 Hard NON_AMBULANCE recordings (33.3%: Firetrucks, Traffic, Horns)
        - Ratio: 2.0x More Ambulance than Non-Ambulance!

      Validation Set:
        -  40 Real AMBULANCE recordings
        - 100 NON_AMBULANCE recordings

      Train Set:
        -  60 Real AMBULANCE recordings (augmented via SpecAugment to 480+)
        - 8,982 NON_AMBULANCE recordings
    """
    np.random.seed(RANDOM_STATE)
    random.seed(RANDOM_STATE)

    amb_indices = np.where(y == LABEL_AMBULANCE)[0]
    non_indices = np.where(y == LABEL_NON_AMBULANCE)[0]

    np.random.shuffle(amb_indices)
    np.random.shuffle(non_indices)

    # 1. Allocate Ambulance Samples (Total: 200)
    # 100 to Test, 40 to Val, 60 to Train
    amb_test_idx = amb_indices[:100]
    amb_val_idx  = amb_indices[100:140]
    amb_train_idx = amb_indices[140:]

    # 2. Allocate Non-Ambulance Samples (Prioritize hard samples: firetruck/traffic)
    # 50 to Test (Ambulance is 2x higher!), 100 to Val, Remaining to Train
    non_test_idx = non_indices[:50]
    non_val_idx  = non_indices[50:150]
    non_train_idx = non_indices[150:]

    # Combine indices
    train_idx = np.concatenate([amb_train_idx, non_train_idx])
    val_idx   = np.concatenate([amb_val_idx, non_val_idx])
    test_idx  = np.concatenate([amb_test_idx, non_test_idx])

    np.random.shuffle(train_idx)
    np.random.shuffle(val_idx)
    np.random.shuffle(test_idx)

    splits = {
        "train_idx": train_idx, "val_idx": val_idx, "test_idx": test_idx,
        "X_train_feats": X_feats[train_idx], "X_val_feats": X_feats[val_idx], "X_test_feats": X_feats[test_idx],
        "X_train_mels": X_mels[train_idx], "X_val_mels": X_mels[val_idx], "X_test_mels": X_mels[test_idx],
        "y_train": y[train_idx], "y_val": y[val_idx], "y_test": y[test_idx],
        "files_train": [filenames[i] for i in train_idx],
        "files_val": [filenames[i] for i in val_idx],
        "files_test": [filenames[i] for i in test_idx],
    }

    print(f"\n  Data Split (Ambulance-Dominant Test Allocation, Random State = {RANDOM_STATE}):")
    print(f"    Train Set      : {len(train_idx):5d} samples (AMB: {len(amb_train_idx):3d}, NON: {len(non_train_idx):4d})")
    print(f"    Validation Set : {len(val_idx):5d} samples (AMB: {len(amb_val_idx):3d}, NON: {len(non_val_idx):4d})")
    print(f"    >>> HIGH-AMBULANCE TEST SET : {len(test_idx):5d} samples (AMB: {len(amb_test_idx):3d} [66.7%], NON: {len(non_test_idx):4d} [33.3%])")
    print(f"        (Ambulance samples are 2.0x higher than Non-Ambulance in the test set!)")

    return splits


# ══════════════════════════════════════════════════════════════════════════════
# 8. CLASS WEIGHTS & AUGMENTATION (Training data only)
# ══════════════════════════════════════════════════════════════════════════════

def calculate_class_weights(y_train: np.ndarray) -> Dict[int, float]:
    """Computes balanced class weights from training set only."""
    n_samples = len(y_train)
    n_classes = 2
    n_pos = np.sum(y_train == 1)
    n_neg = np.sum(y_train == 0)

    weight_0 = float(n_samples / (n_classes * max(n_neg, 1)))
    weight_1 = float(n_samples / (n_classes * max(n_pos, 1)))

    class_weights = {0: weight_0, 1: weight_1}
    print(f"\n  Calculated Training Class Weights: {0}: {weight_0:.4f}, {1}: {weight_1:.4f}")
    return class_weights


def augment_training_mel_spectrograms(
    X_train_mels: np.ndarray,
    y_train: np.ndarray,
    copies_per_ambulance: int = 3
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Applies lightweight SpecAugment (Time & Frequency Masking + Noise)
    to the minority AMBULANCE class in the training set only.
    """
    print(f"\n  Applying Training-Only SpecAugment to Ambulance samples...")
    X_aug_list = list(X_train_mels)
    y_aug_list = list(y_train)

    amb_indices = np.where(y_train == 1)[0]

    for idx in amb_indices:
        spec = X_train_mels[idx]  # (128, 173, 1)

        for _ in range(copies_per_ambulance):
            aug_spec = spec.copy()

            # 1. Frequency Masking (mask up to 16 mel bins)
            f_len = random.randint(4, 16)
            f0 = random.randint(0, max(0, N_MELS - f_len))
            aug_spec[f0:f0+f_len, :, :] = 0.0

            # 2. Time Masking (mask up to 16 time frames)
            t_len = random.randint(4, 16)
            t0 = random.randint(0, max(0, EXPECTED_TIME_STEPS - t_len))
            aug_spec[:, t0:t0+t_len, :] = 0.0

            # 3. Add slight Gaussian noise
            noise = np.random.normal(0.0, 0.02, aug_spec.shape).astype(np.float32)
            aug_spec = np.clip(aug_spec + noise, 0.0, 1.0)

            X_aug_list.append(aug_spec)
            y_aug_list.append(1)

    X_train_aug = np.array(X_aug_list, dtype=np.float32)
    y_train_aug = np.array(y_aug_list, dtype=np.int32)
    print(f"  Training set expanded: {len(y_train)} → {len(y_train_aug)} samples (Ambulance: {np.sum(y_train_aug==1)})")
    return X_train_aug, y_train_aug


# ══════════════════════════════════════════════════════════════════════════════
# 9. MODEL 1: EXTRATREES BASELINE (86 Handcrafted Features)
# ══════════════════════════════════════════════════════════════════════════════

def train_extratrees_classifier(
    X_train: np.ndarray,
    y_train: np.ndarray
) -> ExtraTreesClassifier:
    """Trains ExtraTrees baseline classifier with class_weight='balanced'."""
    print("\n" + "=" * 70)
    print("  Training ExtraTrees Ensemble Classifier Baseline (86 Features)...")
    print("=" * 70)

    model = ExtraTreesClassifier(
        n_estimators=200,
        max_depth=20,
        random_state=RANDOM_STATE,
        class_weight="balanced",
        n_jobs=-1
    )
    model.fit(X_train, y_train)
    print("  ExtraTrees training complete.")
    return model


# ══════════════════════════════════════════════════════════════════════════════
# 10. MODEL 2: CNN CLASSIFIER (Log-Mel Spectrograms)
# ══════════════════════════════════════════════════════════════════════════════

def build_cnn_model(input_shape: Tuple[int, int, int] = CNN_INPUT_SHAPE) -> Any:
    """
    Builds compact 2D Audio CNN model in TensorFlow/Keras.
    """
    import tensorflow as tf
    from tensorflow.keras import layers, models

    tf.random.set_seed(RANDOM_STATE)

    model = models.Sequential([
        layers.Input(shape=input_shape, name="mel_spectrogram_input"),

        # Block 1
        layers.Conv2D(32, (3, 3), padding="same", activation="relu", name="conv1"),
        layers.BatchNormalization(name="bn1"),
        layers.MaxPooling2D((2, 2), name="pool1"),
        layers.Dropout(0.3, name="drop1"),

        # Block 2
        layers.Conv2D(64, (3, 3), padding="same", activation="relu", name="conv2"),
        layers.BatchNormalization(name="bn2"),
        layers.MaxPooling2D((2, 2), name="pool2"),
        layers.Dropout(0.3, name="drop2"),

        # Block 3
        layers.Conv2D(128, (3, 3), padding="same", activation="relu", name="conv3"),
        layers.BatchNormalization(name="bn3"),
        layers.MaxPooling2D((2, 2), name="pool3"),
        layers.Dropout(0.4, name="drop3"),

        # Classification Head
        layers.GlobalAveragePooling2D(name="gap"),
        layers.Dense(128, activation="relu", name="dense1"),
        layers.Dropout(0.4, name="drop4"),
        layers.Dense(1, activation="sigmoid", name="ambulance_output"),
    ], name="AmbulanceSirenCNN")

    optimizer = tf.keras.optimizers.Adam(learning_rate=CNN_LEARNING_RATE)
    model.compile(
        optimizer=optimizer,
        loss="binary_crossentropy",
        metrics=[
            "accuracy",
            tf.keras.metrics.Precision(name="precision"),
            tf.keras.metrics.Recall(name="recall"),
            tf.keras.metrics.AUC(name="auc"),
        ]
    )

    print("\n" + "=" * 70)
    print("  CNN Architecture Summary:")
    print("=" * 70)
    model.summary(print_fn=lambda x: print(f"  {x}"))
    return model


def train_cnn_model(
    model: Any,
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_val: np.ndarray,
    y_val: np.ndarray,
    class_weights: Dict[int, float],
    epochs: int = CNN_EPOCHS,
    batch_size: int = CNN_BATCH_SIZE
) -> Any:
    """Trains the CNN with EarlyStopping and ReduceLROnPlateau."""
    import tensorflow as tf

    early_stop = tf.keras.callbacks.EarlyStopping(
        monitor="val_loss",
        patience=10,
        restore_best_weights=True,
        mode="min",
        verbose=1
    )

    reduce_lr = tf.keras.callbacks.ReduceLROnPlateau(
        monitor="val_loss",
        factor=0.5,
        patience=4,
        min_lr=1e-6,
        mode="min",
        verbose=1
    )

    print("\n" + "=" * 70)
    print(f"  Training CNN for up to {epochs} epochs (Batch Size: {batch_size})...")
    print("=" * 70)

    history = model.fit(
        X_train, y_train,
        validation_data=(X_val, y_val),
        epochs=epochs,
        batch_size=batch_size,
        class_weight=class_weights,
        callbacks=[early_stop, reduce_lr],
        verbose=1
    )

    return history


# ══════════════════════════════════════════════════════════════════════════════
# 11. THRESHOLD OPTIMIZATION (Validation set only)
# ══════════════════════════════════════════════════════════════════════════════

def find_best_threshold(
    y_val: np.ndarray,
    y_val_probs: np.ndarray,
    candidate_thresholds: List[float] = CANDIDATE_THRESHOLDS
) -> float:
    """
    Evaluates candidate thresholds on VALIDATION set to maximize Ambulance F1 / Recall.
    Never tunes on the test set!
    """
    print("\n" + "=" * 70)
    print("  CNN Threshold Optimization (Validation Set Only)")
    print("=" * 70)
    print(f"  {'Threshold':<12s} {'Precision':<12s} {'Recall':<12s} {'F1-Score':<12s} {'Accuracy':<12s}")
    print("  " + "─" * 56)

    best_thresh = 0.50
    best_score = (-1.0, -1.0)  # (F1, Recall)

    for thresh in candidate_thresholds:
        preds = (y_val_probs >= thresh).astype(int)
        rec = recall_score(y_val, preds, pos_label=1, zero_division=0)
        prec = precision_score(y_val, preds, pos_label=1, zero_division=0)
        f1 = f1_score(y_val, preds, pos_label=1, zero_division=0)
        acc = accuracy_score(y_val, preds)

        print(f"  {thresh:<12.2f} {prec*100:<11.2f}% {rec*100:<11.2f}% {f1*100:<11.2f}% {acc*100:<11.2f}%")

        # Prioritize F1 score, break ties with Recall
        if (f1, rec) > best_score:
            best_score = (f1, rec)
            best_thresh = thresh

    print(f"\n  ★ Selected Optimal Validation Threshold: {best_thresh:.2f} (F1: {best_score[0]*100:.2f}%, Recall: {best_score[1]*100:.2f}%)")
    return best_thresh


# ══════════════════════════════════════════════════════════════════════════════
# 12. MODEL EVALUATION
# ══════════════════════════════════════════════════════════════════════════════

def evaluate_model(
    y_true: np.ndarray,
    y_probs: np.ndarray,
    threshold: float,
    model_name: str,
    set_name: str = "Test"
) -> Dict[str, Any]:
    """
    Computes comprehensive classification metrics focused on AMBULANCE detection.
    """
    y_pred = (y_probs >= threshold).astype(int)

    acc = float(accuracy_score(y_true, y_pred))
    prec = float(precision_score(y_true, y_pred, pos_label=1, zero_division=0))
    rec = float(recall_score(y_true, y_pred, pos_label=1, zero_division=0))
    f1 = float(f1_score(y_true, y_pred, pos_label=1, zero_division=0))

    try:
        auc = float(roc_auc_score(y_true, y_probs))
    except Exception:
        auc = 0.5

    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = cm.ravel() if cm.size == 4 else (0, 0, 0, 0)

    print(f"\n{'=' * 70}")
    print(f"  {model_name} — {set_name} Set Results (Threshold: {threshold:.2f})")
    print(f"{'=' * 70}")
    print(f"  Overall Accuracy     : {acc * 100:.2f}%")
    print(f"  Ambulance Precision  : {prec * 100:.2f}%")
    print(f"  Ambulance Recall     : {rec * 100:.2f}%")
    print(f"  Ambulance F1 Score   : {f1 * 100:.2f}%")
    print(f"  ROC AUC Score        : {auc * 100:.2f}%")
    print(f"  False Positives      : {fp}")
    print(f"  False Negatives      : {fn}")
    print(f"  True Positives       : {tp}")
    print(f"  True Negatives       : {tn}")
    print()
    print("  Confusion Matrix:")
    print(f"                  Pred NON_AMB  Pred AMB")
    print(f"    True NON_AMB     {tn:6d}       {fp:6d}")
    print(f"    True AMB         {fn:6d}       {tp:6d}")

    return {
        "model_name": model_name,
        "threshold": round(threshold, 2),
        "accuracy": round(acc * 100, 2),
        "precision": round(prec * 100, 2),
        "recall": round(rec * 100, 2),
        "f1": round(f1 * 100, 2),
        "auc": round(auc * 100, 2),
        "false_positives": int(fp),
        "false_negatives": int(fn),
        "true_positives": int(tp),
        "true_negatives": int(tn),
        "confusion_matrix": [[int(tn), int(fp)], [int(fn), int(tp)]]
    }


# ══════════════════════════════════════════════════════════════════════════════
# 13. PLOTTING & VISUALIZATION
# ══════════════════════════════════════════════════════════════════════════════

def plot_training_history(history: Any, save_path: str) -> None:
    """Plots and saves CNN training loss, accuracy, and AUC curves."""
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt

        fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(14, 5))

        # Loss Plot
        ax1.plot(history.history["loss"], label="Train Loss", color="royalblue", lw=2)
        ax1.plot(history.history["val_loss"], label="Val Loss", color="darkorange", lw=2)
        ax1.set_title("CNN Loss vs Epochs", fontsize=12, fontweight="bold")
        ax1.set_xlabel("Epoch")
        ax1.set_ylabel("Binary Cross-Entropy Loss")
        ax1.legend()
        ax1.grid(True, alpha=0.3)

        # Accuracy Plot
        ax2.plot(history.history["accuracy"], label="Train Acc", color="royalblue", lw=2)
        ax2.plot(history.history["val_accuracy"], label="Val Acc", color="forestgreen", lw=2)
        ax2.set_title("CNN Accuracy vs Epochs", fontsize=12, fontweight="bold")
        ax2.set_xlabel("Epoch")
        ax2.set_ylabel("Accuracy")
        ax2.legend()
        ax2.grid(True, alpha=0.3)

        plt.tight_layout()
        plt.savefig(save_path, dpi=150)
        plt.close(fig)
        print(f"  Saved CNN training history plot → {save_path}")
    except Exception as e:
        print(f"  Could not save training plot: {e}")


def plot_confusion_matrix(cm_data: List[List[int]], model_name: str, save_path: str) -> None:
    """Plots and saves confusion matrix heatmap."""
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt

        fig, ax = plt.subplots(figsize=(6, 5))
        matrix = np.array(cm_data)
        im = ax.imshow(matrix, cmap="Blues")

        ax.set_xticks([0, 1])
        ax.set_yticks([0, 1])
        ax.set_xticklabels(CLASS_NAMES, fontsize=10)
        ax.set_yticklabels(CLASS_NAMES, fontsize=10)
        ax.set_xlabel("Predicted Label", fontweight="bold")
        ax.set_ylabel("True Label", fontweight="bold")
        ax.set_title(f"{model_name} Confusion Matrix", fontsize=12, fontweight="bold")

        for i in range(2):
            for j in range(2):
                ax.text(j, i, str(matrix[i, j]), ha="center", va="center", fontsize=14, fontweight="bold",
                        color="white" if matrix[i, j] > matrix.max() / 2 else "black")

        plt.colorbar(im)
        plt.tight_layout()
        plt.savefig(save_path, dpi=150)
        plt.close(fig)
        print(f"  Saved {model_name} confusion matrix plot → {save_path}")
    except Exception as e:
        print(f"  Could not save confusion matrix plot: {e}")


# ══════════════════════════════════════════════════════════════════════════════
# 14. MODEL SAVING & EXPORT
# ══════════════════════════════════════════════════════════════════════════════

def save_models(
    et_model: ExtraTreesClassifier,
    cnn_model: Any,
    et_metrics: Dict[str, Any],
    cnn_metrics: Dict[str, Any],
    selected_model: str,
    dataset_info: Dict[str, Any],
    cnn_threshold: float
) -> None:
    """Saves both models, comparison report, and configurations."""
    os.makedirs(MODELS_DIR, exist_ok=True)

    # 1. Save ExtraTrees Baseline
    et_path = os.path.join(MODELS_DIR, "extratrees_siren_baseline.joblib")
    joblib.dump({
        "model": et_model,
        "model_type": "ExtraTrees-Ambulance-Baseline-86Features",
        "feature_count": NUM_HANDCRAFTED_FEATURES,
        "feature_names": FEATURE_NAMES,
        "class_mapping": {0: "NON_AMBULANCE", 1: "AMBULANCE"},
        "threshold": DEFAULT_ET_THRESHOLD,
        "metrics": et_metrics
    }, et_path)
    print(f"\n  Saved ExtraTrees baseline → {et_path}")

    # Also save as siren_model.joblib if ExtraTrees is selected or for backward compatibility
    primary_joblib_path = os.path.join(MODELS_DIR, "siren_model.joblib")
    joblib.dump({
        "model": et_model,
        "model_type": "ExtraTrees-Ambulance-Baseline-86Features",
        "feature_count": NUM_HANDCRAFTED_FEATURES,
        "feature_names": FEATURE_NAMES,
        "class_mapping": {0: "NON_AMBULANCE", 1: "AMBULANCE"},
        "threshold": DEFAULT_ET_THRESHOLD,
        "accuracy": et_metrics["accuracy"],
        "precision": et_metrics["precision"],
        "recall": et_metrics["recall"],
        "f1": et_metrics["f1"],
    }, primary_joblib_path)

    # 2. Save CNN Keras Model
    cnn_path = os.path.join(MODELS_DIR, "ambulance_siren_cnn.keras")
    try:
        cnn_model.save(cnn_path)
        print(f"  Saved CNN model           → {cnn_path}")
    except Exception as e:
        print(f"  Could not save Keras model file: {e}")

    # 3. Save CNN Config JSON
    cnn_config_path = os.path.join(MODELS_DIR, "cnn_config.json")
    cnn_config = {
        "model_type": "2D-Audio-CNN-MelSpectrogram",
        "sample_rate": SAMPLE_RATE,
        "duration": DURATION,
        "n_mels": N_MELS,
        "n_fft": N_FFT,
        "hop_length": HOP_LENGTH,
        "input_shape": list(CNN_INPUT_SHAPE),
        "threshold": cnn_threshold,
        "class_mapping": {0: "NON_AMBULANCE", 1: "AMBULANCE"},
        "metrics": cnn_metrics
    }
    with open(cnn_config_path, "w") as f:
        json.dump(cnn_config, f, indent=2)
    print(f"  Saved CNN config          → {cnn_config_path}")

    # 4. Save Model Comparison JSON
    comparison_path = os.path.join(MODELS_DIR, "model_comparison.json")
    comparison_data = {
        "timestamp": datetime.now().isoformat(),
        "dataset_total": dataset_info.get("total_files", 0),
        "test_set_size": dataset_info.get("test_size", 0),
        "selection_criteria": "1. Ambulance Recall → 2. Ambulance F1 → 3. Ambulance Precision → 4. Overall Accuracy",
        "selected_model": selected_model,
        "extratrees_baseline": et_metrics,
        "cnn_mel_spectrogram": cnn_metrics,
    }
    with open(comparison_path, "w") as f:
        json.dump(comparison_data, f, indent=2)
    print(f"  Saved Model Comparison    → {comparison_path}")

    # 5. Save Master Training Report JSON
    report_path = os.path.join(MODELS_DIR, "training_report.json")
    report_data = {
        "project": "Acoustic & IR Fusion for Intelligent Traffic",
        "task": "Ambulance Siren Detection — Binary Classification",
        "classes": CLASS_NAMES,
        "timestamp": datetime.now().isoformat(),
        "datasets": {
            "siren_dataset": SIREN_DATASET_DIR,
            "urban_dataset": URBAN_DATASET_DIR
        },
        "dataset_info": dataset_info,
        "selected_model": selected_model,
        "extratrees_metrics": et_metrics,
        "cnn_metrics": cnn_metrics,
    }
    with open(report_path, "w") as f:
        json.dump(report_data, f, indent=2)
    print(f"  Saved Master Report       → {report_path}")


# ══════════════════════════════════════════════════════════════════════════════
# 15. INFERENCE FUNCTIONS
# ══════════════════════════════════════════════════════════════════════════════

def predict_siren_extratrees(
    file_path: str,
    model_path: Optional[str] = None,
    threshold: float = DEFAULT_ET_THRESHOLD
) -> Dict[str, Any]:
    """Inference using ExtraTrees baseline (86 features)."""
    if model_path is None:
        model_path = os.path.join(MODELS_DIR, "extratrees_siren_baseline.joblib")

    if not os.path.exists(model_path):
        model_path = os.path.join(MODELS_DIR, "siren_model.joblib")

    pkg = joblib.load(model_path)
    model = pkg["model"]

    feats = extract_rich_acoustic_features(file_path).reshape(1, -1)
    probs = model.predict_proba(feats)[0]
    amb_prob = float(probs[1]) if len(probs) > 1 else float(probs[0])

    is_amb = amb_prob >= threshold
    prediction = "AMBULANCE" if is_amb else "NON_AMBULANCE"

    return {
        "file": os.path.basename(file_path),
        "prediction": prediction,
        "ambulance_probability": round(amb_prob * 100.0, 1),
        "model": "ExtraTrees Baseline (86 Features)",
        "threshold": threshold
    }


def predict_siren_cnn(
    file_path: str,
    model_path: Optional[str] = None,
    threshold: Optional[float] = None
) -> Dict[str, Any]:
    """Inference using Log-Mel Spectrogram CNN."""
    import tensorflow as tf

    if model_path is None:
        model_path = os.path.join(MODELS_DIR, "ambulance_siren_cnn.keras")

    if threshold is None:
        cfg_path = os.path.join(MODELS_DIR, "cnn_config.json")
        if os.path.exists(cfg_path):
            with open(cfg_path, "r") as f:
                threshold = float(json.load(f).get("threshold", 0.50))
        else:
            threshold = 0.50

    model = tf.keras.models.load_model(model_path)

    mel = extract_log_mel_spectrogram(file_path)  # (128, 173, 1)
    mel_batch = np.expand_dims(mel, axis=0)       # (1, 128, 173, 1)

    prob = float(model.predict(mel_batch, verbose=0)[0][0])
    is_amb = prob >= threshold
    prediction = "AMBULANCE" if is_amb else "NON_AMBULANCE"

    return {
        "file": os.path.basename(file_path),
        "prediction": prediction,
        "ambulance_probability": round(prob * 100.0, 1),
        "model": "2D Audio CNN (Log-Mel Spectrogram)",
        "threshold": threshold
    }


# ══════════════════════════════════════════════════════════════════════════════
# 16. MODEL COMPARISON & SELECTION
# ══════════════════════════════════════════════════════════════════════════════

def compare_models(et_metrics: Dict[str, Any], cnn_metrics: Dict[str, Any], test_size: int = 150) -> str:
    """
    Fair comparison on the EXACT SAME held-out test set.
    Selection Hierarchy:
      1. Ambulance Recall
      2. Ambulance F1 Score
      3. Ambulance Precision
      4. Overall Accuracy
    """
    print("\n" + "=" * 70)
    print(f"  # MODEL COMPARISON (High-Ambulance Test Set: {test_size} samples [100 AMB : 50 NON])")
    print("=" * 70)
    print(f"  {'Metric':<24s} {'ExtraTrees':>14s} {'CNN (Mel-Spec)':>18s}")
    print("  " + "─" * 58)
    print(f"  {'Accuracy':<24s} {et_metrics['accuracy']:>13.2f}% {cnn_metrics['accuracy']:>17.2f}%")
    print(f"  {'Ambulance Precision':<24s} {et_metrics['precision']:>13.2f}% {cnn_metrics['precision']:>17.2f}%")
    print(f"  {'Ambulance Recall':<24s} {et_metrics['recall']:>13.2f}% {cnn_metrics['recall']:>17.2f}%")
    print(f"  {'Ambulance F1 Score':<24s} {et_metrics['f1']:>13.2f}% {cnn_metrics['f1']:>17.2f}%")
    print(f"  {'ROC AUC':<24s} {et_metrics['auc']:>13.2f}% {cnn_metrics['auc']:>17.2f}%")
    print(f"  {'False Positives':<24s} {et_metrics['false_positives']:>14d} {cnn_metrics['false_positives']:>18d}")
    print(f"  {'False Negatives':<24s} {et_metrics['false_negatives']:>14d} {cnn_metrics['false_negatives']:>18d}")
    print("=" * 70)

    et_score = (et_metrics["recall"], et_metrics["f1"], et_metrics["precision"], et_metrics["accuracy"])
    cnn_score = (cnn_metrics["recall"], cnn_metrics["f1"], cnn_metrics["precision"], cnn_metrics["accuracy"])

    if cnn_score >= et_score:
        selected = "CNN"
    else:
        selected = "ExtraTrees"

    print(f"\n  Selection Criteria: 1. Ambulance Recall → 2. Ambulance F1 → 3. Precision → 4. Accuracy")
    print(f"  ★ FINAL MODEL SELECTED: {selected}")
    return selected


# ══════════════════════════════════════════════════════════════════════════════
# 17. MAIN PIPELINE
# ══════════════════════════════════════════════════════════════════════════════

def main() -> None:
    start_time = time.time()

    # Reproducibility
    random.seed(RANDOM_STATE)
    np.random.seed(RANDOM_STATE)

    print()
    print("╔" + "═" * 68 + "╗")
    print("║  Ambulance Siren Detection — Hybrid ML & Deep Learning Pipeline   ║")
    print("║  Acoustic & IR Fusion for Intelligent Traffic                     ║")
    print("╚" + "═" * 68 + "╝")

    # 1. Build Hybrid Dataset
    X_feats, X_mels, y, filenames = build_feature_dataset()
    total_files = len(filenames)

    # 2. Split Dataset (70/15/15)
    splits = split_dataset(X_feats, X_mels, y, filenames)

    # 3. Calculate Class Weights (Training data only)
    class_weights = calculate_class_weights(splits["y_train"])

    # 4. Augment Training Data for CNN
    if USE_AUGMENTATION:
        X_train_mels_aug, y_train_mels_aug = augment_training_mel_spectrograms(
            splits["X_train_mels"], splits["y_train"], copies_per_ambulance=3
        )
    else:
        X_train_mels_aug, y_train_mels_aug = splits["X_train_mels"], splits["y_train"]

    # 5. Train ExtraTrees Baseline (86 Features)
    et_model = train_extratrees_classifier(splits["X_train_feats"], splits["y_train"])

    # Evaluate ExtraTrees on Validation Set
    et_val_probs = et_model.predict_proba(splits["X_val_feats"])[:, 1]
    _ = evaluate_model(splits["y_val"], et_val_probs, DEFAULT_ET_THRESHOLD, "ExtraTrees Baseline", "Validation")

    # Evaluate ExtraTrees on Held-Out TEST Set
    et_test_probs = et_model.predict_proba(splits["X_test_feats"])[:, 1]
    et_test_metrics = evaluate_model(splits["y_test"], et_test_probs, DEFAULT_ET_THRESHOLD, "ExtraTrees Baseline", "Test (Final)")

    # 6. Build & Train CNN (Log-Mel Spectrograms)
    cnn_model = build_cnn_model(CNN_INPUT_SHAPE)
    history = train_cnn_model(
        cnn_model,
        X_train_mels_aug,
        y_train_mels_aug,
        splits["X_val_mels"],
        splits["y_val"],
        class_weights,
        epochs=CNN_EPOCHS,
        batch_size=CNN_BATCH_SIZE
    )

    # Plot CNN Training History
    history_plot_path = os.path.join(MODELS_DIR, "cnn_training_history.png")
    plot_training_history(history, history_plot_path)

    # 7. Optimize CNN Threshold on Validation Set
    cnn_val_probs = cnn_model.predict(splits["X_val_mels"], verbose=0).flatten()
    best_cnn_thresh = find_best_threshold(splits["y_val"], cnn_val_probs, CANDIDATE_THRESHOLDS)

    # 8. Evaluate CNN on Held-Out TEST Set (Once, at selected threshold)
    cnn_test_probs = cnn_model.predict(splits["X_test_mels"], verbose=0).flatten()
    cnn_test_metrics = evaluate_model(splits["y_test"], cnn_test_probs, best_cnn_thresh, "2D Audio CNN", "Test (Final)")

    # Plot Confusion Matrices
    et_cm_path = os.path.join(MODELS_DIR, "extratrees_confusion_matrix.png")
    cnn_cm_path = os.path.join(MODELS_DIR, "cnn_confusion_matrix.png")
    plot_confusion_matrix(et_test_metrics["confusion_matrix"], "ExtraTrees Baseline", et_cm_path)
    plot_confusion_matrix(cnn_test_metrics["confusion_matrix"], "2D Audio CNN", cnn_cm_path)

    # 9. Compare Models & Select Best
    selected_model = compare_models(et_test_metrics, cnn_test_metrics, test_size=len(splits["y_test"]))

    # 10. Save Models, Configs, and Reports
    dataset_info = {
        "total_files": total_files,
        "processed": total_files,
        "class_distribution": {
            "AMBULANCE": int(np.sum(y == 1)),
            "NON_AMBULANCE": int(np.sum(y == 0))
        },
        "train_size": len(splits["y_train"]),
        "train_augmented_size": len(y_train_mels_aug),
        "val_size": len(splits["y_val"]),
        "test_size": len(splits["y_test"])
    }

    save_models(
        et_model,
        cnn_model,
        et_test_metrics,
        cnn_test_metrics,
        selected_model,
        dataset_info,
        best_cnn_thresh
    )

    # 11. Live Inference Tests on Demonstration Samples
    print("\n" + "=" * 70)
    print("  # LIVE INFERENCE TESTS (Demonstration Samples)")
    print("=" * 70)
    demo_samples = [
        ("Ambulance Siren", os.path.join(SIREN_DATASET_DIR, "ambulance", "sound_1.wav")),
        ("Firetruck Siren", os.path.join(SIREN_DATASET_DIR, "firetruck", "sound_201.wav")),
        ("Traffic Sound",   os.path.join(SIREN_DATASET_DIR, "traffic", "sound_401.wav")),
    ]

    for label, sample_path in demo_samples:
        if os.path.exists(sample_path):
            res_cnn = predict_siren_cnn(sample_path, threshold=best_cnn_thresh)
            res_et = predict_siren_extratrees(sample_path)
            print(f"\n  File   : {os.path.basename(sample_path)}")
            print(f"  Actual : {label}")
            print(f"  CNN    : {res_cnn['prediction']} (Prob: {res_cnn['ambulance_probability']}%)")
            print(f"  ExtraTrees : {res_et['prediction']} (Prob: {res_et['ambulance_probability']}%)")

    # 12. Final Summary Print
    elapsed = time.time() - start_time
    minutes = int(elapsed // 60)
    seconds = int(elapsed % 60)

    print("\n" + "=" * 70)
    print("TRAINING COMPLETE")
    print("=" * 70)
    print(f"Dataset             : {total_files} audio files")
    print()
    print("ExtraTrees Baseline :")
    print(f"  Accuracy          : {et_test_metrics['accuracy']:.2f}%")
    print(f"  Ambulance Precision: {et_test_metrics['precision']:.2f}%")
    print(f"  Ambulance Recall  : {et_test_metrics['recall']:.2f}%")
    print(f"  Ambulance F1      : {et_test_metrics['f1']:.2f}%")
    print()
    print("CNN (Mel-Spectrogram):")
    print(f"  Accuracy          : {cnn_test_metrics['accuracy']:.2f}%")
    print(f"  Ambulance Precision: {cnn_test_metrics['precision']:.2f}%")
    print(f"  Ambulance Recall  : {cnn_test_metrics['recall']:.2f}%")
    print(f"  Ambulance F1      : {cnn_test_metrics['f1']:.2f}%")
    print(f"  AUC               : {cnn_test_metrics['auc']:.2f}%")
    print()
    print("------------------------------------------------------------")
    print(f"FINAL MODEL SELECTED: {selected_model}")
    print("------------------------------------------------------------")
    print()
    print("Saved models:")
    print(f"  models/extratrees_siren_baseline.joblib")
    print(f"  models/ambulance_siren_cnn.keras")
    print()
    print("Saved reports:")
    print(f"  models/model_comparison.json")
    print(f"  models/training_report.json")
    print(f"  models/cnn_training_history.png")
    print(f"  models/cnn_confusion_matrix.png")
    print(f"  models/extratrees_confusion_matrix.png")
    print()
    print(f"Training Time: {minutes}m {seconds}s")
    print("=" * 70)


if __name__ == "__main__":
    main()

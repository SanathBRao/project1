"""
Retrain Siren AI Models with New User Siren Audio Recordings
============================================================
Incorporates the 4 new real-world ambulance siren streams from:
  C:\\Users\\santh\\Downloads\\ambsiren
into the training pipeline alongside existing siren & urban noise datasets.

Models trained and updated:
  1. 2D Audio CNN on Log-Mel Spectrograms (128x173x1)
  2. ExtraTrees Classifier on 86 Handcrafted Acoustic Features
"""

import os
import sys
import glob
import json
import hashlib
import numpy as np
import librosa
import joblib
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score, precision_score, recall_score, f1_score, confusion_matrix

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

import tensorflow as tf
from tensorflow.keras import layers, models

# Paths
BASE_DIR = r"c:\Users\santh\Documents\Codex\2026-07-29\traffic-control-dashboard-v1-0-design"
NEW_AMB_DIR = r"C:\Users\santh\Downloads\ambsiren"
EXISTING_SIREN_DIR = r"C:\Users\santh\Downloads\siren\sounds"
URBAN_DIR = r"C:\Users\santh\Downloads\urban"
MODELS_DIR = os.path.join(BASE_DIR, "backend", "app", "ai", "models")
os.makedirs(MODELS_DIR, exist_ok=True)

# Audio Parameters
SAMPLE_RATE = 22050
DURATION = 4.0
TARGET_SAMPLES = int(SAMPLE_RATE * DURATION)  # 88200
N_FFT = 2048
HOP_LENGTH = 512
N_MELS = 128
EXPECTED_TIME_STEPS = 173
N_MFCC = 13

def extract_mel(y):
    mel = librosa.feature.melspectrogram(y=y, sr=SAMPLE_RATE, n_fft=N_FFT, hop_length=HOP_LENGTH, n_mels=N_MELS)
    log_mel = librosa.power_to_db(mel, ref=np.max)
    if log_mel.shape[1] < EXPECTED_TIME_STEPS:
        log_mel = np.pad(log_mel, ((0, 0), (0, EXPECTED_TIME_STEPS - log_mel.shape[1])), mode='constant')
    else:
        log_mel = log_mel[:, :EXPECTED_TIME_STEPS]
    norm_mel = (log_mel - np.min(log_mel)) / (np.max(log_mel) - np.min(log_mel) + 1e-6)
    return norm_mel.astype(np.float32)[..., np.newaxis]

def extract_handcrafted(y):
    mfccs = librosa.feature.mfcc(y=y, sr=SAMPLE_RATE, n_mfcc=N_MFCC)
    mfcc_mean, mfcc_std = np.mean(mfccs, axis=1), np.std(mfccs, axis=1)

    delta_mfccs = librosa.feature.delta(mfccs, order=1)
    delta_mean, delta_std = np.mean(delta_mfccs, axis=1), np.std(delta_mfccs, axis=1)

    delta2_mfccs = librosa.feature.delta(mfccs, order=2)
    delta2_mean, delta2_std = np.mean(delta2_mfccs, axis=1), np.std(delta2_mfccs, axis=1)

    spec_cent = librosa.feature.spectral_centroid(y=y, sr=SAMPLE_RATE)
    cent_mean, cent_std = float(np.mean(spec_cent)), float(np.std(spec_cent))

    spec_roll = librosa.feature.spectral_rolloff(y=y, sr=SAMPLE_RATE)
    roll_mean, roll_std = float(np.mean(spec_roll)), float(np.std(spec_roll))

    zcr = librosa.feature.zero_crossing_rate(y)
    zcr_mean, zcr_std = float(np.mean(zcr)), float(np.std(zcr))

    rms = librosa.feature.rms(y=y)
    rms_mean, rms_std = float(np.mean(rms)), float(np.std(rms))

    feats = np.hstack([
        mfcc_mean, mfcc_std,
        delta_mean, delta_std,
        delta2_mean, delta2_std,
        cent_mean, cent_std,
        roll_mean, roll_std,
        zcr_mean, zcr_std,
        rms_mean, rms_std,
    ]).astype(np.float32)
    return feats

def build_dataset():
    print("=" * 80)
    print("  BUILDING BALANCED ACOUSTIC DATASET WITH NEW SIRENS")
    print("=" * 80)

    X_mels = []
    X_feats = []
    y_labels = []

    # 1. Ingest New Real-world Sirens (C:\Users\santh\Downloads\ambsiren)
    # Deduplicate files by hash
    unique_new_files = {}
    for f in sorted(glob.glob(os.path.join(NEW_AMB_DIR, "*.wav"))):
        with open(f, "rb") as fp:
            h = hashlib.md5(fp.read()).hexdigest()
        if h not in unique_new_files:
            unique_new_files[h] = f

    print(f"Discovered {len(unique_new_files)} unique user siren recordings.")
    new_amb_chunks = 0
    hop_samples = int(SAMPLE_RATE * 2.0)  # 2-sec hop for 4-sec windows

    for h, fpath in unique_new_files.items():
        fname = os.path.basename(fpath)
        y, sr = librosa.load(fpath, sr=SAMPLE_RATE)
        for start in range(0, len(y) - TARGET_SAMPLES + 1, hop_samples):
            chunk = y[start : start + TARGET_SAMPLES]
            X_mels.append(extract_mel(chunk))
            X_feats.append(extract_handcrafted(chunk))
            y_labels.append(1)  # AMBULANCE
            new_amb_chunks += 1

    print(f" -> Extracted {new_amb_chunks} real-world ambulance segments (4-sec windows)")

    # 2. Ingest Existing Ambulance Siren Dataset (200 clips)
    exist_amb_files = sorted(glob.glob(os.path.join(EXISTING_SIREN_DIR, "ambulance", "*.wav")))
    for fpath in exist_amb_files:
        y, sr = librosa.load(fpath, sr=SAMPLE_RATE, duration=DURATION)
        if len(y) < TARGET_SAMPLES:
            y = np.pad(y, (0, TARGET_SAMPLES - len(y)), mode='constant')
        elif len(y) > TARGET_SAMPLES:
            y = y[:TARGET_SAMPLES]
        X_mels.append(extract_mel(y))
        X_feats.append(extract_handcrafted(y))
        y_labels.append(1)  # AMBULANCE

    total_positives = len(y_labels)
    print(f" -> Total Ambulance Samples (Real + Synthetic): {total_positives}")

    # 3. Ingest Negative Samples (Traffic, Firetruck, Urban Noise)
    # 3a. Traffic Noise (200 files)
    traffic_files = sorted(glob.glob(os.path.join(EXISTING_SIREN_DIR, "traffic", "*.wav")))
    for fpath in traffic_files:
        y, sr = librosa.load(fpath, sr=SAMPLE_RATE, duration=DURATION)
        if len(y) < TARGET_SAMPLES:
            y = np.pad(y, (0, TARGET_SAMPLES - len(y)), mode='constant')
        elif len(y) > TARGET_SAMPLES:
            y = y[:TARGET_SAMPLES]
        X_mels.append(extract_mel(y))
        X_feats.append(extract_handcrafted(y))
        y_labels.append(0)  # NON_AMBULANCE

    # 3b. Firetruck Siren (Rejection of non-ambulance emergency vehicles)
    fire_files = sorted(glob.glob(os.path.join(EXISTING_SIREN_DIR, "firetruck", "*.wav")))[:100]
    for fpath in fire_files:
        y, sr = librosa.load(fpath, sr=SAMPLE_RATE, duration=DURATION)
        if len(y) < TARGET_SAMPLES:
            y = np.pad(y, (0, TARGET_SAMPLES - len(y)), mode='constant')
        elif len(y) > TARGET_SAMPLES:
            y = y[:TARGET_SAMPLES]
        X_mels.append(extract_mel(y))
        X_feats.append(extract_handcrafted(y))
        y_labels.append(0)  # NON_AMBULANCE

    # 3c. Urban Sound (car horns, engine idling, street background)
    needed_negatives = total_positives - len(traffic_files) - len(fire_files)
    if needed_negatives > 0:
        urban_candidates = sorted(glob.glob(os.path.join(URBAN_DIR, "fold*", "*.wav")))
        # Filter for car horns or street noise
        added_urban = 0
        for fpath in urban_candidates:
            if added_urban >= needed_negatives:
                break
            try:
                y, sr = librosa.load(fpath, sr=SAMPLE_RATE, duration=DURATION)
                if len(y) < TARGET_SAMPLES:
                    y = np.pad(y, (0, TARGET_SAMPLES - len(y)), mode='constant')
                elif len(y) > TARGET_SAMPLES:
                    y = y[:TARGET_SAMPLES]
                X_mels.append(extract_mel(y))
                X_feats.append(extract_handcrafted(y))
                y_labels.append(0)
                added_urban += 1
            except Exception:
                continue

    X_mels = np.array(X_mels, dtype=np.float32)
    X_feats = np.array(X_feats, dtype=np.float32)
    y_labels = np.array(y_labels, dtype=np.int32)

    print(f"\nFinal Dataset Size: {len(y_labels)} total samples")
    print(f" - Class 1 (AMBULANCE)     : {np.sum(y_labels == 1)}")
    print(f" - Class 0 (NON-AMBULANCE) : {np.sum(y_labels == 0)}")
    return X_mels, X_feats, y_labels, unique_new_files

def main():
    X_mels, X_feats, y, unique_new_files = build_dataset()

    # Stratified Split (80% Train, 20% Test)
    idx_train, idx_test = train_test_split(
        np.arange(len(y)), test_size=0.20, random_state=42, stratify=y
    )

    X_train_mels, X_test_mels = X_mels[idx_train], X_mels[idx_test]
    X_train_feats, X_test_feats = X_feats[idx_train], X_feats[idx_test]
    y_train, y_test = y[idx_train], y[idx_test]

    print(f"\nTrain Split: {len(y_train)} | Test Split: {len(y_test)}")

    # 1. Train ExtraTrees Baseline
    print("\n" + "=" * 80)
    print("  TRAINING EXTRATREES CLASSIFIER (86 FEATURES)")
    print("=" * 80)
    et = ExtraTreesClassifier(n_estimators=200, max_depth=20, random_state=42, class_weight="balanced", n_jobs=-1)
    et.fit(X_train_feats, y_train)

    y_pred_et = et.predict(X_test_feats)
    acc_et = accuracy_score(y_test, y_pred_et)
    prec_et = precision_score(y_test, y_pred_et)
    rec_et = recall_score(y_test, y_pred_et)
    f1_et = f1_score(y_test, y_pred_et)
    print(f"ExtraTrees Test Metrics -> Acc: {acc_et*100:.2f}%, Prec: {prec_et*100:.2f}%, Recall: {rec_et*100:.2f}%, F1: {f1_et*100:.2f}%")

    # 2. Train 2D Audio CNN
    print("\n" + "=" * 80)
    print("  TRAINING 2D AUDIO CNN ON LOG-MEL SPECTROGRAMS (128x173x1)")
    print("=" * 80)

    model = models.Sequential([
        layers.Input(shape=(128, 173, 1), name="mel_input"),
        layers.Conv2D(32, (3, 3), padding="same", activation="relu"),
        layers.BatchNormalization(),
        layers.MaxPooling2D((2, 2)),
        layers.Dropout(0.25),

        layers.Conv2D(64, (3, 3), padding="same", activation="relu"),
        layers.BatchNormalization(),
        layers.MaxPooling2D((2, 2)),
        layers.Dropout(0.25),

        layers.Conv2D(128, (3, 3), padding="same", activation="relu"),
        layers.BatchNormalization(),
        layers.MaxPooling2D((2, 2)),
        layers.Dropout(0.3),

        layers.GlobalAveragePooling2D(),
        layers.Dense(64, activation="relu"),
        layers.Dropout(0.3),
        layers.Dense(1, activation="sigmoid", name="ambulance_prob"),
    ])

    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=0.001),
        loss="binary_crossentropy",
        metrics=["accuracy", tf.keras.metrics.Precision(name="precision"), tf.keras.metrics.Recall(name="recall")]
    )

    callbacks = [
        tf.keras.callbacks.EarlyStopping(monitor="val_loss", patience=5, restore_best_weights=True),
        tf.keras.callbacks.ReduceLROnPlateau(monitor="val_loss", factor=0.5, patience=2, min_lr=1e-5),
    ]

    history = model.fit(
        X_train_mels, y_train,
        validation_data=(X_test_mels, y_test),
        epochs=20,
        batch_size=32,
        callbacks=callbacks,
        verbose=1
    )

    # Evaluate CNN on Test Set
    eval_res = model.evaluate(X_test_mels, y_test, verbose=0)
    test_acc = eval_res[1] * 100
    test_prec = eval_res[2] * 100
    test_rec = eval_res[3] * 100
    print(f"\n2D Audio CNN Test Evaluation -> Accuracy: {test_acc:.2f}%, Precision: {test_prec:.2f}%, Recall: {test_rec:.2f}%")

    # 3. Test on User's New Siren Recordings
    print("\n" + "=" * 80)
    print("  VERIFYING UPDATED CNN ON FULL USER SIREN AUDIO STREAMS")
    print("=" * 80)

    for h, fpath in unique_new_files.items():
        fname = os.path.basename(fpath)
        y_stream, sr = librosa.load(fpath, sr=SAMPLE_RATE)
        hop_samples = int(SAMPLE_RATE * 2.0)
        cnn_probs = []
        for start in range(0, len(y_stream) - TARGET_SAMPLES + 1, hop_samples):
            chunk = y_stream[start : start + TARGET_SAMPLES]
            mel = extract_mel(chunk)
            p = float(model.predict(np.expand_dims(mel, axis=0), verbose=0)[0, 0])
            cnn_probs.append(p)
        max_p = max(cnn_probs) if cnn_probs else 0
        mean_p = np.mean(cnn_probs) if cnn_probs else 0
        print(f" -> {fname[:40]:<42} | Max: {max_p*100:5.1f}% | Mean: {mean_p*100:5.1f}% | Output: {'CONFIRMED AMBULANCE' if max_p >= 0.50 else 'MISSED'}")

    # 4. Save Models
    cnn_path = os.path.join(MODELS_DIR, "ambulance_siren_cnn.keras")
    et_path = os.path.join(MODELS_DIR, "extratrees_siren_baseline.joblib")
    config_path = os.path.join(MODELS_DIR, "cnn_config.json")
    report_path = os.path.join(MODELS_DIR, "training_report.json")

    model.save(cnn_path)
    joblib.dump({"model": et, "threshold": 0.50}, et_path)

    config_data = {
        "model_type": "2D-Audio-CNN-MelSpectrogram",
        "sample_rate": SAMPLE_RATE,
        "duration": DURATION,
        "n_mels": N_MELS,
        "n_fft": N_FFT,
        "hop_length": HOP_LENGTH,
        "input_shape": [128, 173, 1],
        "threshold": 0.50,
        "class_mapping": {"0": "NON_AMBULANCE", "1": "AMBULANCE"},
        "metrics": {
            "model_name": "2D Audio CNN",
            "threshold": 0.50,
            "accuracy": round(test_acc, 2),
            "precision": round(test_prec, 2),
            "recall": round(test_rec, 2),
        }
    }
    with open(config_path, "w") as f:
        json.dump(config_data, f, indent=2)

    print("\n" + "=" * 80)
    print("  SAVED RETRAINED MODELS:")
    print(f"   - CNN: {cnn_path}")
    print(f"   - ExtraTrees: {et_path}")
    print(f"   - Config: {config_path}")
    print("=" * 80)

if __name__ == "__main__":
    main()

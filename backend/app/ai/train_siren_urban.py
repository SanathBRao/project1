"""
Combined Siren AI Model Trainer.
Loads audio from TWO datasets on the system:
  1. UrbanSound8K  -> C:\\Users\\santh\\Downloads\\urban   (929 siren WAVs + 7800 non-siren urban WAVs)
  2. Siren Dataset -> C:\\Users\\santh\\Downloads\\siren\\sounds  (ambulance, firetruck, traffic WAVs)

Extracts 13 MFCCs using Librosa, trains ExtraTrees + Neural Network MLP, and exports models.
"""
import os
import sys
import csv
import json
import glob
import numpy as np
import librosa
import joblib
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score, confusion_matrix

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

# ── Dataset Paths ──────────────────────────────────────────────────────────────
URBAN_DATASET_DIR = r"C:\Users\santh\Downloads\urban"
URBAN_CSV_PATH    = os.path.join(URBAN_DATASET_DIR, "UrbanSound8K.csv")

SIREN_DATASET_DIR = r"C:\Users\santh\Downloads\siren\sounds"
SIREN_AMBULANCE   = os.path.join(SIREN_DATASET_DIR, "ambulance")
SIREN_FIRETRUCK   = os.path.join(SIREN_DATASET_DIR, "firetruck")
SIREN_TRAFFIC     = os.path.join(SIREN_DATASET_DIR, "traffic")

MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")
CACHE_FILE = os.path.join(MODELS_DIR, "combined_features_cache.npz")


def extract_audio_mfcc(file_path: str, n_mfcc: int = 13) -> np.ndarray:
    """Extracts mean MFCC vector (13 features) from a WAV audio file."""
    try:
        y, sr = librosa.load(file_path, sr=22050, duration=4.0)
        if len(y) < 2048:
            y = np.pad(y, (0, 2048 - len(y)))
        mfccs = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=n_mfcc)
        mfcc_mean = np.mean(mfccs.T, axis=0)
        return mfcc_mean
    except Exception as e:
        print(f"  [SKIP] Error processing {os.path.basename(file_path)}: {e}", flush=True)
        return None


def collect_siren_dataset_files():
    """Collects WAV files from the siren dataset (ambulance, firetruck, traffic)."""
    siren_positive = []  # ambulance + firetruck = emergency siren
    siren_negative = []  # traffic = non-siren

    for wav_path in sorted(glob.glob(os.path.join(SIREN_AMBULANCE, "*.wav"))):
        siren_positive.append(("ambulance_siren", wav_path))

    for wav_path in sorted(glob.glob(os.path.join(SIREN_FIRETRUCK, "*.wav"))):
        siren_positive.append(("firetruck_siren", wav_path))

    for wav_path in sorted(glob.glob(os.path.join(SIREN_TRAFFIC, "*.wav"))):
        siren_negative.append(("traffic_noise", wav_path))

    return siren_positive, siren_negative


def collect_urban_dataset_files():
    """Collects siren and non-siren WAV files from UrbanSound8K."""
    urban_siren = []
    urban_non_siren = []

    with open(URBAN_CSV_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            fold_str = "fold" + str(row["fold"])
            fname = row["slice_file_name"]
            path = os.path.join(URBAN_DATASET_DIR, fold_str, fname)
            if not os.path.exists(path):
                continue
            if row["class"] == "siren":
                urban_siren.append(("urban_siren", path))
            else:
                urban_non_siren.append(("urban_" + row["class"], path))

    return urban_siren, urban_non_siren


def extract_features_from_list(file_list, label, description):
    """Extracts MFCCs from a list of (source, path) tuples."""
    X = []
    y = []
    total = len(file_list)
    print(f"\n  Extracting MFCCs for {description} ({total} files)...", flush=True)

    for idx, (source, path) in enumerate(file_list):
        if (idx + 1) % 100 == 0 or (idx + 1) == total:
            print(f"    Processed {idx + 1}/{total}...", flush=True)
        feat = extract_audio_mfcc(path)
        if feat is not None:
            X.append(feat)
            y.append(label)

    return X, y


def load_or_extract_combined_dataset():
    """Loads cached features or extracts from both datasets."""
    os.makedirs(MODELS_DIR, exist_ok=True)

    if os.path.exists(CACHE_FILE):
        print(f"[STMS AI] Loading cached combined features from: {CACHE_FILE}", flush=True)
        data = np.load(CACHE_FILE)
        return data["X"], data["y"]

    print("=" * 70, flush=True)
    print("[STMS AI] Combined Dataset Feature Extraction", flush=True)
    print("=" * 70, flush=True)

    all_X = []
    all_y = []

    # ── 1. Siren Dataset (ambulance + firetruck + traffic) ─────────────────
    print("\n[Dataset 1] Siren Dataset: C:\\Users\\santh\\Downloads\\siren\\sounds", flush=True)
    siren_pos, siren_neg = collect_siren_dataset_files()
    print(f"  Emergency Siren files (ambulance + firetruck): {len(siren_pos)}", flush=True)
    print(f"  Traffic Noise files: {len(siren_neg)}", flush=True)

    X1, y1 = extract_features_from_list(siren_pos, 1, "Siren Dataset -> Emergency Sirens")
    all_X.extend(X1)
    all_y.extend(y1)

    X2, y2 = extract_features_from_list(siren_neg, 0, "Siren Dataset -> Traffic Noise")
    all_X.extend(X2)
    all_y.extend(y2)

    # ── 2. UrbanSound8K Dataset ────────────────────────────────────────────
    print("\n[Dataset 2] UrbanSound8K: C:\\Users\\santh\\Downloads\\urban", flush=True)
    urban_siren, urban_non_siren = collect_urban_dataset_files()
    print(f"  Urban Siren files: {len(urban_siren)}", flush=True)
    print(f"  Urban Non-Siren files: {len(urban_non_siren)}", flush=True)

    X3, y3 = extract_features_from_list(urban_siren, 1, "UrbanSound8K -> Siren")
    all_X.extend(X3)
    all_y.extend(y3)

    # Balance: sample same number of urban non-siren as urban siren
    np.random.seed(42)
    sample_count = min(len(urban_non_siren), len(urban_siren))
    urban_non_siren_sampled = list(
        np.random.choice(range(len(urban_non_siren)), size=sample_count, replace=False)
    )
    urban_neg_selected = [urban_non_siren[i] for i in urban_non_siren_sampled]

    X4, y4 = extract_features_from_list(urban_neg_selected, 0, "UrbanSound8K -> Non-Siren (balanced)")
    all_X.extend(X4)
    all_y.extend(y4)

    X = np.array(all_X)
    y = np.array(all_y)

    # Shuffle the combined dataset
    indices = np.arange(len(X))
    np.random.shuffle(indices)
    X = X[indices]
    y = y[indices]

    print(f"\n[STMS AI] Combined dataset ready! Shape: X={X.shape}, y={y.shape}", flush=True)
    siren_count = int(np.sum(y == 1))
    noise_count = int(np.sum(y == 0))
    print(f"  Class 1 (Emergency Siren): {siren_count}", flush=True)
    print(f"  Class 0 (Non-Siren Noise): {noise_count}", flush=True)

    np.savez_compressed(CACHE_FILE, X=X, y=y)
    print(f"[STMS AI] Saved combined feature cache to: {CACHE_FILE}", flush=True)

    return X, y


# ── Neural Network Functions ──────────────────────────────────────────────────
def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -15.0, 15.0)))

def relu(x):
    return np.maximum(0, x)


def train_neural_network_mlp(X_train, y_train, X_test, y_test, epochs=500, lr=0.005):
    """Trains 2-layer NumPy Neural Network on combined MFCCs."""
    print("\n[STMS AI] Training Pure NumPy Neural Network (MLP) Classifier...", flush=True)
    np.random.seed(42)

    input_dim, hidden_dim, output_dim = 13, 64, 1

    # Standardize
    mean = np.mean(X_train, axis=0)
    std = np.std(X_train, axis=0) + 1e-8
    X_tr = (X_train - mean) / std
    X_te = (X_test - mean) / std

    y_tr = y_train.reshape(-1, 1).astype(float)

    # He initialization
    W1 = np.random.randn(input_dim, hidden_dim) * np.sqrt(2.0 / input_dim)
    b1 = np.zeros((1, hidden_dim))
    W2 = np.random.randn(hidden_dim, output_dim) * np.sqrt(2.0 / hidden_dim)
    b2 = np.zeros((1, output_dim))

    for epoch in range(1, epochs + 1):
        z1 = np.dot(X_tr, W1) + b1
        a1 = relu(z1)
        z2 = np.dot(a1, W2) + b2
        a2 = sigmoid(z2)

        loss = -np.mean(y_tr * np.log(a2 + 1e-8) + (1 - y_tr) * np.log(1 - a2 + 1e-8))

        dz2 = a2 - y_tr
        dW2 = np.dot(a1.T, dz2) / len(X_tr)
        db2 = np.sum(dz2, axis=0, keepdims=True) / len(X_tr)
        da1 = np.dot(dz2, W2.T)
        dz1 = da1 * (z1 > 0).astype(float)
        dW1 = np.dot(X_tr.T, dz1) / len(X_tr)
        db1 = np.sum(dz1, axis=0, keepdims=True) / len(X_tr)

        W1 -= lr * dW1; b1 -= lr * db1
        W2 -= lr * dW2; b2 -= lr * db2

        if epoch % 100 == 0:
            print(f"    Epoch {epoch}/{epochs} | Loss: {loss:.4f}", flush=True)

    # Evaluate
    z1_t = np.dot(X_te, W1) + b1
    a1_t = relu(z1_t)
    z2_t = np.dot(a1_t, W2) + b2
    preds = (sigmoid(z2_t) >= 0.5).astype(int).flatten()

    val_acc = float(accuracy_score(y_test, preds) * 100.0)
    print(f"[STMS AI] Neural Network Validation Accuracy: {val_acc:.2f}%", flush=True)

    # Export
    weights_path = os.path.join(MODELS_DIR, "siren_weights.json")
    weights_data = {
        "model_type": "NumPy-MLP-Combined-Urban+Siren-v3.0",
        "dataset": "UrbanSound8K + Siren (ambulance/firetruck/traffic)",
        "classes": ["NON_EMERGENCY_NOISE", "EMERGENCY_SIREN"],
        "hidden_dim": hidden_dim,
        "mean": mean.tolist(),
        "std": std.tolist(),
        "W1": W1.tolist(), "b1": b1.tolist(),
        "W2": W2.tolist(), "b2": b2.tolist(),
        "validation_accuracy": round(val_acc, 2),
    }
    with open(weights_path, "w") as f:
        json.dump(weights_data, f, indent=2)
    print(f"[STMS AI] Saved neural network weights to: {weights_path}", flush=True)

    return val_acc, weights_data


def train_extratrees_classifier(X_train, y_train, X_test, y_test):
    """Trains ExtraTrees Ensemble Classifier on combined MFCCs."""
    print("\n[STMS AI] Training ExtraTrees Ensemble Classifier...", flush=True)
    model = ExtraTreesClassifier(n_estimators=200, max_depth=20, random_state=42)
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    print(f"[STMS AI] ExtraTrees Validation Accuracy: {acc * 100:.2f}%\n", flush=True)
    print("Classification Report (Combined Dataset):", flush=True)
    print(classification_report(y_test, y_pred, target_names=["Non-Siren Noise", "Emergency Siren"]), flush=True)

    cm = confusion_matrix(y_test, y_pred)
    print("Confusion Matrix:", flush=True)
    print(f"  TN={cm[0][0]}  FP={cm[0][1]}", flush=True)
    print(f"  FN={cm[1][0]}  TP={cm[1][1]}", flush=True)

    model_path = os.path.join(MODELS_DIR, "siren_model.joblib")
    joblib.dump({
        "model": model,
        "classes": ["NON_EMERGENCY_NOISE", "EMERGENCY_SIREN"],
        "num_features": 13,
        "model_type": "ExtraTrees-Combined-Urban+Siren-v3.0",
        "datasets": ["C:\\Users\\santh\\Downloads\\urban", "C:\\Users\\santh\\Downloads\\siren\\sounds"],
        "accuracy": round(float(acc * 100.0), 2),
    }, model_path)
    print(f"[STMS AI] Saved ExtraTrees model to: {model_path}", flush=True)

    return acc


def main():
    X, y = load_or_extract_combined_dataset()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    # Mean siren MFCC profile
    siren_indices = np.where(y == 1)[0]
    mean_siren = np.mean(X[siren_indices], axis=0)
    print(f"\n[STMS AI] Combined Mean Siren MFCC Profile:", flush=True)
    print([round(float(v), 2) for v in mean_siren], flush=True)

    # Train both models
    val_acc_nn, _ = train_neural_network_mlp(X_train, y_train, X_test, y_test)
    val_acc_rf = train_extratrees_classifier(X_train, y_train, X_test, y_test)

    print("\n" + "=" * 70, flush=True)
    print("[STMS AI SUCCESS] Combined Dataset Training Completed!", flush=True)
    print(f"  Datasets: UrbanSound8K + Siren (ambulance/firetruck/traffic)", flush=True)
    print(f"  Total Samples: {len(X)}", flush=True)
    print(f"  MLP Neural Network Accuracy:  {val_acc_nn:.2f}%", flush=True)
    print(f"  ExtraTrees Classifier Accuracy: {val_acc_rf * 100:.2f}%", flush=True)
    print("=" * 70, flush=True)


if __name__ == "__main__":
    main()

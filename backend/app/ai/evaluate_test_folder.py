"""
Test Folder Audio Evaluation Script
Evaluates real-world audio recordings in C:\\Users\\santh\\Downloads\\test
against the trained 2D Audio CNN and ExtraTrees Baseline models.
"""
import os
import glob
import json
import numpy as np
import librosa
import tensorflow as tf
import joblib

def main():
    test_dir = r"C:\Users\santh\Downloads\test"
    models_dir = r"c:\Users\santh\Documents\Codex\2026-07-29\traffic-control-dashboard-v1-0-design\backend\app\ai\models"
    
    print("=" * 80)
    print("  EVALUATING CUSTOM USER TEST FOLDER")
    print(f"  Directory: {test_dir}")
    print("=" * 80)

    # 1. Load Models & Config
    cnn_path = os.path.join(models_dir, "ambulance_siren_cnn.keras")
    et_path = os.path.join(models_dir, "extratrees_siren_baseline.joblib")
    config_path = os.path.join(models_dir, "cnn_config.json")

    cnn_model = tf.keras.models.load_model(cnn_path)
    et_data = joblib.load(et_path)
    et_model = et_data["model"] if isinstance(et_data, dict) else et_data

    cnn_threshold = 0.50
    if os.path.exists(config_path):
        with open(config_path) as f:
            cfg = json.load(f)
            cnn_threshold = float(cfg.get("threshold", 0.50))

    et_threshold = float(et_data.get("threshold", 0.70)) if isinstance(et_data, dict) else 0.70

    print(f"  Loaded Models:")
    print(f"   - 2D Audio CNN       : Threshold = {cnn_threshold:.2f}")
    print(f"   - ExtraTrees Baseline: Threshold = {et_threshold:.2f}\n")

    # Audio constants
    SAMPLE_RATE = 22050
    DURATION = 4.0
    TARGET_SAMPLES = int(SAMPLE_RATE * DURATION)
    N_FFT = 2048
    HOP_LENGTH = 512
    N_MELS = 128
    EXPECTED_TIME_STEPS = 173

    def extract_mel(y_chunk):
        mel = librosa.feature.melspectrogram(
            y=y_chunk, sr=SAMPLE_RATE, n_fft=N_FFT, hop_length=HOP_LENGTH, n_mels=N_MELS, fmin=20, fmax=SAMPLE_RATE//2
        )
        mel_db = librosa.power_to_db(mel, ref=np.max)
        min_v, max_v = mel_db.min(), mel_db.max()
        if max_v - min_v > 1e-6:
            mel_norm = (mel_db - min_v) / (max_v - min_v)
        else:
            mel_norm = np.zeros_like(mel_db)
        if mel_norm.shape[1] < EXPECTED_TIME_STEPS:
            pad_w = EXPECTED_TIME_STEPS - mel_norm.shape[1]
            mel_norm = np.pad(mel_norm, ((0, 0), (0, pad_w)), mode='constant')
        else:
            mel_norm = mel_norm[:, :EXPECTED_TIME_STEPS]
        return mel_norm[..., np.newaxis]

    def extract_handcrafted(y_chunk):
        mfcc = librosa.feature.mfcc(y=y_chunk, sr=SAMPLE_RATE, n_mfcc=13, n_fft=N_FFT, hop_length=HOP_LENGTH)
        d_mfcc = librosa.feature.delta(mfcc)
        dd_mfcc = librosa.feature.delta(mfcc, order=2)
        cent = librosa.feature.spectral_centroid(y=y_chunk, sr=SAMPLE_RATE, n_fft=N_FFT, hop_length=HOP_LENGTH)
        rolloff = librosa.feature.spectral_rolloff(y=y_chunk, sr=SAMPLE_RATE, n_fft=N_FFT, hop_length=HOP_LENGTH)
        zcr = librosa.feature.zero_crossing_rate(y=y_chunk, hop_length=HOP_LENGTH)
        rms = librosa.feature.rms(y=y_chunk, hop_length=HOP_LENGTH)
        feats = np.hstack([
            np.mean(mfcc, axis=1), np.std(mfcc, axis=1),
            np.mean(d_mfcc, axis=1), np.std(d_mfcc, axis=1),
            np.mean(dd_mfcc, axis=1), np.std(dd_mfcc, axis=1),
            [np.mean(cent), np.std(cent), np.mean(rolloff), np.std(rolloff),
             np.mean(zcr), np.std(zcr), np.mean(rms), np.std(rms)]
        ])
        return feats

    # 2. Discover audio files
    files = sorted(glob.glob(os.path.join(test_dir, "*.wav")))
    if not files:
        print(f"No .wav files found in {test_dir}")
        return

    file_results = []
    print(f"Found {len(files)} audio recordings. Running continuous stream temporal analysis...\n")

    for idx, fpath in enumerate(files, 1):
        fname = os.path.basename(fpath)
        y, sr = librosa.load(fpath, sr=SAMPLE_RATE)
        total_duration = len(y) / SAMPLE_RATE

        # Windowing: 4.0 second sliding window with 2.0 second hop
        hop_samples = int(SAMPLE_RATE * 2.0)
        cnn_probs = []
        et_probs = []

        if len(y) < TARGET_SAMPLES:
            chunk = np.pad(y, (0, TARGET_SAMPLES - len(y)), mode='constant')
            mel = extract_mel(chunk)
            p_cnn = float(cnn_model.predict(np.expand_dims(mel, axis=0), verbose=0)[0, 0])
            feats = extract_handcrafted(chunk)
            p_et = float(et_model.predict_proba(feats.reshape(1, -1))[0, 1])
            cnn_probs.append(p_cnn)
            et_probs.append(p_et)
        else:
            for start in range(0, len(y) - TARGET_SAMPLES + 1, hop_samples):
                chunk = y[start : start + TARGET_SAMPLES]
                mel = extract_mel(chunk)
                p_cnn = float(cnn_model.predict(np.expand_dims(mel, axis=0), verbose=0)[0, 0])
                feats = extract_handcrafted(chunk)
                p_et = float(et_model.predict_proba(feats.reshape(1, -1))[0, 1])
                cnn_probs.append(p_cnn)
                et_probs.append(p_et)

        max_cnn = float(np.max(cnn_probs))
        mean_cnn = float(np.mean(cnn_probs))
        max_et = float(np.max(et_probs))
        mean_et = float(np.mean(et_probs))

        cnn_detected = max_cnn >= cnn_threshold
        et_detected = max_et >= et_threshold

        file_results.append({
            "filename": fname,
            "duration": total_duration,
            "windows_count": len(cnn_probs),
            "cnn_max_prob": max_cnn,
            "cnn_mean_prob": mean_cnn,
            "cnn_detected": cnn_detected,
            "et_max_prob": max_et,
            "et_mean_prob": mean_et,
            "et_detected": et_detected,
            "cnn_window_probs": cnn_probs,
            "et_window_probs": et_probs,
        })

        print(f"[{idx}/{len(files)}] {fname}")
        print(f"      Duration: {total_duration:.2f}s | 4s Windows Evaluated: {len(cnn_probs)}")
        print(f"      2D Audio CNN        -> Max: {max_cnn*100:5.1f}% | Mean: {mean_cnn*100:5.1f}% | Classification: {'AMBULANCE' if cnn_detected else 'NON_AMBULANCE'}")
        print(f"      ExtraTrees Baseline -> Max: {max_et*100:5.1f}% | Mean: {mean_et*100:5.1f}% | Classification: {'AMBULANCE' if et_detected else 'NON_AMBULANCE'}")
        print("-" * 80)

    # 3. Overall Statistics & Benchmark Summary
    print("\n" + "=" * 80)
    print("  SUMMARY EVALUATION TABLE ACROSS ALL TEST RECORDINGS")
    print("=" * 80)
    print(f"{'Recording Filename':<44} {'Duration':<9} {'CNN Prob':<10} {'CNN Output':<14} {'ExtraTrees Output'}")
    print("-" * 80)
    for r in file_results:
        cnn_tag = "AMBULANCE" if r["cnn_detected"] else "NON_AMB"
        et_tag = "AMBULANCE" if r["et_detected"] else "NON_AMB"
        print(f"{r['filename'][:42]:<44} {r['duration']:>5.1f}s   {r['cnn_max_prob']*100:>5.1f}%    {cnn_tag:<14} {et_tag}")

    # Total windows evaluated
    total_windows = sum(r["windows_count"] for r in file_results)
    total_duration_all = sum(r["duration"] for r in file_results)
    
    print("\n" + "=" * 80)
    print(f"  TOTAL TEST RECORDING STATISTICS")
    print(f"  - Total Audio Stream Duration : {total_duration_all:.2f} seconds ({total_duration_all/60:.1f} minutes)")
    print(f"  - Total Temporal Windows      : {total_windows} sliding frames")
    print("=" * 80)

if __name__ == "__main__":
    main()

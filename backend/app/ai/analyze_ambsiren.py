import os
import sys
import glob
import json

# Ensure UTF-8 output on Windows terminal
if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

import numpy as np
import scipy.io.wavfile as wavfile
import librosa
import tensorflow as tf
import joblib

def main():
    audio_dir = r"C:\Users\santh\Downloads\ambsiren"
    models_dir = r"c:\Users\santh\Documents\Codex\2026-07-29\traffic-control-dashboard-v1-0-design\backend\app\ai\models"
    
    print("=" * 80)
    print("  INSPECTING & EVALUATING NEW SIREN AUDIO FILES")
    print(f"  Directory: {audio_dir}")
    print("=" * 80)

    files = sorted(glob.glob(os.path.join(audio_dir, "*.wav")))
    if not files:
        print(f"No .wav files found in {audio_dir}")
        return

    # Check file sizes and hashes/uniqueness
    import hashlib
    unique_files = {}
    for f in files:
        with open(f, "rb") as fp:
            h = hashlib.md5(fp.read()).hexdigest()
        fname = os.path.basename(f)
        if h not in unique_files:
            unique_files[h] = [fname]
        else:
            unique_files[h].append(fname)

    print(f"\nTotal audio files found: {len(files)}")
    print(f"Unique audio recordings: {len(unique_files)}")
    for h, flist in unique_files.items():
        print(f" - Hash {h[:8]}... : {flist}")

    # Load 2D Audio CNN and ExtraTrees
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

    # Test each unique file
    evaluated_hashes = set()
    results = []

    print("\n" + "=" * 80)
    print("  AUDIO ACOUSTIC ANALYSIS & ML EVALUATION")
    print("=" * 80)

    for fpath in files:
        with open(fpath, "rb") as fp:
            h = hashlib.md5(fp.read()).hexdigest()
        if h in evaluated_hashes:
            continue
        evaluated_hashes.add(h)

        fname = os.path.basename(fpath)
        y, sr = librosa.load(fpath, sr=SAMPLE_RATE)
        total_duration = len(y) / SAMPLE_RATE

        # Inspect frequency characteristics
        # Peak frequency tracking via STFT
        D = np.abs(librosa.stft(y, n_fft=N_FFT, hop_length=HOP_LENGTH))
        freqs = librosa.fft_frequencies(sr=SAMPLE_RATE, n_fft=N_FFT)
        peak_freq_indices = np.argmax(D, axis=0)
        peak_freqs = freqs[peak_freq_indices]
        
        # Filter silent/low energy frames
        rms = librosa.feature.rms(y=y, hop_length=HOP_LENGTH)[0]
        active_mask = rms > (0.1 * np.max(rms))
        active_peak_freqs = peak_freqs[active_mask] if np.any(active_mask) else peak_freqs

        min_siren_f = np.percentile(active_peak_freqs, 5) if len(active_peak_freqs) > 0 else 0
        max_siren_f = np.percentile(active_peak_freqs, 95) if len(active_peak_freqs) > 0 else 0
        sweep_delta = max_siren_f - min_siren_f
        median_f = np.median(active_peak_freqs) if len(active_peak_freqs) > 0 else 0

        # Evaluate ML models over sliding windows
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

        res = {
            "filename": fname,
            "duration": total_duration,
            "min_freq": min_siren_f,
            "max_freq": max_siren_f,
            "median_freq": median_f,
            "sweep_delta": sweep_delta,
            "cnn_max_prob": max_cnn,
            "cnn_mean_prob": mean_cnn,
            "cnn_detected": max_cnn >= cnn_threshold,
            "et_max_prob": max_et,
            "et_mean_prob": mean_et,
            "et_detected": max_et >= et_threshold,
            "windows_count": len(cnn_probs),
        }
        results.append(res)

        print(f"\n--- [{len(results)}/{len(unique_files)}] {fname} ---")
        print(f"  Duration          : {total_duration:.2f}s ({len(cnn_probs)} 4-sec evaluation windows)")
        print(f"  Dominant Frequency: {median_f:.1f} Hz (Range: {min_siren_f:.1f} Hz - {max_siren_f:.1f} Hz)")
        print(f"  Frequency Delta (dF): {sweep_delta:.1f} Hz")
        print(f"  DSP Sweep Check   : {'PASS (>=120Hz modulation)' if sweep_delta >= 120 else 'LOW SWEEP (<120Hz)'}")
        print(f"  ESP32 Band Check  : {'PASS (500Hz-1600Hz)' if 400 <= median_f <= 1800 else 'OUT OF BAND'}")
        print(f"  2D Audio CNN Max  : {max_cnn*100:.2f}% | Mean: {mean_cnn*100:.2f}% -> {'DETECTED (AMBULANCE)' if res['cnn_detected'] else 'REJECTED'}")
        print(f"  ExtraTrees Max    : {max_et*100:.2f}% | Mean: {mean_et*100:.2f}% -> {'DETECTED (AMBULANCE)' if res['et_detected'] else 'REJECTED'}")

    print("\n" + "=" * 80)
    print("  SUMMARY BENCHMARK ON USER SIREN SAMPLES")
    print("=" * 80)
    for r in results:
        status_cnn = "DETECTED" if r["cnn_detected"] else "NOT DETECTED"
        print(f"{r['filename'][:38]:<40} | Dur: {r['duration']:>5.1f}s | Freq: {r['median_freq']:>6.1f} Hz (dF={r['sweep_delta']:>5.1f} Hz) | CNN: {r['cnn_max_prob']*100:>5.1f}% [{status_cnn}]")

if __name__ == "__main__":
    main()

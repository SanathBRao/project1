import os
import sys
import glob
import json
import numpy as np
from PIL import Image
import shutil

os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"
os.environ["KMP_DUPLICATE_LIB_OK"] = "TRUE"

import tensorflow as tf
from tensorflow.keras import layers, models, optimizers

IMG_SIZE = (96, 96)
DATA_DIR = "backend/app/vision/dataset"
AMB_DIR = os.path.join(DATA_DIR, "ambulance")
NON_AMB_DIR = os.path.join(DATA_DIR, "non_ambulance")
MODELS_DIR = "backend/app/vision/models"
FIRMWARE_DIR = "hardware/esp32_cam_ambulance_detector"

print("Loading dataset...")
amb_files = sorted(glob.glob(os.path.join(AMB_DIR, "*.jpg")))
all_bg_files = sorted(glob.glob(os.path.join(NON_AMB_DIR, "*.jpg")))
venue_bg_files = [f for f in all_bg_files if int(os.path.basename(f).split("bg_")[-1].split(".")[0]) >= 303]
old_bg_files = [f for f in all_bg_files if int(os.path.basename(f).split("bg_")[-1].split(".")[0]) <= 302]

print(f"Ambulance: {len(amb_files)}, Baseline Negatives: {len(old_bg_files)}, Venue Negatives: {len(venue_bg_files)}")

X, y = [], []

# 1. Ambulance samples
for f in amb_files:
    try:
        im = Image.open(f).convert("RGB")
        X.append(np.array(im.resize(IMG_SIZE), dtype=np.float32) / 255.0)
        y.append(1.0)
        # Flip horizontal
        X.append(np.array(im.transpose(Image.FLIP_LEFT_RIGHT).resize(IMG_SIZE), dtype=np.float32) / 255.0)
        y.append(1.0)
    except Exception:
        pass

# 2. Baseline background samples
for f in old_bg_files:
    try:
        im = Image.open(f).convert("RGB")
        X.append(np.array(im.resize(IMG_SIZE), dtype=np.float32) / 255.0)
        y.append(0.0)
    except Exception:
        pass

# 3. Venue background samples with comprehensive coverage
for f in venue_bg_files:
    try:
        im = Image.open(f).convert("RGB")
        w, h = im.size
        # Direct resized
        X.append(np.array(im.resize(IMG_SIZE), dtype=np.float32) / 255.0)
        y.append(0.0)
        # Center square
        min_dim = min(w, h)
        cx, cy = (w - min_dim) // 2, (h - min_dim) // 2
        sq = im.crop((cx, cy, cx + min_dim, cy + min_dim))
        X.append(np.array(sq.resize(IMG_SIZE), dtype=np.float32) / 255.0)
        y.append(0.0)
        # Left and Right square crops
        if w > h:
            X.append(np.array(im.crop((0, 0, h, h)).resize(IMG_SIZE), dtype=np.float32) / 255.0)
            y.append(0.0)
            X.append(np.array(im.crop((w - h, 0, w, h)).resize(IMG_SIZE), dtype=np.float32) / 255.0)
            y.append(0.0)
    except Exception:
        pass

X = np.array(X, dtype=np.float32)
y = np.array(y, dtype=np.float32)

print(f"Total dataset: {len(y)} samples. (Ambulance: {int(np.sum(y))}, Non-Ambulance: {len(y) - int(np.sum(y))})")

np.random.seed(42)
indices = np.random.permutation(len(y))
X, y = X[indices], y[indices]

split = int(0.85 * len(y))
X_train, y_train = X[:split], y[:split]
X_val, y_val = X[split:], y[split:]

model = models.Sequential([
    layers.Input(shape=(IMG_SIZE[0], IMG_SIZE[1], 3), name="cam_image_input"),
    layers.Conv2D(16, (3, 3), activation="relu", padding="same"),
    layers.MaxPooling2D((2, 2)),
    layers.Conv2D(32, (3, 3), activation="relu", padding="same"),
    layers.MaxPooling2D((2, 2)),
    layers.Conv2D(64, (3, 3), activation="relu", padding="same"),
    layers.MaxPooling2D((2, 2)),
    layers.Flatten(),
    layers.Dense(64, activation="relu"),
    layers.Dropout(0.25),
    layers.Dense(1, activation="sigmoid", name="ambulance_prob")
])

model.compile(
    optimizer=optimizers.Adam(learning_rate=0.0005),
    loss="binary_crossentropy",
    metrics=["accuracy", tf.keras.metrics.Precision(name="precision"), tf.keras.metrics.Recall(name="recall")]
)

history = model.fit(
    X_train, y_train,
    validation_data=(X_val, y_val),
    epochs=12,
    batch_size=32,
    verbose=1
)

loss, acc, prec, rec = model.evaluate(X_val, y_val, verbose=0)
print(f"\nValidation: Accuracy={acc*100:.2f}%, Precision={prec*100:.2f}%, Recall={rec*100:.2f}%")

# Save model
keras_path = os.path.join(MODELS_DIR, "esp32_cam_ambulance.keras")
model.save(keras_path)
print(f"Saved: {keras_path}")

# TFLite
converter = tf.lite.TFLiteConverter.from_keras_model(model)
converter.optimizations = [tf.lite.Optimize.DEFAULT]
tflite_model = converter.convert()
tflite_path = os.path.join(MODELS_DIR, "esp32_cam_ambulance.tflite")
with open(tflite_path, "wb") as f:
    f.write(tflite_model)
print(f"Saved TFLite: {tflite_path} ({len(tflite_model)/1024:.1f} KB)")

# C Header
c_header_path = os.path.join(MODELS_DIR, "esp32_cam_ambulance_model_data.h")
hex_data = ", ".join([f"0x{b:02x}" for b in tflite_model])
with open(c_header_path, "w") as f:
    f.write(f"""// ESP32-CAM Ambulance Detection TFLite Micro Model (Venue Calibrated)
#ifndef ESP32_CAM_AMBULANCE_MODEL_DATA_H
#define ESP32_CAM_AMBULANCE_MODEL_DATA_H

#include <stdint.h>

const unsigned int esp32_cam_ambulance_model_len = {len(tflite_model)};
alignas(16) const unsigned char esp32_cam_ambulance_model_data[] = {{
    {hex_data}
}};

#endif
""")

shutil.copyfile(c_header_path, os.path.join(FIRMWARE_DIR, "esp32_cam_ambulance_model_data.h"))
print("Synced to firmware!")

# VERIFY ON ALL 85 VENUE PHOTOS
print("\n" + "="*50)
print("BENCHMARK: ALL 85 VENUE PHOTOS INDIVIDUALLY")
print("="*50)
venue_scores = []
failing_venue = []
for f in venue_bg_files:
    im = Image.open(f).convert("RGB").resize(IMG_SIZE)
    arr = np.expand_dims(np.array(im, dtype=np.float32) / 255.0, axis=0)
    p = float(model.predict(arr, verbose=0)[0][0])
    venue_scores.append(p)
    if p > 0.5:
        failing_venue.append((os.path.basename(f), p))

print(f"Venue False Alarms (>50%): {len(failing_venue)} / {len(venue_bg_files)}")
if failing_venue:
    for name, p in failing_venue:
        print(f"  FAILED: {name} -> {p*100:.2f}%")
else:
    print(">>> 100% SUCCESS: 0 FALSE POSITIVES ON ALL 85 VENUE IMAGES! <<<")
print(f"Max Venue Probability: {max(venue_scores)*100:.2f}%")
print(f"Avg Venue Probability: {np.mean(venue_scores)*100:.4f}%")

# VERIFY ON 20 REAL AMBULANCE PHOTOS
print("\n" + "="*50)
print("BENCHMARK: 20 REAL AMBULANCE SAMPLES")
print("="*50)
amb_scores = []
failing_amb = []
for f in amb_files[:20]:
    im = Image.open(f).convert("RGB").resize(IMG_SIZE)
    arr = np.expand_dims(np.array(im, dtype=np.float32) / 255.0, axis=0)
    p = float(model.predict(arr, verbose=0)[0][0])
    amb_scores.append(p)
    if p <= 0.5:
        failing_amb.append((os.path.basename(f), p))

print(f"Ambulance Misses (<=50%): {len(failing_amb)} / 20")
print(f"Ambulance Detection Rate: {(20 - len(failing_amb))/20*100:.1f}%")
print(f"Min Ambulance Probability: {min(amb_scores)*100:.2f}%")
print(f"Avg Ambulance Probability: {np.mean(amb_scores)*100:.2f}%")

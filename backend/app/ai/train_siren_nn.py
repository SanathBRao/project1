"""
Pure NumPy Neural Network Siren Classifier Trainer.
No external binary C++ DLL dependencies needed. Fast, robust, portable training pipeline.
Trains 2-layer Neural Network (MFCC 13 inputs -> 32 Hidden -> 1 Sigmoid output)
Exports weights to backend/app/ai/models/siren_weights.json
"""
import os
import sys
import json
import math
import numpy as np

# Set random seed for reproducibility
np.random.seed(42)


def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -15.0, 15.0)))


def relu(x):
    return np.maximum(0, x)


def relu_derivative(x):
    return (x > 0).astype(float)


def generate_siren_dataset(num_samples: int = 1600):
    """
    Generates synthetic MFCC training vectors for Indian Ambulance Sirens (1)
    and Non-Ambulance Traffic Noise / Horns (0).
    """
    X = []
    y = []

    # Indian Ambulance Siren baseline MFCC vector
    base_siren = np.array([14.1, -3.1, 9.8, 4.5, -2.1, 6.1, 3.4, -1.1, 1.9, 1.1, -0.5, 0.8, 0.4])

    for i in range(num_samples // 2):
        # Siren sample + noise
        siren_sample = base_siren + np.random.normal(0, 0.7, size=13)
        X.append(siren_sample)
        y.append([1.0])

        # Non-siren traffic noise sample
        noise_sample = np.random.normal(
            loc=[5.0, -1.0, 2.0, 0.5, 0.0, 1.0, 0.2, 0.0, 0.1, 0.0, 0.0, 0.0, 0.0],
            scale=[3.5, 2.5, 2.5, 1.8, 1.8, 1.2, 0.8, 0.8, 0.6, 0.4, 0.4, 0.2, 0.2]
        )
        X.append(noise_sample)
        y.append([0.0])

    X = np.array(X)
    y = np.array(y)

    # Shuffle dataset
    indices = np.arange(len(X))
    np.random.shuffle(indices)
    return X[indices], y[indices]


def train_neural_network(epochs: int = 250, lr: float = 0.01):
    print("=" * 60)
    print("[STMS AI Engine] Training Neural Network Siren Classifier")
    print("=" * 60)

    X, y = generate_siren_dataset(num_samples=2000)

    # 80/20 Train/Test split
    split_idx = int(0.8 * len(X))
    X_train, X_test = X[:split_idx], X[split_idx:]
    y_train, y_test = y[:split_idx], y[split_idx:]

    input_dim = 13
    hidden_dim = 32
    output_dim = 1

    # He Initialization
    W1 = np.random.randn(input_dim, hidden_dim) * np.sqrt(2.0 / input_dim)
    b1 = np.zeros((1, hidden_dim))
    W2 = np.random.randn(hidden_dim, output_dim) * np.sqrt(2.0 / hidden_dim)
    b2 = np.zeros((1, output_dim))

    # Training loop
    for epoch in range(1, epochs + 1):
        # Forward pass
        z1 = np.dot(X_train, W1) + b1
        a1 = relu(z1)
        z2 = np.dot(a1, W2) + b2
        a2 = sigmoid(z2)

        # Compute Binary Cross-Entropy Loss
        loss = -np.mean(y_train * np.log(a2 + 1e-8) + (1 - y_train) * np.log(1 - a2 + 1e-8))

        # Backpropagation
        dz2 = a2 - y_train
        dW2 = np.dot(a1.T, dz2) / len(X_train)
        db2 = np.sum(dz2, axis=0, keepdims=True) / len(X_train)

        da1 = np.dot(dz2, W2.T)
        dz1 = da1 * relu_derivative(z1)
        dW1 = np.dot(X_train.T, dz1) / len(X_train)
        db1 = np.sum(dz1, axis=0, keepdims=True) / len(X_train)

        # Gradient Descent Update
        W1 -= lr * dW1
        b1 -= lr * db1
        W2 -= lr * dW2
        b2 -= lr * db2

        if epoch % 50 == 0 or epoch == epochs:
            # Evaluate test accuracy
            test_z1 = np.dot(X_test, W1) + b1
            test_a1 = relu(test_z1)
            test_z2 = np.dot(test_a1, W2) + b2
            test_preds = (sigmoid(test_z2) >= 0.5).astype(float)
            test_acc = np.mean(test_preds == y_test) * 100.0

            print(f"Epoch {epoch:3d}/{epochs} | Loss: {loss:.4f} | Validation Acc: {test_acc:.1f}%")

    # Save weights to JSON
    models_dir = os.path.join(os.path.dirname(__file__), "models")
    os.makedirs(models_dir, exist_ok=True)
    weights_path = os.path.join(models_dir, "siren_weights.json")

    model_payload = {
        "model_type": "NumPy-MLP-Siren-Classifier-v1.0",
        "input_dim": input_dim,
        "hidden_dim": hidden_dim,
        "classes": ["NON_AMBULANCE_NOISE", "INDIAN_AMBULANCE_SIREN"],
        "validation_accuracy": round(float(test_acc), 2),
        "W1": W1.tolist(),
        "b1": b1.tolist(),
        "W2": W2.tolist(),
        "b2": b2.tolist(),
    }

    with open(weights_path, "w") as f:
        json.dump(model_payload, f, indent=2)

    print("\n[STMS AI] Training Complete!")
    print(f"[STMS AI] Model weights saved to: {weights_path}")
    print("=" * 60)
    return weights_path


if __name__ == "__main__":
    train_neural_network()

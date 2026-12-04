"""
SIEM Analytics System - SentriX ML Model Trainer (8-Feature Schema)

Trains three classification models (Random Forest, Decision Tree, Logistic Regression)
on SentriX's synthetic security log data (backend/data/raw/security_events.csv).
Saves serialized model artifacts (.pkl) and evaluation metrics (model_metrics.json)
to backend/ml/models/ for real-time inference.

Run standalone:
    cd backend
    python -m ml.train_models
"""
import os
import sys
import json
from datetime import datetime, timezone
import joblib
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.tree import DecisionTreeClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
)

# Add backend root to sys.path
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from ml.feature_engineering import prepare_features_df
from data.generate_synthetic import validate_dataset

# Paths
DATA_CSV = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "raw", "security_events.csv")
MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")
METRICS_JSON = os.path.join(MODELS_DIR, "model_metrics.json")


def main():
    print("[*] Starting SentriX ML Model Training Pipeline (Synthetic 8-Feature Schema)...")
    os.makedirs(MODELS_DIR, exist_ok=True)

    if not os.path.exists(DATA_CSV):
        print(f"[ERROR] Training CSV not found at {DATA_CSV}. Run `python -m data.generate_synthetic` first!")
        return

    # Load and validate dataset before training
    df = pd.read_csv(DATA_CSV)
    stats = validate_dataset(df)
    print(f"[OK] Loaded and validated {stats['total_rows']} security log samples from CSV")

    # Extract 8-dimensional feature matrix X and binary target vector y
    X, y = prepare_features_df(df)

    # Train / Test Split (80/20 Stratified)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    print(f"[*] Train set size: {len(X_train)} | Test set size: {len(X_test)}")

    # Initialize 3 classifiers (Logistic Regression wrapped in StandardScaler Pipeline
    # so feature scaling is fitted strictly on X_train without test-set leakage)
    classifiers = {
        "Random Forest": RandomForestClassifier(n_estimators=100, max_depth=12, random_state=42),
        "Decision Tree": DecisionTreeClassifier(max_depth=8, random_state=42),
        "Logistic Regression": Pipeline([
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(max_iter=1000, random_state=42)),
        ]),
    }

    results = []
    rf_confusion = None

    for name, model in classifiers.items():
        print(f"\n[*] Training {name}...")
        model.fit(X_train, y_train)

        # Predictions on held-out test split
        y_pred = model.predict(X_test)

        acc = float(accuracy_score(y_test, y_pred))
        prec = float(precision_score(y_test, y_pred, zero_division=0))
        rec = float(recall_score(y_test, y_pred, zero_division=0))
        f1 = float(f1_score(y_test, y_pred, zero_division=0))

        results.append({
            "model_name": name,
            "accuracy": round(acc, 4),
            "precision_score": round(prec, 4),
            "recall": round(rec, 4),
            "f1_score": round(f1, 4),
            "is_active": name == "Random Forest",
        })

        if name == "Random Forest":
            rf_confusion = confusion_matrix(y_test, y_pred).tolist()

        print(f"    [RESULTS] Accuracy: {acc:.4f} | Precision: {prec:.4f} | Recall: {rec:.4f} | F1: {f1:.4f}")

        # Save model .pkl file
        file_name = name.lower().replace(" ", "_") + ".pkl"
        save_path = os.path.join(MODELS_DIR, file_name)
        joblib.dump(model, save_path)
        print(f"    [OK] Saved model artifact to {save_path}")

    # Persist actual evaluation metrics for dynamic loading in ml_service.py
    metrics_payload = {
        "dataset": "SentriX Synthetic SIEM Dataset (10,000 samples)",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "train_samples": len(X_train),
        "test_samples": len(X_test),
        "models": results,
        "confusion_matrix": {
            "labels": ["Normal", "Malicious"],
            "matrix": rf_confusion or [[0, 0], [0, 0]],
        },
    }
    with open(METRICS_JSON, "w", encoding="utf-8") as f:
        json.dump(metrics_payload, f, indent=2)
    print(f"\n[OK] Saved evaluation metrics to {METRICS_JSON}")

    print("\n" + "=" * 50)
    print("[SUMMARY] SentriX Model Evaluation Comparison:")
    print("=" * 50)
    for res in results:
        print(
            f"  {res['model_name']:20s} | Acc: {res['accuracy'] * 100:.1f}% | "
            f"Prec: {res['precision_score'] * 100:.1f}% | Rec: {res['recall'] * 100:.1f}% | "
            f"F1: {res['f1_score'] * 100:.1f}%"
        )

    print("\n[DONE] SentriX model training pipeline finished successfully!")


if __name__ == "__main__":
    main()

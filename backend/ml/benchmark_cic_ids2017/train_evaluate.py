"""
CIC-IDS2017 Benchmark Training & Evaluation Pipeline

Trains and evaluates:
  1. Majority-Class Baseline (DummyClassifier)
  2. Random Forest Classifier
  3. Decision Tree Classifier
  4. StandardScaler + Logistic Regression Pipeline

Evaluates BOTH:
  - Binary classification (BENIGN vs ATTACK)
  - Multi-class classification (all 15 normalized CIC-IDS2017 labels)

Saves trained artifacts and comprehensive evaluation_report.json to:
  backend/ml/benchmark_cic_ids2017/artifacts/

Run standalone:
  cd backend
  python -m ml.benchmark_cic_ids2017.train_evaluate
"""
import os
import sys
import json
import time
from datetime import datetime, timezone
from typing import Dict, Any, List
import joblib
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.dummy import DummyClassifier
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
    classification_report,
    confusion_matrix,
)

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from ml.benchmark_cic_ids2017.preprocess import load_and_prepare_cic_dataset, DEFAULT_CIC_DIR

ARTIFACTS_DIR = os.path.join(os.path.dirname(__file__), "artifacts")
REPORT_JSON = os.path.join(ARTIFACTS_DIR, "evaluation_report.json")
RANDOM_STATE = 42
RARE_CLASS_TEST_SUPPORT_THRESHOLD = 50


def evaluate_predictions(
    y_true,
    y_pred,
    labels: List[Any],
    is_binary: bool = False,
) -> Dict[str, Any]:
    """Compute comprehensive accuracy, macro/weighted, per-class, and confusion matrix metrics."""
    acc = float(accuracy_score(y_true, y_pred))
    prec_macro = float(precision_score(y_true, y_pred, average="macro", zero_division=0))
    rec_macro = float(recall_score(y_true, y_pred, average="macro", zero_division=0))
    f1_macro = float(f1_score(y_true, y_pred, average="macro", zero_division=0))

    prec_weighted = float(precision_score(y_true, y_pred, average="weighted", zero_division=0))
    rec_weighted = float(recall_score(y_true, y_pred, average="weighted", zero_division=0))
    f1_weighted = float(f1_score(y_true, y_pred, average="weighted", zero_division=0))

    cls_rep = classification_report(
        y_true, y_pred, labels=labels, output_dict=True, zero_division=0
    )

    per_class = {}
    rare_classes_flagged = []
    for lbl in labels:
        key = str(lbl)
        entry = cls_rep.get(key, {})
        support = int(entry.get("support", 0))
        is_rare = support < RARE_CLASS_TEST_SUPPORT_THRESHOLD
        if is_rare:
            rare_classes_flagged.append(key)
        per_class[key] = {
            "precision": round(float(entry.get("precision", 0.0)), 4),
            "recall": round(float(entry.get("recall", 0.0)), 4),
            "f1_score": round(float(entry.get("f1-score", 0.0)), 4),
            "support": support,
            "rare_class_insufficient_support": is_rare,
        }

    cm = confusion_matrix(y_true, y_pred, labels=labels).tolist()

    metrics = {
        "accuracy": round(acc, 4),
        "precision_macro": round(prec_macro, 4),
        "recall_macro": round(rec_macro, 4),
        "f1_macro": round(f1_macro, 4),
        "precision_weighted": round(prec_weighted, 4),
        "recall_weighted": round(rec_weighted, 4),
        "f1_weighted": round(f1_weighted, 4),
        "per_class": per_class,
        "rare_classes_flagged": rare_classes_flagged,
        "confusion_matrix": {
            "labels": [str(l) for l in labels],
            "matrix": cm,
        },
    }

    if is_binary:
        metrics["attack_precision"] = round(float(precision_score(y_true, y_pred, pos_label=1, zero_division=0)), 4)
        metrics["attack_recall"] = round(float(recall_score(y_true, y_pred, pos_label=1, zero_division=0)), 4)
        metrics["attack_f1"] = round(float(f1_score(y_true, y_pred, pos_label=1, zero_division=0)), 4)

    return metrics


def _build_models() -> Dict[str, Any]:
    """Build fresh model instances for benchmark training."""
    return {
        "Majority Baseline": DummyClassifier(strategy="most_frequent"),
        "Random Forest": RandomForestClassifier(
            n_estimators=50, max_depth=16, n_jobs=-1, random_state=RANDOM_STATE
        ),
        "Decision Tree": DecisionTreeClassifier(
            max_depth=16, random_state=RANDOM_STATE
        ),
        # Fit StandardScaler strictly inside Pipeline on X_train only
        "Logistic Regression": Pipeline([
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(max_iter=500, random_state=RANDOM_STATE)),
        ]),
    }


def run_benchmark(
    data_dir: str = DEFAULT_CIC_DIR,
    artifacts_dir: str = ARTIFACTS_DIR,
) -> Dict[str, Any]:
    """
    Execute the complete CIC-IDS2017 preprocessing, stratified 80/20 split,
    binary & multi-class training/evaluation, and artifact persistence.
    """
    os.makedirs(artifacts_dir, exist_ok=True)
    print("[*] Loading and preprocessing CIC-IDS2017 CSV files...")
    t0 = time.time()
    X, y_multi, y_binary, metadata = load_and_prepare_cic_dataset(data_dir)
    print(
        f"[OK] Loaded {metadata['total_raw_rows']:,} raw rows -> "
        f"{metadata['final_clean_rows']:,} clean deduplicated rows "
        f"({metadata['num_features']} features) in {time.time() - t0:.1f}s"
    )

    # Reproducible stratified 80/20 split stratified by multi-class label
    # so both binary and multi-class evaluations use the exact same train/test rows.
    X_train, X_test, y_multi_train, y_multi_test, y_bin_train, y_bin_test = train_test_split(
        X,
        y_multi,
        y_binary,
        test_size=0.20,
        random_state=RANDOM_STATE,
        stratify=y_multi,
    )
    print(f"[*] Stratified 80/20 split: Train={len(X_train):,} | Test={len(X_test):,}")

    multi_labels = sorted(y_multi.unique().tolist())
    bin_labels = [0, 1]

    binary_results = {}
    multiclass_results = {}

    # 1. Binary Classification (BENIGN=0 vs ATTACK=1)
    print("\n=== BINARY CLASSIFICATION (BENIGN vs ATTACK) ===")
    for name, model in _build_models().items():
        t_start = time.time()
        print(f"[*] Training Binary {name}...")
        model.fit(X_train, y_bin_train)
        y_pred = model.predict(X_test)
        elapsed = round(time.time() - t_start, 2)

        res = evaluate_predictions(y_bin_test, y_pred, labels=bin_labels, is_binary=True)
        res["train_time_seconds"] = elapsed
        binary_results[name] = res
        print(
            f"    Acc={res['accuracy']:.4f} | Attack Prec={res['attack_precision']:.4f} "
            f"| Attack Rec={res['attack_recall']:.4f} | Attack F1={res['attack_f1']:.4f} ({elapsed}s)"
        )

        if name != "Majority Baseline":
            fname = f"binary_{name.lower().replace(' ', '_')}.pkl"
            joblib.dump(model, os.path.join(artifacts_dir, fname))

    # 2. Multi-Class Classification (15 normalized labels)
    print("\n=== MULTI-CLASS CLASSIFICATION (15 ATTACK CATEGORIES) ===")
    for name, model in _build_models().items():
        t_start = time.time()
        print(f"[*] Training Multi-Class {name}...")
        model.fit(X_train, y_multi_train)
        y_pred = model.predict(X_test)
        elapsed = round(time.time() - t_start, 2)

        res = evaluate_predictions(y_multi_test, y_pred, labels=multi_labels, is_binary=False)
        res["train_time_seconds"] = elapsed
        multiclass_results[name] = res
        print(
            f"    Acc={res['accuracy']:.4f} | Macro-F1={res['f1_macro']:.4f} "
            f"| Weighted-F1={res['f1_weighted']:.4f} ({elapsed}s)"
        )

        if name != "Majority Baseline":
            fname = f"multiclass_{name.lower().replace(' ', '_')}.pkl"
            joblib.dump(model, os.path.join(artifacts_dir, fname))

    report = {
        "evaluation_date": datetime.now(timezone.utc).isoformat(),
        "dataset": {
            "name": metadata["dataset_name"],
            "official_source": metadata["official_source"],
            "files_loaded": metadata["files_loaded"],
            "num_features": metadata["num_features"],
            "total_raw_rows": metadata["total_raw_rows"],
            "total_nan_cells_raw": metadata["total_nan_cells_raw"],
            "total_inf_cells_raw": metadata["total_inf_cells_raw"],
            "rows_dropped_nan_or_inf": metadata["rows_dropped_nan_or_inf"],
            "intra_file_duplicates_removed": metadata["intra_file_duplicates_removed"],
            "cross_file_duplicates_removed": metadata["cross_file_duplicates_removed"],
            "total_duplicates_removed": metadata["total_duplicates_removed"],
            "final_clean_rows": metadata["final_clean_rows"],
            "class_distribution_clean": metadata["class_distribution_clean"],
            "binary_distribution_clean": metadata["binary_distribution_clean"],
            "preprocessing_notes": metadata["preprocessing_notes"],
        },
        "split": {
            "strategy": "Stratified 80/20 flow-level split (stratified on multi-class label)",
            "random_state": RANDOM_STATE,
            "train_rows": len(X_train),
            "test_rows": len(X_test),
        },
        "limitations": [
            "A random flow-level 80/20 split does NOT establish generalization to unseen capture days, unseen networks, or zero-day attacks.",
            "Severe class imbalance exists: BENIGN accounts for ~80% of flows, while rare classes (e.g., Heartbleed, Web Attack - Sql Injection, Infiltration) have < 50 test samples and cannot be reliably evaluated from aggregate accuracy alone.",
            "This benchmark uses 77 CICFlowMeter network flow features and is kept strictly separate from SentriX's 8-feature SIEM event schema.",
        ],
        "rare_class_threshold": RARE_CLASS_TEST_SUPPORT_THRESHOLD,
        "binary_results": binary_results,
        "multiclass_results": multiclass_results,
    }

    report_path = os.path.join(artifacts_dir, "evaluation_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    print(f"\n[OK] Saved benchmark artifacts and report to {artifacts_dir}")
    return report


def main():
    run_benchmark()


if __name__ == "__main__":
    main()

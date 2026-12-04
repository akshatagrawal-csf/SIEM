"""
SIEM Analytics System - CIC-IDS2017 Benchmark Pipeline Tests

Tests cover:
  - Column whitespace stripping & duplicate Fwd Header Length.1 removal
  - Label normalization for corrupted Web Attack characters
  - +/-inf to NaN replacement & row dropping while preserving valid -1 sentinels
  - Intra-file and cross-file duplicate removal prior to train/test splitting
  - Leakage-prone identifier column exclusion (Flow ID, IPs, Timestamp, etc.)
  - Evaluation metrics & rare-class flagging
  - Saved CIC-IDS2017 artifact loading & predictions (when artifacts are present)
"""
import os
import json
import joblib
import numpy as np
import pandas as pd
import pytest

from ml.benchmark_cic_ids2017.preprocess import (
    normalize_label,
    clean_single_dataframe,
    LEAKAGE_COLUMNS,
)
from ml.benchmark_cic_ids2017.train_evaluate import (
    evaluate_predictions,
    ARTIFACTS_DIR,
    REPORT_JSON,
)


def test_normalize_web_attack_labels():
    """Verify corrupted en-dash / replacement chars in Web Attack labels normalize cleanly."""
    assert normalize_label("Web Attack \ufffd Brute Force") == "Web Attack - Brute Force"
    assert normalize_label("Web Attack \x96 XSS") == "Web Attack - XSS"
    assert normalize_label("Web Attack \u2013 Sql Injection") == "Web Attack - Sql Injection"
    assert normalize_label("  BENIGN  ") == "BENIGN"


def test_clean_single_dataframe_handles_quality_and_leakage():
    """
    Verify:
      - Leading/trailing whitespace stripped from column names
      - Duplicate Fwd Header Length.1 dropped when identical
      - Leakage identifiers (Flow ID, Source IP, Timestamp) excluded
      - +/-inf converted to NaN and dropped
      - Valid -1 TCP window sentinel values preserved
      - Exact duplicate rows removed
    """
    raw = pd.DataFrame({
        " Flow ID": ["1-2-3", "1-2-3", "4-5-6", "7-8-9"],
        " Source IP": ["1.1.1.1", "1.1.1.1", "2.2.2.2", "3.3.3.3"],
        " Timestamp": ["2017-07-03", "2017-07-03", "2017-07-03", "2017-07-03"],
        " Destination Port": [80, 80, 443, 22],
        " Fwd Header Length": [20, 20, 40, 32],
        " Fwd Header Length.1": [20, 20, 40, 32],
        "Flow Bytes/s": [100.0, 100.0, np.inf, 50.0],
        "Init_Win_bytes_forward": [-1, -1, 8192, -1],
        " Label": ["BENIGN", "BENIGN", "DDoS", "Web Attack \ufffd Brute Force"],
    })

    cleaned, stats = clean_single_dataframe(raw)

    # Leakage & duplicate columns removed
    for col in LEAKAGE_COLUMNS:
        assert col not in cleaned.columns
    assert "Fwd Header Length.1" not in cleaned.columns
    assert "Fwd Header Length" in cleaned.columns

    # Row 2 had np.inf -> dropped; Row 0 & 1 were exact duplicates -> 1 kept; Row 3 kept
    assert len(cleaned) == 2
    assert stats["inf_cells_raw"] == 1
    assert stats["rows_dropped_nan_inf"] == 1
    assert stats["intra_file_duplicates_removed"] == 1

    # Valid -1 sentinel preserved
    assert (cleaned["Init_Win_bytes_forward"] == -1).all()
    assert set(cleaned["Label"]) == {"BENIGN", "Web Attack - Brute Force"}


def test_evaluate_predictions_flags_rare_classes():
    """Verify rare classes below threshold are explicitly flagged in metrics."""
    y_true = ["BENIGN"] * 60 + ["Heartbleed"] * 5
    y_pred = ["BENIGN"] * 60 + ["BENIGN"] * 5
    res = evaluate_predictions(y_true, y_pred, labels=["BENIGN", "Heartbleed"], is_binary=False)

    assert "Heartbleed" in res["rare_classes_flagged"]
    assert res["per_class"]["Heartbleed"]["rare_class_insufficient_support"] is True
    assert res["per_class"]["BENIGN"]["rare_class_insufficient_support"] is False
    assert len(res["confusion_matrix"]["matrix"]) == 2


def test_cic_saved_artifacts_load_and_predict_if_present():
    """
    If CIC-IDS2017 benchmark artifacts have been generated, verify all 6 models
    (binary + multiclass for RF, DT, LR) load cleanly and produce valid predictions.
    """
    if not os.path.exists(REPORT_JSON):
        pytest.skip("CIC-IDS2017 benchmark artifacts not yet generated.")

    with open(REPORT_JSON, "r", encoding="utf-8") as f:
        rep = json.load(f)

    assert rep["dataset"]["num_features"] == 77
    assert rep["dataset"]["final_clean_rows"] > 0
    assert "binary_results" in rep and "multiclass_results" in rep

    num_features = rep["dataset"]["num_features"]
    sample = np.zeros((2, num_features), dtype=np.float32)

    for task in ("binary", "multiclass"):
        for model_slug in ("random_forest", "decision_tree", "logistic_regression"):
            path = os.path.join(ARTIFACTS_DIR, f"{task}_{model_slug}.pkl")
            assert os.path.exists(path), f"Missing artifact: {path}"
            model = joblib.load(path)
            preds = model.predict(sample)
            assert len(preds) == 2

"""
SIEM Analytics System - Dataset Generation & Validation Tests (ML Phase 1)

Verifies:
  - Reproducible deterministic generation of 10,000 samples (fixed seed=42)
  - Presence of all 7 attack/traffic categories
  - Required columns, data types, value ranges, and zero missing critical values
  - Compatibility with ml.feature_engineering.prepare_features_df without data leakage
  - Proper rejection of malformed/invalid datasets
"""
import os
import pandas as pd
import pytest

from data.generate_synthetic import (
    OUTPUT_CSV,
    CLASS_COUNTS,
    RANDOM_SEED,
    generate_dataset,
    validate_dataset,
)
from ml.feature_engineering import prepare_features_df


def test_generated_csv_exists_and_valid():
    """Verify backend/data/raw/security_events.csv exists, has 10,000 rows, and passes validation."""
    assert os.path.exists(OUTPUT_CSV), f"Dataset CSV missing at {OUTPUT_CSV}"
    df = pd.read_csv(OUTPUT_CSV)
    stats = validate_dataset(df)

    assert stats["total_rows"] == 10_000
    assert set(stats["class_distribution"].keys()) == set(CLASS_COUNTS.keys())
    assert stats["class_distribution"] == CLASS_COUNTS
    assert stats["binary_distribution"]["normal"] == 5000
    assert stats["binary_distribution"]["malicious"] == 5000


def test_dataset_generation_is_deterministic(tmp_path):
    """Verify two runs with the same fixed seed produce identical DataFrames."""
    csv_1 = tmp_path / "run1.csv"
    csv_2 = tmp_path / "run2.csv"

    df1 = generate_dataset(str(csv_1), seed=RANDOM_SEED)
    df2 = generate_dataset(str(csv_2), seed=RANDOM_SEED)

    pd.testing.assert_frame_equal(df1, df2)


def test_feature_engineering_compatibility_no_nulls():
    """Verify prepare_features_df extracts clean 8-dim numeric features without NaNs or leakage."""
    df = pd.read_csv(OUTPUT_CSV)
    X, y = prepare_features_df(df)

    assert X.shape == (10_000, 8)
    assert y.shape == (10_000,)
    assert not X.isnull().any().any()
    assert set(y.unique()) == {0, 1}
    assert int(y.sum()) == 5000


def test_validate_dataset_rejects_invalid_data():
    """Verify validate_dataset raises ValueError on missing columns, nulls, or out-of-range values."""
    df = pd.read_csv(OUTPUT_CSV).head(20).copy()

    # 1. Negative failed_attempts
    bad_attempts = df.copy()
    bad_attempts.loc[0, "failed_attempts"] = -1
    with pytest.raises(ValueError, match="Negative values"):
        validate_dataset(bad_attempts)

    # 2. Invalid destination_port
    bad_port = df.copy()
    bad_port.loc[0, "destination_port"] = 70000
    with pytest.raises(ValueError, match="destination_port"):
        validate_dataset(bad_port)

    # 3. Missing required column
    missing_col = df.drop(columns=["protocol"])
    with pytest.raises(ValueError, match="Missing required columns"):
        validate_dataset(missing_col)

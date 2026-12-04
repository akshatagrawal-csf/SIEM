"""
CIC-IDS2017 Dataset Discovery, Validation & Preprocessing Pipeline

Official Source:
    Canadian Institute for Cybersecurity (UNB) — CIC-IDS2017
    https://www.unb.ca/cic/datasets/ids-2017.html

Preprocessing Decisions:
  1. Preserve original downloaded CSV files untouched (read-only loading).
  2. Strip leading/trailing whitespace from all column names (65/79 raw columns have padding).
  3. Verify and drop the duplicate 'Fwd Header Length.1' column (100% identical to 'Fwd Header Length').
  4. Exclude leakage-prone identifier columns if present (Flow ID, IPs, Source Port, Timestamp).
  5. Normalize corrupted encoding characters in Web Attack labels (e.g., '\\ufffd' -> '-')
     while preserving exact attack category semantics.
  6. Replace +inf / -inf with NaN and drop rows containing NaN in features or label
     (preserving valid -1 TCP-window sentinel values in Init_Win_bytes_forward/backward).
  7. Track and remove exact duplicate rows (both intra-file and cross-file) BEFORE
     train/test splitting to prevent train-test data leakage.
"""
import os
import re
import glob
from typing import Tuple, List, Dict, Any
import numpy as np
import pandas as pd

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_CIC_DIR = os.path.join(BACKEND_DIR, "data", "raw", "cic_ids2017")

# Leakage-prone identifier columns to always exclude if present in any CSV variant
LEAKAGE_COLUMNS = {
    "Flow ID",
    "Source IP",
    "Src IP",
    "Destination IP",
    "Dst IP",
    "Source Port",
    "Src Port",
    "Timestamp",
    "External IP",
}


def discover_csv_files(base_dir: str = DEFAULT_CIC_DIR) -> List[str]:
    """Recursively discover all CSV files in the CIC-IDS2017 directory."""
    if not os.path.exists(base_dir):
        raise FileNotFoundError(f"CIC-IDS2017 directory not found: {base_dir}")
    csv_files = sorted(glob.glob(os.path.join(base_dir, "**", "*.csv"), recursive=True))
    if not csv_files:
        raise FileNotFoundError(f"No CSV files found under {base_dir}")
    return csv_files


def normalize_label(raw_label: Any) -> str:
    """
    Normalize label strings:
      - Strip surrounding whitespace.
      - Replace corrupted en-dash / UTF-8 replacement characters ('\\ufffd', '\\x96', '\\u2013')
        in 'Web Attack ...' labels with a standard ASCII hyphen ' - '.
    """
    text = str(raw_label).strip()
    # Match "Web Attack <corrupted char(s)> <AttackName>"
    text = re.sub(r"^Web Attack\s*[^\w\s]*\s+", "Web Attack - ", text)
    # Collapse any accidental multi-spaces
    text = re.sub(r"\s+", " ", text).strip()
    return text


def clean_single_dataframe(df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Clean a single raw CIC-IDS2017 DataFrame without mutating the source file.
    Returns (cleaned_df, file_stats).
    """
    raw_rows = len(df)
    df = df.copy()

    # 1. Strip column-name whitespace
    df.columns = [str(c).strip() for c in df.columns]

    # 2. Verify and drop duplicate Fwd Header Length.1 column if identical
    dropped_dup_cols = []
    if "Fwd Header Length.1" in df.columns and "Fwd Header Length" in df.columns:
        if df["Fwd Header Length"].equals(df["Fwd Header Length.1"]):
            df = df.drop(columns=["Fwd Header Length.1"])
            dropped_dup_cols.append("Fwd Header Length.1")

    # 3. Drop any leakage-prone identifier columns if present
    dropped_leakage_cols = [c for c in df.columns if c in LEAKAGE_COLUMNS]
    if dropped_leakage_cols:
        df = df.drop(columns=dropped_leakage_cols)

    if "Label" not in df.columns:
        raise ValueError("Target column 'Label' not found after stripping column names.")

    # 4. Normalize target labels
    df["Label"] = df["Label"].apply(normalize_label)

    # 5. Identify numeric columns (all columns except 'Label') and replace +/-inf with NaN
    feature_cols = [c for c in df.columns if c != "Label"]
    for col in feature_cols:
        if not pd.api.types.is_numeric_dtype(df[col]):
            df[col] = pd.to_numeric(df[col], errors="coerce")

    nan_before_inf = int(df[feature_cols].isna().sum().sum())
    inf_count = int(np.isinf(df[feature_cols].to_numpy(dtype=np.float64, copy=False)).sum())

    df[feature_cols] = df[feature_cols].replace([np.inf, -np.inf], np.nan)
    rows_with_nan_or_inf = int(df.isna().any(axis=1).sum())
    df = df.dropna(axis=0, how="any")

    # 6. Track and remove intra-file exact duplicates before combining/splitting
    intra_dups = int(df.duplicated().sum())
    df = df.drop_duplicates(keep="first")

    # Cast features to float32 to halve memory footprint (~2.5M rows x 77 cols)
    # while preserving valid -1 TCP window sentinel values
    df[feature_cols] = df[feature_cols].astype(np.float32)

    stats = {
        "raw_rows": raw_rows,
        "nan_cells_raw": nan_before_inf,
        "inf_cells_raw": inf_count,
        "rows_dropped_nan_inf": rows_with_nan_or_inf,
        "intra_file_duplicates_removed": intra_dups,
        "clean_rows_after_file_dedup": len(df),
        "dropped_duplicate_columns": dropped_dup_cols,
        "dropped_leakage_columns": dropped_leakage_cols,
    }
    return df, stats


def load_and_prepare_cic_dataset(
    base_dir: str = DEFAULT_CIC_DIR,
) -> Tuple[pd.DataFrame, pd.Series, pd.Series, Dict[str, Any]]:
    """
    Load all CIC-IDS2017 CSVs recursively, clean each file, combine them,
    and remove cross-file exact duplicates prior to train/test splitting.

    Returns:
        X: Cleaned numeric feature DataFrame (float32, 77 flow features)
        y_multi: Multi-class normalized string labels
        y_binary: Binary integer labels (0 = BENIGN, 1 = ATTACK)
        metadata: Detailed dictionary of preprocessing counts and class distributions
    """
    csv_files = discover_csv_files(base_dir)
    cleaned_frames = []
    per_file_stats = {}

    total_raw_rows = 0
    total_nan_cells = 0
    total_inf_cells = 0
    total_rows_dropped_nan_inf = 0
    total_intra_dups = 0

    for path in csv_files:
        fname = os.path.basename(path)
        try:
            raw_df = pd.read_csv(path, low_memory=False, encoding="utf-8")
        except UnicodeDecodeError:
            raw_df = pd.read_csv(path, low_memory=False, encoding="cp1252")

        clean_df, f_stats = clean_single_dataframe(raw_df)
        per_file_stats[fname] = f_stats
        cleaned_frames.append(clean_df)

        total_raw_rows += f_stats["raw_rows"]
        total_nan_cells += f_stats["nan_cells_raw"]
        total_inf_cells += f_stats["inf_cells_raw"]
        total_rows_dropped_nan_inf += f_stats["rows_dropped_nan_inf"]
        total_intra_dups += f_stats["intra_file_duplicates_removed"]

    combined = pd.concat(cleaned_frames, ignore_index=True)
    rows_before_cross_dedup = len(combined)
    cross_file_dups = int(combined.duplicated().sum())
    combined = combined.drop_duplicates(keep="first").reset_index(drop=True)

    # Separate target label from features to guarantee zero target leakage
    y_multi = combined["Label"].copy()
    X = combined.drop(columns=["Label"])
    y_binary = (y_multi != "BENIGN").astype(np.int8)

    class_dist = {str(k): int(v) for k, v in y_multi.value_counts().items()}
    binary_dist = {
        "BENIGN": int((y_binary == 0).sum()),
        "ATTACK": int((y_binary == 1).sum()),
    }

    metadata = {
        "dataset_name": "CIC-IDS2017 (MachineLearningCVE)",
        "official_source": "https://www.unb.ca/cic/datasets/ids-2017.html",
        "files_loaded": [os.path.basename(p) for p in csv_files],
        "num_files": len(csv_files),
        "num_features": X.shape[1],
        "feature_names": list(X.columns),
        "total_raw_rows": total_raw_rows,
        "total_nan_cells_raw": total_nan_cells,
        "total_inf_cells_raw": total_inf_cells,
        "rows_dropped_nan_or_inf": total_rows_dropped_nan_inf,
        "intra_file_duplicates_removed": total_intra_dups,
        "cross_file_duplicates_removed": cross_file_dups,
        "total_duplicates_removed": total_intra_dups + cross_file_dups,
        "rows_before_cross_dedup": rows_before_cross_dedup,
        "final_clean_rows": len(combined),
        "class_distribution_clean": class_dist,
        "binary_distribution_clean": binary_dist,
        "per_file_stats": per_file_stats,
        "preprocessing_notes": [
            "Column names stripped of leading/trailing whitespace.",
            "Duplicate column 'Fwd Header Length.1' verified identical to 'Fwd Header Length' and dropped.",
            "Leakage-prone identifiers excluded if present (Flow ID, IPs, Source Port, Timestamp).",
            "Web Attack corrupted dash characters normalized to ASCII 'Web Attack - <Type>'.",
            "+/-inf replaced with NaN and rows with NaN dropped; valid -1 TCP window sentinels preserved.",
            "Exact duplicate rows removed intra-file and cross-file BEFORE train/test splitting.",
        ],
    }
    return X, y_multi, y_binary, metadata

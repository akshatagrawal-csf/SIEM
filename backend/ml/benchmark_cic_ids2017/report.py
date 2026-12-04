"""
CIC-IDS2017 Benchmark Faculty Demonstration Report Viewer

Displays saved evaluation metrics, per-class scores, confusion matrices,
and methodological notes from evaluation_report.json WITHOUT retraining.

Run standalone:
  cd backend
  python -m ml.benchmark_cic_ids2017.report
"""
import os
import json
import sys

ARTIFACTS_DIR = os.path.join(os.path.dirname(__file__), "artifacts")
REPORT_JSON = os.path.join(ARTIFACTS_DIR, "evaluation_report.json")


def print_report(report_path: str = REPORT_JSON):
    """Load evaluation_report.json and render a readable terminal report."""
    if not os.path.exists(report_path):
        print(
            f"[ERROR] Saved evaluation report not found at {report_path}.\n"
            f"Run `python -m ml.benchmark_cic_ids2017.train_evaluate` first."
        )
        sys.exit(1)

    with open(report_path, "r", encoding="utf-8") as f:
        rep = json.load(f)

    ds = rep["dataset"]
    sp = rep["split"]

    print("=" * 80)
    print("CIC-IDS2017 PUBLIC BENCHMARK EVALUATION REPORT (SAVED ARTIFACTS)")
    print("=" * 80)
    print(f"Dataset        : {ds['name']}")
    print(f"Official Source: {ds['official_source']}")
    print(f"Evaluation Date: {rep['evaluation_date']}")
    print(f"Files Loaded   : {len(ds['files_loaded'])} CSV files ({ds['num_features']} numeric flow features)")
    print(f"Raw Rows       : {ds['total_raw_rows']:,}")
    print(f"NaN / Inf Drop : {ds['rows_dropped_nan_or_inf']:,} rows "
          f"(NaN cells={ds['total_nan_cells_raw']:,}, Inf cells={ds['total_inf_cells_raw']:,})")
    print(f"Dups Removed   : {ds['total_duplicates_removed']:,} "
          f"(intra-file={ds['intra_file_duplicates_removed']:,}, cross-file={ds['cross_file_duplicates_removed']:,})")
    print(f"Clean Rows     : {ds['final_clean_rows']:,}")
    print(f"Split Strategy : {sp['strategy']} (seed={sp['random_state']})")
    print(f"Train / Test   : {sp['train_rows']:,} / {sp['test_rows']:,}")

    print("\n--- BINARY CLASSIFICATION (0=BENIGN, 1=ATTACK) ---")
    print(f"{'Model':22s} | {'Accuracy':>8s} | {'Atk Prec':>8s} | {'Atk Rec':>8s} | {'Atk F1':>8s} | {'Macro F1':>8s}")
    print("-" * 78)
    for model_name, m in rep["binary_results"].items():
        print(
            f"{model_name:22s} | {m['accuracy']*100:7.2f}% | {m['attack_precision']*100:7.2f}% | "
            f"{m['attack_recall']*100:7.2f}% | {m['attack_f1']*100:7.2f}% | {m['f1_macro']*100:7.2f}%"
        )

    print("\n--- BINARY CONFUSION MATRICES ([BENIGN, ATTACK]) ---")
    for model_name, m in rep["binary_results"].items():
        cm = m["confusion_matrix"]["matrix"]
        print(f"  {model_name}: TN={cm[0][0]:,}  FP={cm[0][1]:,}  |  FN={cm[1][0]:,}  TP={cm[1][1]:,}")

    print("\n--- MULTI-CLASS CLASSIFICATION (15 ATTACK CATEGORIES) ---")
    print(f"{'Model':22s} | {'Accuracy':>8s} | {'Macro Prec':>10s} | {'Macro Rec':>9s} | {'Macro F1':>8s} | {'Weighted F1':>11s}")
    print("-" * 82)
    for model_name, m in rep["multiclass_results"].items():
        print(
            f"{model_name:22s} | {m['accuracy']*100:7.2f}% | {m['precision_macro']*100:9.2f}% | "
            f"{m['recall_macro']*100:8.2f}% | {m['f1_macro']*100:7.2f}% | {m['f1_weighted']*100:10.2f}%"
        )

    # Show per-class breakdown for Random Forest
    rf_multi = rep["multiclass_results"].get("Random Forest", {})
    if rf_multi:
        print("\n--- PER-CLASS METRICS (MULTI-CLASS RANDOM FOREST) ---")
        print(f"{'Class Label':30s} | {'Support':>8s} | {'Prec':>7s} | {'Rec':>7s} | {'F1':>7s} | {'Flag'}")
        print("-" * 82)
        for lbl, stats in rf_multi["per_class"].items():
            flag = "RARE (<50 test samples)" if stats["rare_class_insufficient_support"] else ""
            print(
                f"{lbl:30s} | {stats['support']:8,d} | {stats['precision']*100:6.2f}% | "
                f"{stats['recall']*100:6.2f}% | {stats['f1_score']*100:6.2f}% | {flag}"
            )

    print("\n--- METHODOLOGICAL LIMITATIONS ---")
    for note in rep.get("limitations", []):
        print(f"  * {note}")
    print("=" * 80)


def main():
    print_report()


if __name__ == "__main__":
    main()

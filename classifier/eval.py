"""
Check how well each keyword works on YOUR photos, and pick better thresholds.

Put test photos in folders named after keywords (the ids in labels.py):

    testset/
      food/        12 photos of food
      receipt/     8 receipts
      screenshot/  ...
      none/        ordinary photos that should get NONE of the tags you test

A photo can only be in one folder; this tests "does this keyword fire on the
right photos and stay quiet on the others". 20-50 photos per keyword is plenty.

    python eval.py testset

For each keyword you get precision (when it says "food", how often is it food?)
and recall (of the food photos, how many did it find?), plus the threshold
that would have scored best. Copy good thresholds into labels.py and bump
LABELS_VERSION.
"""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

from core import Classifier
from labels import GROUPS

try:  # iPhone photos are HEIC; `pip install pillow-heif` lets Pillow read them
    from pillow_heif import register_heif_opener

    register_heif_opener()
except ImportError:
    pass

EXTS = {".jpg", ".jpeg", ".png", ".webp", ".heic"}
BATCH = 16


def load(path: Path) -> Image.Image | None:
    try:
        img = Image.open(path)
        img.thumbnail((384, 384))  # same size the app sends
        return img.convert("RGB")
    except Exception:
        return None


def main(root: Path) -> None:
    files = [(p, p.parent.name) for p in sorted(root.glob("*/*")) if p.suffix.lower() in EXTS]
    if not files:
        sys.exit(f"No images found in {root}/<keyword>/")

    clf = Classifier()
    print(f"Model: {clf.version}   Photos: {len(files)}\n")

    scores: list[dict[str, float]] = []
    truths: list[str] = []
    for i in range(0, len(files), BATCH):
        chunk = [(load(p), truth) for p, truth in files[i : i + BATCH]]
        chunk = [(img, t) for img, t in chunk if img is not None]
        scores += clf.scores([img for img, _ in chunk])
        truths += [t for _, t in chunk]

    tested = sorted(set(truths) - {"none"})
    thresholds = {l.id: g.threshold for g in GROUPS for l in g.labels}

    print(f"{'keyword':<12}{'photos':>7}{'thresh':>8}{'precision':>11}{'recall':>8}   best thresh (F1)")
    for label in tested:
        if label not in thresholds:
            print(f"{label:<12}  not a keyword in labels.py, skipped")
            continue
        s = [x[label] for x in scores]
        y = [t == label for t in truths]
        p, r = pr(s, y, thresholds[label])
        best_t, best_f = max(((t / 100, f1(*pr(s, y, t / 100))) for t in range(5, 100, 5)), key=lambda x: x[1])
        print(f"{label:<12}{sum(y):>7}{thresholds[label]:>8.2f}{p:>11.0%}{r:>8.0%}   {best_t:.2f} ({best_f:.0%})")

    print("\nMisses (expected keyword scored below threshold):")
    for (path, truth), sc in zip(files, scores):
        if truth in thresholds and truth != "none" and sc[truth] < thresholds[truth]:
            print(f"  {path}  {truth}={sc[truth]:.2f}")


def pr(scores: list[float], truth: list[bool], t: float) -> tuple[float, float]:
    tp = sum(s >= t and y for s, y in zip(scores, truth))
    fp = sum(s >= t and not y for s, y in zip(scores, truth))
    fn = sum(s < t and y for s, y in zip(scores, truth))
    return (tp / (tp + fp) if tp + fp else 0.0, tp / (tp + fn) if tp + fn else 0.0)


def f1(p: float, r: float) -> float:
    return 2 * p * r / (p + r) if p + r else 0.0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python eval.py <testset folder>")
    main(Path(sys.argv[1]))

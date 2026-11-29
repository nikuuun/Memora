"""
Zero-shot photo tagging with CLIP (open_clip).

At start-up every prompt is turned into a text embedding once. For each photo
we compute one image embedding and compare it with those, so tagging costs a
single forward pass per photo, however many keywords there are.
"""

from __future__ import annotations

import os
from dataclasses import dataclass

import numpy as np
import open_clip
import torch
from PIL import Image

from labels import GROUPS, LABELS_VERSION

# ViT-B-32 is a good speed/accuracy balance on CPU. To try another model, set
# CLIP_MODEL / CLIP_PRETRAINED (see open_clip.list_pretrained()).
MODEL = os.environ.get("CLIP_MODEL", "ViT-B-32")
PRETRAINED = os.environ.get("CLIP_PRETRAINED", "laion2b_s34b_b79k")
# CLIP's own temperature. Higher = more confident, peakier scores.
LOGIT_SCALE = 100.0


@dataclass
class Tag:
    id: str
    score: float


def download() -> None:
    """Fetch the weights. Run at Docker build time so start-up is fast."""
    open_clip.create_model_and_transforms(MODEL, pretrained=PRETRAINED)


class Classifier:
    def __init__(self) -> None:
        torch.set_num_threads(max(1, int(os.environ.get("TORCH_THREADS", os.cpu_count() or 1))))
        self.model, _, self.preprocess = open_clip.create_model_and_transforms(MODEL, pretrained=PRETRAINED)
        self.model.eval()
        self.tokenizer = open_clip.get_tokenizer(MODEL)
        self.version = f"{MODEL}/{PRETRAINED}/labels-{LABELS_VERSION}"

        # One averaged ("ensembled") text embedding per label.
        self.group_embeddings: list[np.ndarray] = []
        with torch.no_grad():
            for group in GROUPS:
                rows = []
                for label in group.labels:
                    tokens = self.tokenizer(label.prompts)
                    emb = self.model.encode_text(tokens)
                    emb = emb / emb.norm(dim=-1, keepdim=True)
                    mean = emb.mean(dim=0)
                    rows.append((mean / mean.norm()).numpy())
                self.group_embeddings.append(np.stack(rows))

    def embed(self, images: list[Image.Image]) -> np.ndarray:
        batch = torch.stack([self.preprocess(img.convert("RGB")) for img in images])
        with torch.no_grad():
            emb = self.model.encode_image(batch)
            emb = emb / emb.norm(dim=-1, keepdim=True)
        return emb.numpy()

    def scores(self, images: list[Image.Image]) -> list[dict[str, float]]:
        """Every label's score for every image (used by eval.py to tune thresholds)."""
        img = self.embed(images)
        out: list[dict[str, float]] = [{} for _ in images]
        for group, text in zip(GROUPS, self.group_embeddings):
            logits = LOGIT_SCALE * img @ text.T
            probs = softmax(logits)
            for i in range(len(images)):
                for j, label in enumerate(group.labels):
                    out[i][label.id] = float(probs[i, j])
        return out

    def classify(self, images: list[Image.Image]) -> list[list[Tag]]:
        all_scores = self.scores(images)
        results: list[list[Tag]] = []
        for scores in all_scores:
            tags: list[Tag] = []
            for group in GROUPS:
                ranked = sorted(
                    (l for l in group.labels if l.emit and scores[l.id] >= group.threshold),
                    key=lambda l: scores[l.id],
                    reverse=True,
                )
                tags += [Tag(l.id, round(scores[l.id], 3)) for l in ranked[: group.max_tags]]
            results.append(tags)
        return results


def softmax(x: np.ndarray) -> np.ndarray:
    x = x - x.max(axis=1, keepdims=True)
    e = np.exp(x)
    return e / e.sum(axis=1, keepdims=True)

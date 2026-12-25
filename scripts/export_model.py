"""Export the fitted scikit-learn TF-IDF index for offline browser inference."""

import json
from pathlib import Path

from analyst.planner import metric_index


def model():
    encoder = metric_index.encoder
    return {
        "terms": encoder.get_feature_names_out().tolist(),
        "idf": encoder.idf_.round(8).tolist(),
        "examples": [
            {
                "metric": label,
                "weights": [[int(j), round(float(row[0, j]), 8)] for j in row.indices],
            }
            for label, row in zip(metric_index.labels, metric_index.matrix, strict=True)
        ],
    }


if __name__ == "__main__":
    dest = Path(__file__).resolve().parents[1] / "web" / "src" / "model.json"
    dest.write_text(json.dumps(model(), separators=(",", ":")) + "\n")

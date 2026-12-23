"""Small art-direction model. The samples are synthetic illustrations, not animal observations."""

import numpy as np, json
from sklearn.neural_network import MLPClassifier
from pathlib import Path

rng = np.random.default_rng(42)
# cognition, bulk, swimming, movement, thermal insulation, dexterity, sociality
means = np.array(
    [
        [0.08, 0.18, 0.72, 0.58, 0.18, 0.14, 0.14],
        [0.22, 0.24, 0.44, 0.58, 0.27, 0.24, 0.26],
        [0.24, 0.26, 0.8, 1.05, 0.26, 0.28, 0.28],
        [0.32, 0.33, 0.61, 1.1, 0.34, 0.36, 0.3],
        [0.35, 0.37, 0.32, 1.1, 0.23, 0.35, 0.34],
        [0.4, 0.44, 0.33, 1.1, 0.62, 0.35, 0.39],
        [0.52, 0.38, 0.55, 1.2, 0.41, 0.44, 0.5],
        [0.65, 0.5, 0.4, 1.1, 0.45, 0.65, 0.62],
    ]
)
y = np.repeat(np.arange(8), 300)
x = means[y] + rng.normal(size=(len(y), 7)) * [0.044, 0.1, 0.12, 0.21, 0.12, 0.12, 0.12]
net = MLPClassifier(
    (16,), random_state=11, activation="tanh", max_iter=600, tol=0.0002
).fit(x, y)
weights = [
    a.round(5).tolist()
    for a in (net.coefs_[0], net.intercepts_[0], net.coefs_[1], net.intercepts_[1])
]
Path("model.js").write_text(
    "const net=" + json.dumps(weights, separators=(",", ":")) + ";\n"
)

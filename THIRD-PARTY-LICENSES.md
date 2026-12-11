# Third-party licenses

KeyBeat and its bundled analyzer incorporate the works below. Each component remains
under its own license; this file exists for attribution and compliance.

## Analysis engine

**OpenKeyScan** — key-detection model and analyzer server
Source: https://github.com/rekordcloud/openkeyscan-analyzer
Copyright: Alexander Sommer (rekordcloud)
License: MIT

Used in KeyBeat as the analyzer server (vendored and modified at
`analyzer-source/openkeyscan_analyzer_server.py`: frozen-bundle compatibility and
compressed-audio support) and as the key-detection model distributed inside the
frozen analyzer bundle.

## Bundled in the frozen analyzer

| Component | License |
| --- | --- |
| PyTorch | BSD-3-Clause |
| NumPy | BSD-3-Clause |
| SciPy | BSD-3-Clause |
| librosa | ISC |
| Numba | BSD-3-Clause |
| llvmlite | BSD-2-Clause AND Apache-2.0 WITH LLVM-exception |
| soundfile | BSD-3-Clause |
| PyAV | BSD-3-Clause |
| scikit-learn | BSD-3-Clause |
| audioread | MIT |
| soxr | LGPL-2.1-or-later |
| tqdm | MIT OR MPL-2.0 |

## Application runtime

| Component | License |
| --- | --- |
| Electron | MIT |
| electron-log | MIT |
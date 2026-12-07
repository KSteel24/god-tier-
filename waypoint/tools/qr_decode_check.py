"""Liest die exportierten QR-PNGs mit einem unabhängigen Decoder (OpenCV) und vergleicht mit dem Eingabetext."""
import json, sys
from pathlib import Path
import cv2

out = Path(__file__).resolve().parent / "out"
expected = json.loads((out / "expected.json").read_text(encoding="utf-8"))
# Zwei Detektoren: Der Standard-Detektor von OpenCV verfehlt bei Stichproben (2 von 112) die Finder-Erkennung,
# der Aruco-Detektor liest dieselben Bilder. Ein Treffer eines der beiden belegt einen gültigen Code.
dets = [cv2.QRCodeDetector(), cv2.QRCodeDetectorAruco()]
ok = 0
for name, text in expected.items():
    img = cv2.imread(str(out / f"{name}.png"), cv2.IMREAD_GRAYSCALE)
    got = ""
    for det in dets:
        got = det.detectAndDecode(img)[0]
        if got == text:
            break
    same = got == text
    ok += same
    print(f"{'OK  ' if same else 'FAIL'} {name}: {got[:60]!r}")
print(f"{'PASS' if ok == len(expected) else 'FAIL'}, {ok}/{len(expected)} decodiert, Text {'identisch' if ok == len(expected) else 'abweichend'}")
sys.exit(0 if ok == len(expected) else 1)

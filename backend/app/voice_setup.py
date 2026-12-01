"""Download the free, open-source voice models used by the server.

    python -m app.voice_setup            # Piper German voice + Whisper base
    python -m app.voice_setup --no-stt   # TTS voices only

Piper voices: https://huggingface.co/rhasspy/piper-voices (MIT / CC licenses per voice)
Whisper:      https://huggingface.co/Systran/faster-whisper-base (MIT)
"""

import argparse
import shutil
import urllib.request
from pathlib import Path

from app.core.config import get_settings
from app.services.voice_service import MODELS_DIR, PIPER_VOICES

PIPER_BASE = "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0"


def _download(url: str, dest: Path) -> None:
    if dest.exists() and dest.stat().st_size > 0:
        print(f"  ✓ {dest.name} (already present)")
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    print(f"  ↓ {dest.name}")
    with urllib.request.urlopen(url) as r, open(tmp, "wb") as f:  # noqa: S310 (fixed https URLs)
        shutil.copyfileobj(r, f)
    tmp.rename(dest)


def piper_voices() -> None:
    print("Piper voices:")
    for name in PIPER_VOICES.values():
        lang_region, speaker, quality = name.split("-")
        lang = lang_region.split("_")[0]
        base = f"{PIPER_BASE}/{lang}/{lang_region}/{speaker}/{quality}/{name}"
        for suffix in (".onnx", ".onnx.json"):
            _download(f"{base}{suffix}?download=true", MODELS_DIR / "piper" / f"{name}{suffix}")


def whisper_model() -> None:
    size = get_settings().whisper_model
    print(f"Whisper '{size}':")
    base = f"https://huggingface.co/Systran/faster-whisper-{size}/resolve/main"
    for f in ("config.json", "model.bin", "tokenizer.json", "vocabulary.txt"):
        _download(f"{base}/{f}?download=true", MODELS_DIR / "whisper" / size / f)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--no-stt", action="store_true", help="skip the Whisper speech-recognition model")
    args = parser.parse_args()
    piper_voices()
    if not args.no_stt:
        whisper_model()
    print("Done. Restart the API to pick up the models.")


if __name__ == "__main__":
    main()

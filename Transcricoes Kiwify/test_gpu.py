import os
from pathlib import Path
BASE = Path(__file__).parent
nvidia = BASE / ".venv" / "Lib" / "site-packages" / "nvidia"
bin_dirs = []
if nvidia.is_dir():
    for sub in nvidia.iterdir():
        b = sub / "bin"
        if b.is_dir():
            bin_dirs.append(str(b))
            os.add_dll_directory(str(b))
if bin_dirs:
    os.environ["PATH"] = os.pathsep.join(bin_dirs) + os.pathsep + os.environ.get("PATH", "")

import ctranslate2
print("CUDA device count (ctranslate2):", ctranslate2.get_cuda_device_count())

from faster_whisper import WhisperModel
f = sorted((BASE / "audio").glob("*.mp3"))[0]
print("Testando GPU com modelo tiny em:", f.name)
m = WhisperModel("tiny", device="cuda", compute_type="float16")
segs, info = m.transcribe(str(f), language="pt", beam_size=1)
txt = " ".join(s.text for s in segs)
print("OK GPU. Trecho:", txt[:160])

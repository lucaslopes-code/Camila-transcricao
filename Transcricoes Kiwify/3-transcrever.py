# Transcreve todos os .mp3 da pasta audio/ para .txt em transcricoes/ usando faster-whisper.
# Tenta GPU (CUDA/float16); se falhar, cai para CPU (int8).
import os
import sys
import time
from pathlib import Path

BASE = Path(__file__).parent
AUDIO = BASE / "audio"
OUT = BASE / "transcricoes"
OUT.mkdir(exist_ok=True)

# Windows: garante que as DLLs do cuDNN/cuBLAS (instaladas via pip) sejam encontradas.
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

from faster_whisper import WhisperModel

MODEL = os.environ.get("WHISPER_MODEL", "large-v3")

def load_model():
    try:
        m = WhisperModel(MODEL, device="cuda", compute_type="float16")
        print(f"Modelo {MODEL} carregado na GPU (CUDA/float16).")
        return m
    except Exception as e:
        print(f"GPU indisponivel ({type(e).__name__}: {e}). Caindo para CPU (int8).")
        m = WhisperModel(MODEL, device="cpu", compute_type="int8")
        print(f"Modelo {MODEL} carregado na CPU (int8).")
        return m

def main():
    files = sorted(AUDIO.glob("*.mp3"))
    if not files:
        print("Nenhum mp3 em audio/. Rode o download primeiro.")
        sys.exit(1)
    model = load_model()
    print(f"{len(files)} arquivo(s) para transcrever.\n")
    total0 = time.time()
    for i, f in enumerate(files, 1):
        out = OUT / (f.stem + ".txt")
        if out.exists() and out.stat().st_size > 0:
            print(f"[{i}/{len(files)}] ja existe, pulando: {f.stem}")
            continue
        t0 = time.time()
        segments, info = model.transcribe(
            str(f), language="pt", beam_size=5, vad_filter=True,
        )
        linhas = [seg.text.strip() for seg in segments]
        out.write_text("\n".join(linhas).strip() + "\n", encoding="utf-8")
        dur = info.duration or 0
        el = time.time() - t0
        print(f"[{i}/{len(files)}] OK {f.stem}  (audio {dur:.0f}s em {el:.0f}s)")
    print(f"\nConcluido em {time.time()-total0:.0f}s. Saida: {OUT}")

if __name__ == "__main__":
    main()

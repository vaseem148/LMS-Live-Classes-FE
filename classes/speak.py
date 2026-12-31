"""Speaks the sentences of the prepared classes, on this computer: speak.py <models> <list.json> <folder>

The list has the sentences: [{"key": "…", "text": "…", "voice": 4}, …]. For each of them there is a sound afterwards, <key>.wav,
and the times of its words, <key>.json. What is there already is not spoken again. The models are Supertonic 3 (the voice)
and Parakeet (which finds the words again), as sherpa-onnx has them.
"""

import json
import sys
from pathlib import Path

import numpy as np
import sherpa_onnx
import soundfile

RATE = 48_000


def resample(sound: np.ndarray, rate: int) -> np.ndarray:
    """To 48 kHz, which is what Opus works with. Done on the spectrum, because every sentence is short."""
    if rate == RATE:
        return sound
    sound = np.concatenate([sound, np.zeros(rate // 10, np.float32)])
    count = round(len(sound) * RATE / rate)
    spectrum = np.fft.rfft(sound)
    wanted = np.zeros(count // 2 + 1, spectrum.dtype)
    wanted[: min(len(wanted), len(spectrum))] = spectrum[: len(wanted)]
    return (np.fft.irfft(wanted, count) * count / len(sound)).astype(np.float32)


def level(sound: np.ndarray) -> np.ndarray:
    """All voices equally loud, and no peak too high."""
    loud = np.abs(sound) > 0.02
    rms = float(np.sqrt(np.mean(sound[loud] ** 2))) if loud.any() else 1.0
    sound = sound * (0.115 / rms)
    return np.tanh(sound * 1.05) / 1.05


def trimmed(sound: np.ndarray) -> np.ndarray:
    """Without the silence before the first sound and after the last one."""
    loud = np.flatnonzero(np.abs(sound) > 0.012)
    if not len(loud):
        return sound
    return sound[max(0, loud[0] - RATE // 40) : loud[-1] + RATE // 12]


def words(recogniser: sherpa_onnx.OfflineRecognizer, sound: np.ndarray) -> list[list]:
    stream = recogniser.create_stream()
    stream.accept_waveform(RATE, np.concatenate([sound, np.zeros(RATE // 2, np.float32)]))
    recogniser.decode_stream(stream)
    found: list[list] = []
    for token, start in zip(stream.result.tokens, stream.result.timestamps, strict=True):
        if token.startswith((" ", "▁")) or not found:
            found.append([token.strip(" ▁"), round(start, 3)])
        else:
            found[-1][0] += token
    return found


def main(models: Path, wanted: Path, folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    todo = [one for one in json.loads(wanted.read_text("utf8")) if not (folder / f"{one['key']}.json").exists()]
    if not todo:
        return

    def path(name: str) -> str:
        return str(models / name)

    voice = sherpa_onnx.OfflineTtsSupertonicModelConfig(
        duration_predictor=path("voice/duration_predictor.int8.onnx"),
        text_encoder=path("voice/text_encoder.int8.onnx"),
        vector_estimator=path("voice/vector_estimator.int8.onnx"),
        vocoder=path("voice/vocoder.int8.onnx"),
        tts_json=path("voice/tts.json"),
        unicode_indexer=path("voice/unicode_indexer.bin"),
        voice_style=path("voice/voice.bin"),
    )
    model = sherpa_onnx.OfflineTtsModelConfig(supertonic=voice, num_threads=3, provider="cpu")
    tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=model))
    recogniser = sherpa_onnx.OfflineRecognizer.from_transducer(
        tokens=path("recogniser/tokens.txt"),
        encoder=path("recogniser/encoder.int4.onnx"),
        decoder=path("recogniser/decoder.int8.onnx"),
        joiner=path("recogniser/joiner.int8.onnx"),
        num_threads=3,
        model_type="nemo_transducer",
        feature_dim=128,
    )
    for one in todo:
        how = sherpa_onnx.GenerationConfig()
        how.sid, how.speed, how.num_steps = one["voice"], one.get("speed", 1.0), 10
        how.extra = {"lang": "en"}
        audio = tts.generate(one["text"], how)
        sound = trimmed(level(resample(np.asarray(audio.samples, np.float32), audio.sample_rate)))
        soundfile.write(folder / f"{one['key']}.wav", sound, RATE, subtype="PCM_16")
        found = {"long": round(len(sound) / RATE, 3), "words": words(recogniser, sound)}
        (folder / f"{one['key']}.json").write_text(json.dumps(found, ensure_ascii=False), "utf8")
        print(f"{found['long']:6.2f} s  {' '.join(word for word, _ in found['words'])}", flush=True)


if __name__ == "__main__":
    main(*map(Path, sys.argv[1:4]))

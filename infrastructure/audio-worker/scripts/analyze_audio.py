import hashlib
import json
import math
import re
import subprocess
import sys
from pathlib import Path

MAX_SIZE = 500_000_000
MAX_DURATION = 3600

def run(directory, command):
    return subprocess.run(
        [
            "docker", "run", "--rm",
            "--network", "none",
            "--read-only",
            "--cap-drop", "ALL",
            "--security-opt", "no-new-privileges",
            "--memory", "512m",
            "--cpus", "2",
            "--pids-limit", "128",
            "-v", f"{directory}:/work:ro",
            "kodoro/audio-worker:dev",
            *command
        ],
        capture_output=True,
        text=True,
        timeout=180,
        check=True
    )

def sha256(path):
    digest = hashlib.sha256()

    with path.open("rb") as source:
        for chunk in iter(
            lambda: source.read(1024 * 1024), b""
        ):
            digest.update(chunk)

    return digest.hexdigest()

def finite(value):
    try:
        number = float(value)

        return number if math.isfinite(number) else None
    except (ValueError, TypeError):
        return None

def analyze(path):
    path = path.resolve(strict=True)

    if not path.is_file():
        raise ValueError("Invalid file")

    report = {
        "file": path.name,
        "sizeBytes": path.stat().st_size,
        "policyVersion": "studio-v1-draft",
        "publicationAuthorized": False,
        "issues": []
    }

    def issue(code, severity, message):
        report["issues"].append({
            "code": code,
            "severity": severity,
            "message": message
        })

    def finish():
        severities = {
            item["severity"]
            for item in report["issues"]
        }

        if "BLOCKING" in severities:
            report["status"] = "TECHNICAL_FAILED"
        elif "CORRECTION" in severities:
            report["status"] = "CORRECTION_REQUIRED"
        elif "WARNING" in severities:
            report["status"] = "MANUAL_REVIEW"
        else:
            report["status"] = "TECHNICAL_PASSED"

        return report

    if not 0 < report["sizeBytes"] <= MAX_SIZE:
        issue(
            "INVALID_SIZE",
            "BLOCKING",
            "Taille de fichier non autorisee."
        )
        return finish()

    report["sha256"] = sha256(path)

    # Montage limite au dossier local de test.
    # Ce prototype ne doit pas traiter un depot public.
    source = "/work/" + path.name

    try:
        probe = run(path.parent, [
            "ffprobe",
            "-v", "error",
            "-protocol_whitelist", "file,pipe",
            "-show_format",
            "-show_streams",
            "-of", "json",
            source
        ])

        data = json.loads(probe.stdout)

    except subprocess.CalledProcessError:
        issue(
            "PROBE_FAILED",
            "BLOCKING",
            "Lecture technique impossible."
        )
        return finish()

    streams = [
        stream
        for stream in data.get("streams", [])
        if stream.get("codec_type") == "audio"
    ]

    if len(streams) != 1:
        issue(
            "INVALID_AUDIO_STREAMS",
            "BLOCKING",
            "Une seule piste audio est attendue."
        )
        return finish()

    stream = streams[0]
    container = data.get("format", {})

    codec = stream.get("codec_name", "")
    formats = container.get("format_name", "").split(",")

    sample_rate = int(stream.get("sample_rate") or 0)
    channels = int(stream.get("channels") or 0)

    bit_depth = int(
        stream.get("bits_per_raw_sample")
        or stream.get("bits_per_sample")
        or 0
    )

    bitrate = int(
        stream.get("bit_rate") or 0
    )

    duration = finite(container.get("duration"))

    report["technical"] = {
        "formats": formats,
        "codec": codec,
        "sampleRate": sample_rate,
        "channels": channels,
        "bitDepth": bit_depth or None,
        "bitrate": bitrate or None,
        "durationSeconds": duration
    }

    allowed = (
        ("wav" in formats and codec in {
            "pcm_s16le", "pcm_s24le", "pcm_s32le"
        })
        or ("flac" in formats and codec == "flac")
        or ("mp3" in formats and codec == "mp3")
    )

    if not allowed:
        issue(
            "UNSUPPORTED_FORMAT",
            "BLOCKING",
            "Format ou codec non autorise."
        )

    if duration is None or not 0 < duration <= MAX_DURATION:
        issue(
            "INVALID_DURATION",
            "BLOCKING",
            "Duree invalide ou excessive."
        )

    if sample_rate < 44100:
        issue(
            "LOW_SAMPLE_RATE",
            "CORRECTION",
            "Frequence inferieure a 44,1 kHz."
        )

    if codec != "mp3" and bit_depth < 16:
        issue(
            "LOW_BIT_DEPTH",
            "CORRECTION",
            "Resolution inferieure a 16 bits ou inconnue."
        )

    if channels != 2:
        issue(
            "CHANNEL_REVIEW",
            "WARNING",
            "Configuration des canaux a examiner."
        )

    if codec == "mp3" and bitrate < 320000:
        issue(
            "LOW_MP3_BITRATE",
            "CORRECTION",
            "Master WAV ou FLAC recommande."
        )

    if any(
        item["severity"] == "BLOCKING"
        for item in report["issues"]
    ):
        return finish()

    try:
        result = run(path.parent, [
            "ffmpeg",
            "-nostdin",
            "-hide_banner",
            "-xerror",
            "-protocol_whitelist", "file,pipe",
            "-i", source,
            "-map", "0:a:0",
            "-af",
            "loudnorm=I=-14:TP=-1:LRA=11:print_format=json",
            "-f", "null", "-"
        ])

    except subprocess.CalledProcessError:
        issue(
            "DECODE_FAILED",
            "BLOCKING",
            "Echec du decodage audio."
        )
        return finish()

    matches = re.findall(
        r'\{\s*"input_i"[\s\S]*?\}',
        result.stderr
    )

    if not matches:
        issue(
            "LOUDNESS_UNAVAILABLE",
            "BLOCKING",
            "Mesures acoustiques indisponibles."
        )
        return finish()

    metrics = json.loads(matches[-1])

    loudness = finite(metrics.get("input_i"))
    peak = finite(metrics.get("input_tp"))
    dynamic_range = finite(metrics.get("input_lra"))

    report["acoustic"] = {
        "integratedLufs": loudness,
        "truePeakDbtp": peak,
        "loudnessRangeLu": dynamic_range
    }

    if loudness is None or loudness < -50:
        issue(
            "SILENT_OR_VERY_QUIET",
            "CORRECTION",
            "Signal silencieux ou niveau tres faible."
        )

    if peak is None:
        issue(
            "PEAK_UNAVAILABLE",
            "WARNING",
            "True Peak non mesurable."
        )
    elif peak > -1:
        issue(
            "TRUE_PEAK_REVIEW",
            "WARNING",
            "True Peak superieur au seuil recommande."
        )

    return finish()

if __name__ == "__main__":
    try:
        if len(sys.argv) != 2:
            raise ValueError("One file required")

        report = analyze(Path(sys.argv[1]))

        print(json.dumps(
            report,
            indent=2,
            ensure_ascii=False,
            allow_nan=False
        ))

    except Exception as error:
        print(json.dumps({
            "status": "ANALYSIS_ERROR",
            "errorType": type(error).__name__,
            "publicationAuthorized": False
        }))

        sys.exit(1)

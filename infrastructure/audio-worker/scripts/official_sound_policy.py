"""Additional acoustic checks for the private KÖDÖRÖ official catalogue."""
import math
import re
import subprocess

def extend(raw, path, run):
    # The base studio worker has already fully decoded the file for loudnorm.
    # Long pauses and extreme loudness are independent of encoding quality.
    issues=raw["issues"]
    acoustic=raw.setdefault("acoustic",{})
    acoustic["longSilenceSeconds"]=None
    def issue(code,severity):
        if not any(i["code"]==code for i in issues):
            issues.append({"code":code,"severity":severity})
    if not any(i["severity"]=="BLOCKING" for i in issues):
        loudness=acoustic.get("integratedLufs")
        peak=acoustic.get("truePeakDbtp")
        if loudness is not None:
            if loudness < -24: issue("LOUDNESS_LOW","CORRECTION")
            elif loudness > -8: issue("LOUDNESS_HIGH","WARNING")
        if peak is not None and peak >= 0: issue("CLIPPING_RISK","CORRECTION")
        try:
            result=run(path.parent,["ffmpeg","-nostdin","-hide_banner","-xerror","-protocol_whitelist","file,pipe","-i","/work/"+path.name,"-map","0:a:0","-af","silencedetect=noise=-50dB:d=3","-f","null","-"])
            values=[float(v) for v in re.findall(r"silence_duration:\s*([0-9]+(?:\.[0-9]+)?)",result.stderr)]
            starts=len(re.findall(r"silence_start:",result.stderr))
            ends=len(values)
            if starts!=ends or any(not math.isfinite(v) or v<0 or v>3600 for v in values) or sum(values)>3600:
                issue("SILENCE_UNAVAILABLE","BLOCKING")
            else:
                acoustic["longSilenceSeconds"]=round(sum(values),3)
                if values: issue("LONG_SILENCE","WARNING")
        except subprocess.CalledProcessError:
            issue("SILENCE_UNAVAILABLE","BLOCKING")
    severities={i["severity"] for i in issues}
    raw["status"]=("TECHNICAL_FAILED" if "BLOCKING" in severities else "CORRECTION_REQUIRED" if "CORRECTION" in severities else "MANUAL_REVIEW" if "WARNING" in severities else "TECHNICAL_PASSED")
    return raw

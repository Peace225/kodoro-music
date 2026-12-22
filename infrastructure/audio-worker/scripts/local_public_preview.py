"""Local, trusted excerpt transcoder. Input and output are never published directly."""
import json,math,os,shutil,subprocess,tempfile
from pathlib import Path
MAX_BYTES=500000

def run_tool(tool,args,directory):
    if shutil.which(tool):
        return subprocess.run([tool,*args],cwd=directory,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True,timeout=60).stdout
    return subprocess.run(["docker","run","--rm","--network","none","--memory","256m","--cpus","1.5",
        "-v",str(directory)+":/work:ro","-w","/work","--entrypoint",tool,"kodoro/audio-worker:dev",*args],
        stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True,timeout=90).stdout

def probe(name,directory):
    raw=run_tool("ffprobe",["-v","error","-show_entries","format=duration:stream=codec_type","-of","json",name],directory)
    value=json.loads(raw)
    if not any(s.get("codec_type")=="audio" for s in value.get("streams",[])):raise ValueError("Aucune piste audio")
    duration=float(value["format"]["duration"])
    if not math.isfinite(duration) or duration<=0:raise ValueError("Durée non vérifiable")
    return duration

def make_preview(source:bytes,reported_seconds:int)->tuple[bytes,int]:
    if len(source) not in range(256,24*1024*1024+1) or not isinstance(reported_seconds,int) or not 3<=reported_seconds<=3600:
        raise ValueError("Source trop courte ou invalide")
    with tempfile.TemporaryDirectory(prefix="kodoro-private-excerpt-") as directory:
        directory=Path(directory).resolve(); path=directory/"input.bin"
        with path.open("xb") as f:os.fchmod(f.fileno(),0o600);f.write(source)
        actual=probe("input.bin",directory)
        # Reserve encoder padding room. Never copy the entire source, even for short titles.
        maximum=min(30.0,reported_seconds/3,actual/3)
        target=maximum-0.25
        if target<0.8:raise ValueError("Source trop courte pour un extrait distinct")
        output=run_tool("ffmpeg",["-v","error","-nostdin","-i","input.bin","-map","0:a:0","-vn","-sn","-dn","-map_metadata","-1","-map_chapters","-1",
            "-t",f"{target:.3f}","-codec:a","libmp3lame","-b:a","96k","-ar","44100","-ac","2","-f","mp3","pipe:1"],directory)
        if not 256<=len(output)<=MAX_BYTES:raise ValueError("Taille d'extrait invalide")
        out=directory/"excerpt.mp3"
        with out.open("xb") as f:os.fchmod(f.fileno(),0o600);f.write(output)
        measured=probe("excerpt.mp3",directory);ms=math.ceil(measured*1000)
        if ms>math.floor(maximum*1000) or ms<1 or measured>=actual:
            raise ValueError("Durée d'extrait non conforme")
        return output,ms

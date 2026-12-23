"""KÖDÖRÖ local-only official sound worker. No HTTP endpoint or publication authority."""
import argparse, base64, fcntl, hashlib, json, math, os, re, runpy, signal, stat, subprocess, sys, tempfile, threading, uuid
from pathlib import Path
REPO = Path(__file__).resolve().parents[3]
MIGRATION = "packages/database/prisma/migrations/20261222115600_official_sound_quality/migration.sql"
MIGRATION_SHA = "83277bf5c5ee2063029234cde44fbaa9eb24721267f83657e2c40ac57fbe865a"
POLICY_SHA = "3757a0e2890872d5e0db8e3f98286f57f324ecefb815501f9e3bb97d629775e6"
WORKER = Path("infrastructure/audio-worker/scripts/analyze_audio.py")

WORKER_SHA = "99e59abfa0874f33e93a28ecf1de05bf9abbe3407887ff7d89f4f80f8a9166c3"

DOCKER_PREFIX = ["docker"]
MAX_AUDIO = 24 * 1024 * 1024

FORMATS = {"WAV":"wav","FLAC":"flac","MP3":"mp3"}

SEVERITIES = {"INFO","WARNING","CORRECTION","BLOCKING"}

def local_path(repo, relative):
    result = repo
    for piece in relative.parts:
        result = result / piece
        if result.is_symlink():
            raise ValueError(f"Lien symbolique refusé : {relative}")
    return result

def docker_argv():
    if os.environ.get("DOCKER_CONTEXT") or os.environ.get("DOCKER_HOST") or os.environ.get("DATABASE_URL"):
        raise ValueError("Activation locale refusée avec DOCKER_CONTEXT, DOCKER_HOST ou DATABASE_URL exporté.")
    global DOCKER_PREFIX
    host = subprocess.check_output(["docker", "context", "inspect", "--format", "{{.Endpoints.docker.Host}}"], text=True, timeout=15).strip()
    if not host.startswith("unix:///"):raise ValueError("Docker distant interdit.")
    DOCKER_PREFIX = ["docker","--host",host]
    ports = subprocess.check_output(DOCKER_PREFIX+["port", "kodoro-postgres-dev", "5432/tcp"], text=True, timeout=15).splitlines()
    if not host.startswith("unix:///") or not any(line in {"127.0.0.1:5434", "0.0.0.0:5434", "[::]:5434"} for line in ports):
        raise ValueError("La cible doit être kodoro-postgres-dev via le Docker local, sur le port 5434.")
    return DOCKER_PREFIX+["exec", "-i", "kodoro-postgres-dev"]

def sql(docker, source):
    return subprocess.check_output(docker + [
        "psql", "-X", "-qAt", "--no-password", "-v", "ON_ERROR_STOP=1", "-U", "kodoro_dev",
        "-d", "kodoro_music_dev", "-F", "|", "-c", source,
    ], text=True, timeout=45)

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def active_migrations(docker):
    identity = sql(docker, "SELECT current_database(), current_user").strip()
    if identity != "kodoro_music_dev|kodoro_dev":
        raise ValueError("Identité PostgreSQL locale inattendue.")
    failed = sql(docker, "SELECT count(*) FROM public._prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL").strip()
    if failed != "0":
        raise ValueError("L’historique contient une migration inachevée.")
    records = {}
    for line in sql(docker, "SELECT migration_name, checksum FROM public._prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL").splitlines():
        name, checksum = line.split("|")
        if name in records:
            raise ValueError("Historique de migrations ambigu.")
        records[name] = checksum.lower()
    return records

CHECKS = """
      pg_catalog.to_regclass('public.staff_local_identities') IS NOT NULL
      AND pg_catalog.to_regclass('public.staff_local_sessions') IS NOT NULL
      AND pg_catalog.to_regclass('public.artist_editorial_preparations') IS NOT NULL
      AND pg_catalog.has_function_privilege('kodoro_app','kodoro_staff.sign_in(text,text)','EXECUTE')
      AND pg_catalog.has_function_privilege('kodoro_app','kodoro_staff.dashboard(text)','EXECUTE')
      AND pg_catalog.has_function_privilege('kodoro_app','kodoro_staff.sign_out(text)','EXECUTE')
      AND NOT pg_catalog.has_function_privilege('kodoro_app','kodoro_staff.read_session(text)','EXECUTE')
      AND NOT pg_catalog.has_table_privilege('kodoro_app','public.staff_local_identities','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      AND NOT pg_catalog.has_table_privilege('kodoro_registration_owner','public.staff_local_identities','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      AND NOT pg_catalog.has_table_privilege('kodoro_app','public.staff_local_sessions','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      AND pg_catalog.to_regclass('public.staff_local_role_audit') IS NOT NULL
      AND pg_catalog.has_function_privilege('kodoro_app','kodoro_staff.manage(text,text,text,text,text)','EXECUTE')
      AND NOT pg_catalog.has_function_privilege('kodoro_registration_owner','kodoro_staff.manage(text,text,text,text,text)','EXECUTE')
      AND NOT pg_catalog.has_column_privilege('kodoro_app','public.staff_local_identities','role','UPDATE')
      AND NOT pg_catalog.has_table_privilege('kodoro_app','public.staff_local_role_audit','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      AND NOT pg_catalog.has_table_privilege('kodoro_staff_owner','public.staff_local_identities','DELETE,TRUNCATE')
      AND EXISTS(SELECT 1 FROM public.staff_local_identities WHERE label='kodoro-admin' AND role='SUPER_ADMIN' AND enabled)
      AND (SELECT state FROM kodoro_staff.manage(NULL,NULL,NULL,NULL,NULL))='UNAUTHORIZED'
      AND pg_catalog.to_regclass('public.official_catalog_tracks') IS NOT NULL
      AND pg_catalog.to_regclass('public.official_catalog_audio') IS NOT NULL
      AND pg_catalog.to_regclass('public.official_catalog_audit') IS NOT NULL
      AND pg_catalog.has_function_privilege('kodoro_app','kodoro_staff.official_catalog(text,jsonb,bytea)','EXECUTE')
      AND NOT pg_catalog.has_function_privilege('kodoro_registration_owner','kodoro_staff.official_catalog(text,jsonb,bytea)','EXECUTE')
      AND NOT pg_catalog.has_table_privilege('kodoro_app','public.official_catalog_tracks','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      AND NOT pg_catalog.has_column_privilege('kodoro_staff_owner','public.official_catalog_audio','content','SELECT')
      AND NOT pg_catalog.has_column_privilege('kodoro_app','public.official_catalog_audio','content','SELECT')
      AND (SELECT state FROM kodoro_staff.official_catalog(NULL,NULL,NULL))='UNAUTHORIZED'
      AND pg_catalog.to_regclass('public.official_audio_quality') IS NOT NULL
      AND NOT pg_catalog.has_function_privilege('kodoro_app','kodoro_staff.save_official_quality_local(uuid,uuid,text,text,jsonb)','EXECUTE')
      AND NOT pg_catalog.has_function_privilege('kodoro_staff_owner','kodoro_staff.save_official_quality_local(uuid,uuid,text,text,jsonb)','EXECUTE')
      AND NOT pg_catalog.has_table_privilege('kodoro_app','public.official_audio_quality','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      AND NOT pg_catalog.has_table_privilege('kodoro_staff_owner','public.official_audio_quality','INSERT,UPDATE,DELETE,TRUNCATE')
      AND NOT pg_catalog.has_column_privilege('kodoro_staff_owner','public.artist_draft_audio_files','content','SELECT')
      AND (SELECT state FROM kodoro_staff.dashboard(NULL))='UNAUTHORIZED'
      AND EXISTS(SELECT 1 FROM pg_catalog.pg_constraint WHERE conrelid='public.recordings'::regclass
        AND conname='recordings_publication_lock_check' AND convalidated)
"""

def verify_deployed(docker):
    if sql(docker,"SELECT ("+CHECKS+") IS TRUE").strip()!="t":
        raise ValueError("Droits privés ou verrou public non confirmés.")

def cleaned_report(raw, expected_hash, expected_size):
    if (not isinstance(raw,dict) or raw.get("sha256")!=expected_hash or raw.get("sizeBytes")!=expected_size
        or raw.get("policyVersion")!="studio-v1-draft" or raw.get("publicationAuthorized") is not False):
        raise ValueError("Rapport audio non vérifiable.")
    issues=raw.get("issues")
    if not isinstance(issues,list) or len(issues)>24:
        raise ValueError("Liste des problèmes audio invalide.")
    clean=[]
    for problem in issues:
        if not isinstance(problem,dict) or not isinstance(problem.get("code"),str) or not re.fullmatch(r"[A-Z][A-Z0-9_]{0,63}",problem["code"]):
            raise ValueError("Code audio invalide.")
        severity=problem.get("severity")
        if not isinstance(severity,str) or severity not in SEVERITIES:
            raise ValueError("Sévérité audio invalide.")
        clean.append({"code":problem["code"],"severity":severity})
    severities={p["severity"] for p in clean}
    expected=("TECHNICAL_FAILED" if "BLOCKING" in severities else
              "CORRECTION_REQUIRED" if "CORRECTION" in severities else
              "MANUAL_REVIEW" if "WARNING" in severities else "TECHNICAL_PASSED")
    if raw.get("status")!=expected:
        raise ValueError("Verdict incohérent avec les mesures audio.")

    def measurements(group,ranges):
        source=raw.get(group,{})
        if not isinstance(source,dict):
            raise ValueError("Mesures audio invalides.")
        result={}
        for key,(low,high,whole) in ranges.items():
            v=source.get(key)
            if v is None:
                result[key]=None
                continue
            if type(v) not in (int,float) or not math.isfinite(v) or not low<=v<=high or (whole and int(v)!=v):
                raise ValueError(f"Mesure audio invalide : {key}.")
            result[key]=int(v) if whole else float(v)
        return result
    tech=measurements("technical",{
        "sampleRate":(0,768000,True),"channels":(0,64,True),"bitDepth":(0,64,True),
        "bitrate":(0,1000000000,True),"durationSeconds":(0,3600,False),
    })
    acoustic=measurements("acoustic",{"integratedLufs":(-200,100,False),"truePeakDbtp":(-200,100,False),"loudnessRangeLu":(0,200,False),"longSilenceSeconds":(0,3600,False)})
    if expected=="TECHNICAL_PASSED":
        if any(tech[k] is None for k in ("durationSeconds","sampleRate","channels")) or tech["durationSeconds"]<=0 or tech["sampleRate"]<44100 or tech["channels"]!=2:
            raise ValueError("Mesures de décodage nécessaires introuvables.")
        if acoustic["integratedLufs"] is None or acoustic["truePeakDbtp"] is None or acoustic["longSilenceSeconds"]!=0 or not -24<=acoustic["integratedLufs"]<=-8 or acoustic["truePeakDbtp"]> -1:
            raise ValueError("Mesures de niveau sonore manquantes.")
    return expected,{"issues":clean,"technical":tech,"acoustic":acoustic}

def worker_image():
    image=subprocess.check_output(DOCKER_PREFIX+["image","inspect","--format","{{.Id}}","kodoro/audio-worker:dev"],text=True,stderr=subprocess.DEVNULL,timeout=15).strip()
    if not re.fullmatch(r"sha256:[0-9a-f]{64}",image):
        raise ValueError("L’image locale kodoro/audio-worker:dev n’a pas pu être vérifiée.")
    return image

def fixed_demux(command,profile):
    if command[0]=="ffprobe":
        return [*command[:-1],"-f",profile,command[-1]]
    if command[0]=="ffmpeg":
        before=command.index("-i")
        return [*command[:before],"-f",profile,*command[before:]]
    raise ValueError("Commande audio inattendue.")

def controlled_worker_run(image,profile,directory,command):
    mount=str(directory)
    if ":" in mount:
        raise ValueError("Dossier temporaire inattendu.")
    name="kodoro-p6-"+uuid.uuid4().hex
    try:
        return subprocess.run(DOCKER_PREFIX+[
            "run","--rm","--pull=never","--name",name,"--network","none","--read-only",
            "--cap-drop","ALL","--security-opt","no-new-privileges","--memory","512m",
            "--cpus","2","--pids-limit","128","--user","10001:10001",
            "-v",mount+":/work:ro",image,*fixed_demux(command,profile)
        ],text=True,stdin=subprocess.DEVNULL,capture_output=True,check=True,timeout=180)
    except subprocess.TimeoutExpired:
        subprocess.run(DOCKER_PREFIX+["rm","-f",name],stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=20,check=False)
        raise ValueError("Le moteur audio a dépassé le temps autorisé.")
    except subprocess.CalledProcessError as error:
        if error.returncode in (125,126,127):
            raise ValueError("Docker n’a pas pu lancer le moteur audio.") from None
        raise

def analyze_bytes(repo,blob,profile,worker):
    path=local_path(repo,WORKER)
    if digest(path)!=WORKER_SHA:
        raise ValueError("Le script FFmpeg existant a changé. Arrêt avant l’analyse.")
    if not 256<=len(blob)<=MAX_AUDIO or profile not in FORMATS.values():
        raise ValueError("Fichier source ou format inattendu.")
    with tempfile.TemporaryDirectory(prefix="kodoro-p6-audio-") as tmp:
        # Only the mounted leaf is readable by the container user. The outer
        # host directory remains private and the temporary copy is deleted.
        shared=Path(tmp)/"input"
        shared.mkdir(mode=0o700)
        shared.chmod(0o755)
        source=shared/("source."+profile)
        with source.open("xb") as file:
            os.fchmod(file.fileno(),0o644)
            file.write(blob)
        analyze=runpy.run_path(str(path))["analyze"]
        analyze.__globals__["run"]=worker
        report=analyze(source)
        policy=local_path(repo,Path("infrastructure/audio-worker/scripts/official_sound_policy.py"))
        if digest(policy)!=POLICY_SHA:
            raise ValueError("Politique acoustique modifiée.")
        report=runpy.run_path(str(policy))["extend"](report,source,worker)
    return cleaned_report(report,hashlib.sha256(blob).hexdigest(),len(blob))

def analyze_one(repo,docker,reference,image,stop=None):
    reference=str(uuid.UUID(reference))
    source=sql(docker,f"""SELECT pg_catalog.jsonb_build_object(
        'version',f."assetVersion",'sha256',f.sha256,'size',f."sizeBytes",'format',f.format,'bytes',pg_catalog.encode(f.content,'base64')
      ) FROM public.official_catalog_audio f JOIN public.official_catalog_tracks t ON t.id=f."trackId"
      WHERE f."trackId"='{reference}'::uuid AND t.status='DRAFT'""").strip()
    if not source:
        raise ValueError("Aucun fichier privé en brouillon pour ce titre.")
    data=json.loads(source)
    version=str(uuid.UUID(data["version"]))
    encoded=data["bytes"]
    if not isinstance(encoded,str) or len(encoded)>35_000_000:
        raise ValueError("Données audio trop grandes.")
    blob=base64.b64decode("".join(encoded.splitlines()),validate=True)
    checksum=hashlib.sha256(blob).hexdigest()
    if len(blob)!=data["size"] or checksum!=data["sha256"]:
        raise ValueError("Le fichier ne correspond pas au dépôt.")
    profile=FORMATS.get(data["format"])
    if not profile:raise ValueError("Format stocké inattendu.")
    verdict,report=analyze_bytes(repo,blob,profile,lambda directory,cmd:controlled_worker_run(image,profile,directory,cmd))
    # Shutdown may interrupt Docker decoding; never save that as an audio defect.
    if stop is not None and stop.is_set():return
    payload=base64.b64encode(json.dumps(report,separators=(",",":"),allow_nan=False).encode("utf-8")).decode("ascii")
    state=sql(docker,f"""SELECT kodoro_staff.save_official_quality_local(
        '{reference}'::uuid,'{version}'::uuid,'{checksum}','{verdict}',pg_catalog.convert_from(pg_catalog.decode('{payload}','base64'),'UTF8')::jsonb)""").strip()
    if state!="OK":
        raise ValueError("Le résultat n’a pas été enregistré : fichier modifié, titre soumis ou rapport invalide.")
    print(reference+" : "+verdict,flush=True)
    for issue in report["issues"]:print(issue["severity"]+" : "+issue["code"],flush=True)

def pending_ids(docker):
    # UUIDs only: no user-controlled title or file path enters the command line.
    raw=sql(docker, """SELECT f."trackId" FROM public.official_catalog_audio f
      JOIN public.official_catalog_tracks t ON t.id=f."trackId"
      LEFT JOIN public.official_audio_quality q ON q."trackId"=f."trackId" AND q."assetVersion"=f."assetVersion"
      WHERE t.status='DRAFT' AND q."trackId" IS NULL
      ORDER BY f."uploadedAt",f."trackId" LIMIT 20""")
    return [str(uuid.UUID(line)) for line in raw.splitlines()]

def check_target(repo):
    if os.environ.get("NODE_ENV")=="production":
        raise ValueError("Moteur local interdit en production.")
    docker=docker_argv()
    if digest(local_path(repo,Path(MIGRATION)))!=MIGRATION_SHA or active_migrations(docker).get(Path(MIGRATION).parent.name)!=MIGRATION_SHA:
        raise ValueError("Migration P6 locale non vérifiée.")
    verify_deployed(docker)
    return docker,worker_image()

def run_cycle(repo,docker,image,stop):
    for reference in pending_ids(docker):
        if stop.is_set():break
        try:analyze_one(repo,docker,reference,image,stop)
        except (ValueError,OSError,subprocess.SubprocessError):
            # A removed/replaced asset, failed decoder or transient DB error
            # must never be reported as a successful check.
            print("Analyse non enregistrée : "+reference+" ; nouvel essai si encore en attente.",file=sys.stderr,flush=True)

def run_watch(repo,stop):
    # One daemon per OS user. Kernel releases the lock on exit, even after a crash.
    lock=Path(tempfile.gettempdir())/("kodoro-official-quality-"+str(os.getuid())+".lock")
    fd=os.open(lock,os.O_CREAT|os.O_RDWR|os.O_NOFOLLOW,0o600)
    try:
        meta=os.fstat(fd)
        if not stat.S_ISREG(meta.st_mode) or meta.st_uid!=os.getuid() or meta.st_mode&0o077:
            raise ValueError("Verrou local inattendu.")
        try:fcntl.flock(fd,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError:
            print("Moteur audio déjà actif.",flush=True);return
        while not stop.is_set():
            try:
                docker,image=check_target(repo)
                print("Moteur sonore local actif : analyse automatique des dépôts.",flush=True)
                break
            except (ValueError,OSError,subprocess.SubprocessError):
                print("Moteur sonore indisponible : vérifier Docker local et l’image kodoro/audio-worker:dev.",file=sys.stderr,flush=True)
                if stop.wait(30):return
        while not stop.is_set():
            try:
                # Re-confirm local identity and current image before each batch.
                docker,image=check_target(repo)
                run_cycle(repo,docker,image,stop)
            except (ValueError,OSError,subprocess.SubprocessError):
                print("File audio temporairement indisponible.",file=sys.stderr,flush=True)
            stop.wait(10)
    finally:
        os.close(fd)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--watch-local",action="store_true",required=True)
    parser.parse_args()
    if os.environ.get("NODE_ENV")=="production":raise ValueError("Moteur local interdit en production.")
    stop=threading.Event()
    signal.signal(signal.SIGTERM,lambda *_:stop.set())
    signal.signal(signal.SIGINT,lambda *_:stop.set())
    run_watch(REPO,stop)

if __name__=="__main__":
    try:main()
    except (ValueError,OSError,subprocess.SubprocessError):
        print("Arrêt du moteur audio local : précontrôle échoué.",file=sys.stderr)
        sys.exit(1)

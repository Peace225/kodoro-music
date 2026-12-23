import base64
import hashlib
import json
import threading
import unittest
from unittest.mock import patch
from pathlib import Path
import local_official_quality as w
A="00000000-0000-4000-8000-000000000001"
B="00000000-0000-4000-8000-000000000002"

class LocalWorkerTests(unittest.TestCase):
    def test_queue_reads_only_pending_draft_uuid(self):
        with patch.object(w,"sql",return_value=A+"\n"+B+"\n") as sql:
            self.assertEqual(w.pending_ids(["docker"]),[A,B])
            self.assertIn("q.\"trackId\" IS NULL",sql.call_args.args[1])
            self.assertIn("t.status='DRAFT'",sql.call_args.args[1])
            self.assertNotIn("t.title",sql.call_args.args[1])
        with patch.object(w,"sql",return_value=A+"|invalid title\n"):
            with self.assertRaises(ValueError):w.pending_ids(["docker"])
    def test_batch_continues_after_stale_asset(self):
        with patch.object(w,"pending_ids",return_value=[A,B]),patch.object(w,"analyze_one",side_effect=[ValueError("stale"),None]) as analyze:
            w.run_cycle(Path("/repo"),["docker"],"sha",threading.Event())
            self.assertEqual([c.args[2] for c in analyze.call_args_list],[A,B])
    def test_shutdown_stops_processing(self):
        stop=threading.Event()
        def first(*_):stop.set()
        with patch.object(w,"pending_ids",return_value=[A,B]),patch.object(w,"analyze_one",side_effect=first) as analyze:
            w.run_cycle(Path("/repo"),["docker"],"sha",stop)
            self.assertEqual(analyze.call_count,1)
    def test_cancelled_decode_does_not_save_failed_report(self):
        blob=b"x"*256
        raw=json.dumps({"version":B,"sha256":hashlib.sha256(blob).hexdigest(),"size":256,"format":"WAV","bytes":base64.b64encode(blob).decode()})
        stop=threading.Event()
        def interrupted(*_):
            stop.set()
            return "TECHNICAL_FAILED",{}
        with patch.object(w,"sql",return_value=raw) as sql,patch.object(w,"analyze_bytes",side_effect=interrupted):
            w.analyze_one(Path("/repo"),["docker"],A,"sha",stop)
            self.assertEqual(sql.call_count,1)
    def test_remote_target_fails_before_postgres(self):
        with patch.dict(w.os.environ,{"DOCKER_HOST":"tcp://remote:2375"},clear=True),patch.object(w.subprocess,"check_output") as call:
            with self.assertRaises(ValueError):w.docker_argv()
            call.assert_not_called()
    def test_production_ineligible(self):
        with patch.dict(w.os.environ,{"NODE_ENV":"production"},clear=True),patch.object(w,"docker_argv") as docker:
            with self.assertRaises(ValueError):w.check_target(Path("/repo"))
            docker.assert_not_called()

if __name__=="__main__":unittest.main()

import subprocess
import unittest
from pathlib import Path
from types import SimpleNamespace
from official_sound_policy import extend

class Tests(unittest.TestCase):
    def check(self,loudness,peak,log="",issues=None):
        raw={"issues":list(issues or []),"acoustic":{"integratedLufs":loudness,"truePeakDbtp":peak}}
        return extend(raw,Path("source.wav"),lambda *args:SimpleNamespace(stderr=log))
    def test_normal(self):
        r=self.check(-14,-2)
        self.assertEqual(r["status"],"TECHNICAL_PASSED")
        self.assertEqual(r["acoustic"]["longSilenceSeconds"],0)
    def test_loudness_and_peak(self):
        r=self.check(-5,0.1)
        self.assertEqual(r["status"],"CORRECTION_REQUIRED")
        self.assertEqual({i["code"] for i in r["issues"]},{"LOUDNESS_HIGH","CLIPPING_RISK"})
        self.assertEqual(self.check(-27,-9)["status"],"CORRECTION_REQUIRED")
    def test_silence(self):
        r=self.check(-17,-3,"silence_start: 1\nsilence_end: 5 | silence_duration: 4")
        self.assertEqual(r["status"],"MANUAL_REVIEW")
        self.assertEqual(r["acoustic"]["longSilenceSeconds"],4)
        self.assertEqual(self.check(-16,-2,"silence_start: 2")["status"],"TECHNICAL_FAILED")
    def test_bad_decode(self):
        r=self.check(None,None,issues=[{"code":"DECODE_FAILED","severity":"BLOCKING"}])
        self.assertEqual(r["status"],"TECHNICAL_FAILED")
        self.assertIsNone(r["acoustic"]["longSilenceSeconds"])
if __name__=="__main__":unittest.main()

#!/usr/bin/env python3
"""Synthetic known-answer tests. No ancient witness or scholarly grade asserted."""
import hashlib, json, pathlib, tempfile, unittest
import worker as w

class WorkerTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        oldroot,oldq=w.ROOT,w.Q
        self.addCleanup(setattr,w,"ROOT",oldroot)
        self.addCleanup(setattr,w,"Q",oldq)
        w.ROOT=pathlib.Path(self.tmp.name)
        w.Q=w.ROOT/"queue.json"
    def item(self,name,data):
        b=data.encode("utf-8")
        (w.ROOT/name).write_bytes(b)
        return {"path":name,"sha256":hashlib.sha256(b).hexdigest()}
    def runjob(self,kind,items):
        job={"id":"fixture-"+kind,"type":kind,"items":items}
        w.Q.write_text(json.dumps(job),encoding="utf-8")
        w.main()
        return json.loads((w.ROOT/"compute/results"/(job["id"]+".json")).read_text())
    def test_collation(self):
        a=self.item("a.txt","alpha beta gamma")
        b=self.item("b.txt","alpha delta gamma")
        self.assertEqual(self.runjob("collation",[a,b])["variants"],
            [{"operation":"replace","a_start":1,"a_end":2,"b_start":1,"b_end":2,"a":["beta"],"b":["delta"]}])
    def test_nfc_and_punctuation(self):
        a=self.item("a.txt","e\u0301 [abc] word,")
        b=self.item("b.txt","é abc word")
        v=self.runjob("collation",[a,b])["variants"]
        self.assertEqual(v,[{"operation":"replace","a_start":1,"a_end":3,"b_start":1,"b_end":3,"a":["[abc]","word,"],"b":["abc","word"]}])
    def test_reordering_and_spelling(self):
        a=self.item("a.txt","alpha beta color")
        b=self.item("b.txt","beta alpha colour")
        v=self.runjob("collation",[a,b])["variants"]
        self.assertTrue(v)
        self.assertIn("colour",[t for row in v for t in row["b"]])
        self.assertIn("color",[t for row in v for t in row["a"]])
    def test_tally(self):
        claims=[{"id":"CG-FIXTURE-"+str(i),"verdict":v} for i,v in enumerate(["holds up","partly holds","doesn't hold","doesn't hold","can't verify"])]
        a=self.item("claims.json",json.dumps(claims))
        self.assertEqual(self.runjob("tally",[a])["counts"],{"holds up":1,"partly holds":1,"doesn't hold":2,"can't verify":1})
    def test_duplicate_id(self):
        a=self.item("claims.json",json.dumps([{"id":"CG-FIXTURE-1","verdict":"holds up"}]*2))
        with self.assertRaises(ValueError): self.runjob("tally",[a])
    def test_statistics(self):
        a=self.item("tokens.txt","é e\u0301 word word, [x]")
        self.assertEqual(self.runjob("statistics",[a])["statistics"],[{"path":"tokens.txt","tokens":5,"distinct":4,"top":[["é",2],["word",1],["word,",1],["[x]",1]]}])
    def test_hash_mismatch(self):
        a=self.item("a.txt","alpha")
        a["sha256"]="0"*64
        with self.assertRaises(ValueError): self.runjob("statistics",[a])
    def test_immutable_id(self):
        a=self.item("a.txt","alpha")
        self.runjob("statistics",[a])
        b=self.item("b.txt","beta")
        with self.assertRaises(ValueError): self.runjob("statistics",[b])
    def test_path_escape(self):
        with self.assertRaises(ValueError): w.load("../outside","0"*64)

if __name__=="__main__": unittest.main(verbosity=2)

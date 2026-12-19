#!/usr/bin/env python3
"""Deterministic candidate evidence only; no network or AI inference."""
import concurrent.futures, difflib, hashlib, json, os, pathlib, re, tempfile, collections, unicodedata
ROOT=pathlib.Path(__file__).resolve().parent.parent
Q=ROOT/'compute/queue.json'
VERDICTS=("holds up","partly holds","doesn't hold","can't verify")
def digest(b): return hashlib.sha256(b).hexdigest()
def load(path, expected):
    if not isinstance(path,str) or not re.fullmatch(r"[A-Za-z0-9_. /-]{1,240}",path): raise ValueError("Invalid path")
    if not isinstance(expected,str) or not re.fullmatch(r"[0-9a-f]{64}",expected): raise ValueError("Invalid digest")
    p=(ROOT/path).resolve()
    if not p.is_relative_to(ROOT) or not p.is_file() or p.stat().st_size>1000000: raise ValueError("Invalid local source")
    b=p.read_bytes()
    if digest(b)!=expected: raise ValueError("Source hash mismatch: "+path)
    return b
def check(item):
    if set(item)!={"path","sha256"}: raise ValueError("Invalid source descriptor")
    b=load(item["path"],item["sha256"])
    return {"path":item["path"],"sha256":digest(b),"matches":True}
def text_tokens(b):
    t=unicodedata.normalize("NFC",b.decode("utf-8"))
    tokens=t.split()
    if len(tokens)>2000: raise ValueError("Token limit")
    return tokens
def collation(items):
    if len(items)!=2: raise ValueError("Two witnesses required")
    a,b=[text_tokens(load(x["path"],x["sha256"])) for x in items]
    matcher=difflib.SequenceMatcher(None,a,b,autojunk=False)
    return [{"operation":tag,"a_start":i,"a_end":j,"b_start":k,"b_end":l,"a":a[i:j],"b":b[k:l]} for tag,i,j,k,l in matcher.get_opcodes() if tag!="equal"]
def tally(items):
    if len(items)!=1: raise ValueError("One claim JSON source required")
    claims=json.loads(load(items[0]["path"],items[0]["sha256"]))
    if not isinstance(claims,list) or not 1<=len(claims)<=500: raise ValueError("Invalid claims")
    ids=set(); counts=dict.fromkeys(VERDICTS,0)
    for c in claims:
        if set(c)!={"id","verdict"} or not re.fullmatch(r"CG-[A-Za-z0-9_-]{1,80}",c["id"]) or c["id"] in ids or c["verdict"] not in counts: raise ValueError("Invalid claim")
        ids.add(c["id"]); counts[c["verdict"]]+=1
    return counts
def stats(items):
    rows=[]
    for item in items:
        tokens=text_tokens(load(item["path"],item["sha256"]))
        rows.append({"path":item["path"],"tokens":len(tokens),"distinct":len(set(tokens)),"top":collections.Counter(tokens).most_common(20)})
    return rows
def atomic(out,result):
    out.parent.mkdir(parents=True,exist_ok=True)
    fd,tmp=tempfile.mkstemp(dir=out.parent)
    with os.fdopen(fd,"w") as f:
        json.dump(result,f,indent=2,ensure_ascii=False); f.write("\n"); f.flush(); os.fsync(f.fileno())
    os.replace(tmp,out)
    if json.loads(out.read_text())!=result: raise RuntimeError("Readback failed")
def main():
    raw=Q.read_bytes()
    if len(raw)>100000: raise ValueError("Queue too large")
    job=json.loads(raw)
    if set(job)!={"id","type","items"} or job["type"] not in ("integrity","collation","tally","statistics") or not re.fullmatch(r"[A-Za-z0-9_-]{1,80}",job["id"]) or not 1<=len(job["items"])<=50: raise ValueError("Unsupported job")
    out=ROOT/"compute/results"/(job["id"]+".json")
    if out.exists():
        old=json.loads(out.read_text())
        if old["input_sha256"]!=digest(raw): raise ValueError("Job ID reused")
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool: sources=list(pool.map(check,job["items"]))
    kind=job["type"]
    result={"input_sha256":digest(raw),"job":job,"sources":sources,"complete":True,"scope":"Deterministic candidate evidence only; no historical or theological verdict verified."}
    if kind=="collation": result["variants"]=collation(job["items"])
    if kind=="tally": result["counts"]=tally(job["items"])
    if kind=="statistics": result["statistics"]=stats(job["items"])
    # Normalize tuples to JSON arrays for exact readback.
    result=json.loads(json.dumps(result,ensure_ascii=False))
    atomic(out,result)
if __name__=="__main__": main()

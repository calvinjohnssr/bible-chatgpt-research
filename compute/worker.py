#!/usr/bin/env python3
"""Bounded local integrity checks; not an AI or scholarly verdict engine."""
import concurrent.futures, hashlib, json, os, pathlib, re, tempfile
ROOT=pathlib.Path(__file__).resolve().parent.parent
Q=ROOT/'compute/queue.json'
def digest(b): return hashlib.sha256(b).hexdigest()
def check(item):
    if set(item)!={'path','sha256'}: raise ValueError('Invalid item')
    p=(ROOT/item['path']).resolve()
    if not p.is_relative_to(ROOT) or not p.is_file() or p.stat().st_size>10_000_000: raise ValueError('Invalid local source')
    actual=digest(p.read_bytes())
    return {'path':item['path'],'sha256':actual,'matches':actual==item['sha256']}
def main():
    raw=Q.read_bytes()
    if len(raw)>100000: raise ValueError('Queue too large')
    job=json.loads(raw)
    if set(job)!={'id','type','items'} or job['type']!='integrity' or not re.fullmatch(r'[A-Za-z0-9_-]{1,80}',job['id']) or not 1<=len(job['items'])<=100: raise ValueError('Unsupported job')
    out=ROOT/'compute/results'/ (job['id']+'.json')
    out.parent.mkdir(parents=True,exist_ok=True)
    if out.exists():
        old=json.loads(out.read_text())
        if old['input_sha256']!=digest(raw): raise ValueError('Job ID reused')
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool: rows=list(pool.map(check,job['items']))
    result={'input_sha256':digest(raw),'job':job,'rows':rows,'complete':True,'passed':all(r['matches'] for r in rows),'scope':'Local byte integrity only; no historical claim verified.'}
    fd,tmp=tempfile.mkstemp(dir=out.parent)
    with os.fdopen(fd,'w') as f: json.dump(result,f,indent=2); f.write('\n'); f.flush(); os.fsync(f.fileno())
    os.replace(tmp,out)
    if json.loads(out.read_text())!=result: raise RuntimeError('Readback failed')
    if not result['passed']: raise SystemExit(1)
if __name__=='__main__': main()

#!/usr/bin/env bash
set -euo pipefail
out="$BIBLE_EVIDENCE_DIR"
tmp=$(mktemp -d)
cp ../round6-runner/package.json "$tmp/"
cd "$tmp"
node --version > "$out/node-version.txt"
npm --version > "$out/npm-version.txt"
npm install --package-lock-only --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org
cp package-lock.json "$out/package-lock.json"
npm ci --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org
node -e 'for(const [p,v] of [["playwright","1.57.0"],["playwright-core","1.57.0"],["axe-core","4.10.3"]]){const x=require(p+"/package.json").version;if(x!==v)throw Error(p+" "+x);console.log(p,x)}' > "$out/dependency-versions.txt"
python3 - "$out" <<'PY'
import pathlib,sys,json,hashlib,http.client,ssl,datetime,re,concurrent.futures
out=pathlib.Path(sys.argv[1]);d=out/'source-audit';d.mkdir()
H=lambda b:hashlib.sha256(b).hexdigest()
old='f01646f868afc1994fb27a3ae174b88f7afe942d';new='d12ed86c031adea55982bc571025cf0223224df3'
pages=json.loads(pathlib.Path(os.environ['GITHUB_WORKSPACE']+'/round6-pack/test-register.json').read_text())['page_inventory']['study_articles'] if False else json.loads((pathlib.Path(__import__('os').environ['GITHUB_WORKSPACE'])/'round6-pack/test-register.json').read_text())['page_inventory']['study_articles']
def get(host,path,save):
 c=http.client.HTTPSConnection(host,timeout=25,context=ssl.create_default_context())
 try:
  c.request('GET',path,headers={'Accept-Encoding':'identity','User-Agent':'Bible-independent-source-check/1'})
  r=c.getresponse();b=r.read(5000001);assert len(b)<=5000000
  receipt={'host':host,'path':path,'status':r.status,'headers':r.getheaders(),'utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sha256':H(b),'bytes':len(b)}
 finally:c.close()
 save.parent.mkdir(parents=True,exist_ok=True);save.write_bytes(b);save.with_suffix(save.suffix+'.json').write_text(json.dumps(receipt,indent=2)+'\n');return b,receipt
def inspect(page):
 name=page.split('/')[-1];a,ar=get('raw.githubusercontent.com','/calvinjohnssr/bible/'+old+'/'+page,d/'before'/name);b,br=get('raw.githubusercontent.com','/calvinjohnssr/bible/'+new+'/'+page,d/'after'/name)
 assert ar['status']==br['status']==200
 pat=rb'(<span class="chip [^"]+"><strong>[^<>]+)</span></strong>'
 fixed,n=re.subn(pat,rb'\1</strong></span>',a)
 claims=lambda x:re.findall(rb'data-claim="([^"]+)" data-verdict="([^"]+)"',x)
 return {'page':page,'before_misnested':n,'after_misnested':len(re.findall(pat,b)),'targeted_byte_equal':fixed==b,'claim_attributes_equal':claims(a)==claims(b),'before_sha256':H(a),'after_sha256':H(b)}
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:rows=list(ex.map(inspect,pages))
reg='ai/reference/lane-proof-object-register.md'
live=[]
for host,path,label in [('bible-project-ahh.pages.dev','/'+reg,'cf'),('calvinjohnssr.github.io','/bible/'+reg,'gh')]:
 try:
  b,m=get(host,path,d/(label+'-register.bin'));live.append({'label':label,**m,'match':m['status']==200 and H(b)=='b23a060cf16bd16f085b63354711ce6e6760d536e95fa70e224624b652edbca2'})
 except Exception as e:live.append({'label':label,'error':str(e)})
(d/'summary.json').write_text(json.dumps({'before':old,'after':new,'rows':rows,'live':live},indent=2)+'\n')
print('source audit: '+str(sum(x['before_misnested'] for x in rows))+' before, '+str(sum(x['after_misnested'] for x in rows))+' after; exact targeted substitution '+str(sum(x['targeted_byte_equal'] for x in rows))+'/14')
PY

import {files,atomic,packIdentity,packHashes} from './common.mjs';import path from 'node:path';import fs from 'node:fs';
const out=process.argv[2];fs.mkdirSync(out,{recursive:true});const manifest=path.join(out,'evidence-manifest.json');
if(fs.existsSync(manifest))fs.unlinkSync(manifest);
atomic(manifest,{pack:{...packIdentity,file_hashes:packHashes},files:files(out)});

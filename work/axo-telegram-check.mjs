import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createTelegramReporter} from './axo-telegram.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
try{process.loadEnvFile(path.join(root,'.env'));}catch(e){if(e.code!=='ENOENT')throw Error('Could not load the server environment.');}
const file=path.resolve(process.env.AXO_RUNTIME_DIR||path.join(root,'work'),'private','telegram-reports.json');
const result=await createTelegramReporter({file}).check();
console.log(JSON.stringify({...result,posted:false}));
if(!result.ok)process.exitCode=1;

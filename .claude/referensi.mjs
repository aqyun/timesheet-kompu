// Menjalankan salinan versi GitHub di port 3001, tanpa muat ulang otomatis.
import {spawn} from 'node:child_process';
const dir='C:/USER DATA/Documents/Timesheet Kantor Referensi';
const env={...process.env, PORT:'3001', DISABLE_HMR:'true'};
const anak=spawn(process.execPath,[dir+'/node_modules/tsx/dist/cli.mjs','--env-file=C:/USER DATA/Documents/Timesheet Kantor/.env','server.ts'],{cwd:dir,env,stdio:'inherit'});
anak.on('exit',k=>process.exit(k??1));
process.on('SIGTERM',()=>anak.kill());

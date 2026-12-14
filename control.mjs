import {existsSync,writeFileSync,rmSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export const labels=new WeakMap();
const flag=new URL('./.paused',import.meta.url);
export function check(){
  if(existsSync(flag))throw Error('Browser tools paused by user. Stop and wait for manual resume.');
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  switch(process.argv[2]){
    case 'pause': writeFileSync(flag,'paused');break;
    case 'resume': rmSync(flag,{force:true});break;
    case 'status':break;
    default:throw Error('Use pause, resume or status');
  }
  console.log(existsSync(flag)?'Paused':'Ready');
}

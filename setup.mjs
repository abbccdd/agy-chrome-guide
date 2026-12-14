import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {isAbsolute,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const [chrome,root,main,secondary]=process.argv.slice(2);
if(!chrome||!root||!main||!isAbsolute(chrome)||!isAbsolute(root)||!existsSync(chrome))
  throw Error('node setup.mjs "absolute Chrome executable" "absolute user data dir" "main directory" ["secondary directory"]');
const cache=JSON.parse(readFileSync(join(root,'Local State'),'utf8')).profile.info_cache;
const profiles={};
for(const [key,dir] of Object.entries({main,secondary})){
  if(!dir)continue;
  if(!/^(Default|Profile [0-9]+)$/.test(dir)||!cache[dir]?.user_name)throw Error('Expected a signed-in Chrome profile directory: '+dir);
  const hash=createHash('sha256').update(cache[dir].user_name.toLowerCase()).digest('hex');
  if(profiles.main?.hash===hash)throw Error('Choose distinct Chrome accounts');
  profiles[key]={dir,hash};
}
const here=name=>new URL(name,import.meta.url);
writeFileSync(here('guide.local.json'),JSON.stringify({chrome,root,profiles},null,2));
const args=['--import',here('pointer.mjs').href,'--import',here('profiles.mjs').href,
 fileURLToPath(here('node_modules/chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js')),
 '--browserUrl=http://127.0.0.1:9222','--no-usage-statistics','--no-performance-crux'];
console.log(JSON.stringify({mcpServers:{'chrome-shared':{command:process.execPath,args}}},null,2));

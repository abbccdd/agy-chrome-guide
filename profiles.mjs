import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {registerHooks} from 'node:module';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {labels,check} from './control.mjs';
const {chrome,root,profiles}=JSON.parse(readFileSync(new URL('./guide.local.json',import.meta.url),'utf8'));
const base='http://127.0.0.1:9222';
function directory(account='main'){
  check();
  if(!Object.hasOwn(profiles,account))throw Error('Profile is not configured: '+account);
  const {dir,hash}=profiles[account];
  const cache=JSON.parse(readFileSync(join(root,'Local State'),'utf8')).profile.info_cache;
  const user=cache[dir]?.user_name;
  if(!user||createHash('sha256').update(user.toLowerCase()).digest('hex')!==hash)
    throw Error('Chrome account changed. Verify and re-run setup.');
  return dir;
}
function launch(account,url){
  const child=spawn(chrome,['--user-data-dir='+root,'--remote-debugging-port=9222','--profile-directory='+directory(account),url],{stdio:'ignore',detached:true});
  child.unref();
  return new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject)});
}
async function ready(){
  try{const r=await fetch(base+'/json/version',{signal:AbortSignal.timeout(1200)});if(!r.ok||!(await r.json()).Browser?.startsWith('Chrome/'))throw Error('Unexpected service on 9222');return true}
  catch(e){if(e.cause?.code==='ECONNREFUSED')return false;throw e}
}
export async function start(account){
  if(await ready())return;
  await launch(account,'chrome://newtab/');
  for(let i=0;i<50;i++){await sleep(200);if(await ready())return}
  throw Error('Chrome profile opened without port 9222');
}
async function marker(account){
  const url=new URL('./opening.html?tab='+crypto.randomUUID(),import.meta.url).href;
  await launch(account,url);
  return url;
}
export async function profilePage(browser,account,background){

  const url=await marker(account);
  const target=await browser.waitForTarget(t=>t.type()==='page'&&t.url()===url,{timeout:12000});
  const page=await target.page();
  if(!page)throw Error('Chrome did not attach the requested profile');
  labels.set(page,account==='secondary'?'小号':'大号');
  return page;
}
async function open(account,url){
  if(!['http:','https:','chrome:'].includes(new URL(url).protocol))throw Error('Expected a web URL');
  if(await ready())check();
  const mark=await marker(account);
  for(let i=0;i<60;i++){
    await sleep(200);
    if(!await ready())continue;
    const tabs=await (await fetch(base+'/json/list')).json();
    const tab=tabs.find(t=>t.type==='page'&&t.url===mark);
    if(!tab)continue;
    check();
    if(new URL(tab.webSocketDebuggerUrl).origin!=='ws://127.0.0.1:9222')throw Error('Unexpected debugger address');
    const ws=new WebSocket(tab.webSocketDebuggerUrl);
    try{
      await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});
      const result=await new Promise((ok,fail)=>{
        ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id===1)m.error?fail(Error(m.error.message)):ok(m.result)};
        ws.onclose=()=>fail(Error('Chrome closed the test tab'));
        ws.send(JSON.stringify({id:1,method:'Page.navigate',params:{url}}))
      });
      if(result.errorText)throw Error(result.errorText);
      console.log(JSON.stringify({account,profile:directory(account),targetId:tab.id}));
      return;
    }finally{ws.close()}
  }
  throw Error('Requested profile tab not found on 9222');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [url,account='main']=process.argv.slice(2);
  await open(account,url);
}else registerHooks({load(url,ctx,next){
  const out=next(url,ctx);
  const prefix='/chrome-devtools-mcp/out/Default/gen/src/';
  if(!url.includes(prefix))return out;
  const file=url.split(prefix)[1];
  if(!['tools/pages.js','McpContext.js','ToolHandler.js'].includes(file))return out;
  let src=String(out.source);
  function edit(a,b){if(src.split(a).length!==2)throw Error('Chrome profile integration needs update: '+a);src=src.replace(a,b)}
  if(file==='tools/pages.js'){
    edit("url: zod.string().describe('URL to load in a new page.'),","profile: zod.enum(['main','secondary']).optional().describe('Chrome account. Default main / 大号. secondary = 小号. Do not combine with isolatedContext.'), url: zod.string().describe('URL to load in a new page.'),");
    edit('request.params.background, request.params.isolatedContext);','request.params.background, request.params.isolatedContext, request.params.profile);');
  }else if(file==='McpContext.js'){
    edit('async newPage(background, isolatedContextName) {',"async newPage(background, isolatedContextName, account) { if(account && isolatedContextName!==undefined) throw Error('Choose a profile or isolatedContext');");
    edit('page = await this.browser.newPage({ background });','page = await profilePage(this.browser,account,background);');
  }else{
    edit('const browser = await raceWithTimeout(context.ensureBrowser(), {',"if(tool.name==='new_page')await start(params.profile); const browser = await raceWithTimeout(context.ensureBrowser(), {");
  }
  return {...out,source:"import {profilePage,start} from '"+import.meta.url+"';\n"+src}
}});

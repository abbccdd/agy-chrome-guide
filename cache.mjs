// Optional CLI cache maintenance. Only walk known transcript and media filenames.
import {existsSync,readFileSync,readdirSync,statSync,realpathSync,unlinkSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export function prune(base,cutoff,apply=false){
  let count=0,bytes=0;
  const brain=join(base,'brain');
  if(!existsSync(brain))return {count,bytes};
  for(const dir of readdirSync(brain,{withFileTypes:true})){
    if(!dir.isDirectory()||!/^[0-9a-f-]{36}$/.test(dir.name))continue;
    const root=join(brain,dir.name,'.system_generated');
    const log=join(root,'logs','transcript_full.jsonl');
    const db=join(base,'conversations',dir.name+'.db');
    if(!existsSync(log)||!existsSync(db)||[log,db,db+'-wal'].some(f=>existsSync(f)&&statSync(f).mtimeMs>=cutoff))continue;
    if(realpathSync(log)!==resolve(log))continue;
    const shots=new Set(),copies=new Set();
    let last;
    for(const line of readFileSync(log,'utf8').split(/\r?\n/)){
      if(!line)continue;
      const row=JSON.parse(line);
      const i=row.step_index;
      if(!Number.isSafeInteger(i)||i<0)continue;
      const call=last?.step_index===i-1&&last.tool_calls?.length===1?last.tool_calls[0]:null;
      last=row;
      if(row.type!=='GENERIC'||row.source!=='MODEL'||row.status!=='DONE')continue;
      if(call?.name==='call_mcp_tool'&&['chrome-shared','chrome-devtools'].includes(call.args.ServerName)&&
         call.args.ToolName==='take_screenshot'&&!call.args.Arguments?.filePath&&row.content?.includes('\nTook a screenshot of ')){
        for(const ext of ['png','jpeg','jpg','webp']){
          const file=join(root,'steps',String(i),'media_0.'+ext);
          if(row.content.endsWith('[Resource offloaded to '+pathToFileURL(file).href+']'))shots.add(file);
        }
      }
      if(call?.name==='read_file'&&shots.has(call.args.Path)&&row.content?.includes('Showing binary file of type image/')){
        const file=join(root,'logs','media','step_'+i+'_media_0.jpg');
        if(row.media?.[0]?.uri===pathToFileURL(file).href)copies.add(file);
      }
    }
    for(const file of [...copies,...shots]){
      if(!existsSync(file)||realpathSync(file)!==resolve(file))continue;
      const st=statSync(file);
      if(!st.isFile()||st.mtimeMs>=cutoff)continue;
      if(apply)unlinkSync(file);
      count++;bytes+=st.size;
    }
  }
  return {count,bytes};
}
export function maintain(){
  const config=new URL('./cache.local.json',import.meta.url);
  if(!existsSync(config))return;
  const {roots,days}=JSON.parse(readFileSync(config,'utf8'));
  if(!Number.isInteger(days)||days<1)throw Error('Invalid retention');
  for(const root of roots){
    try{prune(root,Date.now()-days*86400000,true)}
    catch(error){console.error('[CLI screenshot cache]',error.message)}
  }
}

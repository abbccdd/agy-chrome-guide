import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,mkdirSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {prune} from './cache.mjs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

test('paired screenshot and preview expire together, uploads survive',t=>{
  const base=mkdtempSync(join(tmpdir(),'guide-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const id='c0a80101-3456-4abc-abcd-010203040506';
  const root=join(base,'brain',id,'.system_generated');
  for(const dir of [join(base,'conversations'),join(root,'steps','2'),join(root,'logs','media')])mkdirSync(dir,{recursive:true});
  const file=join(root,'steps','2','media_0.png'), copy=join(root,'logs','media','step_4_media_0.jpg');
  const other=join(root,'logs','media','step_5_media_0.jpg');
  for(const path of [file,copy,other,join(base,'conversations',id+'.db')])writeFileSync(path,'test');
  const meta={source:'MODEL',type:'GENERIC',status:'DONE'};
  const log=[
    {step_index:1,tool_calls:[{name:'call_mcp_tool',args:{ServerName:'chrome-shared',ToolName:'take_screenshot',Arguments:{}}}]},
    {...meta,step_index:2,content:'done\nTook a screenshot of test.\n[Resource offloaded to '+pathToFileURL(file).href+']'},
    {step_index:3,tool_calls:[{name:'read_file',args:{Path:file}}]},
    {...meta,step_index:4,content:'Showing binary file of type image/png',media:[{uri:pathToFileURL(copy).href}]}
  ];
  writeFileSync(join(root,'logs','transcript_full.jsonl'),log.map(x=>JSON.stringify(x)).join('\n'));
  assert.equal(prune(base,0,true).count,0);
  assert.equal(prune(base,Infinity).count,2);
  assert.ok(existsSync(file));
  assert.equal(prune(base,Infinity,true).count,2);
  assert.ok(existsSync(other));
  assert.equal(prune(base,Infinity).count,0);
});

test('pinned MCP accepts visual hooks',()=>{
  const server=fileURLToPath(new URL('./node_modules/chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js',import.meta.url));
  const child=spawnSync(process.execPath,['--import',new URL('./pointer.mjs',import.meta.url).href,server,'--version'],{encoding:'utf8'});
  assert.equal(child.status,0,child.stderr);
  assert.match(child.stdout,/1\.16\.0/);
});

import { registerHooks } from 'node:module';
import {maintain} from './cache.mjs';
maintain();
import { setTimeout as delay } from 'node:timers/promises';

// The animation is confined to the target frame. No events are synthesized here.
import {check,labels} from './control.mjs';
const actions={click:'点击',hover:'悬停',drag:'拖动',fill:'填写',fill_form:'填写表单',upload_file:'上传文件',take_snapshot:'读取页面',navigate_page:'导航',press_key:'按键',evaluate_script:'执行脚本',type_text:'输入',select_page:'切换标签',new_page:'打开网页'};
const positions=new WeakMap();
function paint(el, kind, last) {
  if (!el.isConnected || document.hidden) return 0;
  let rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return 0;
  if (rect.bottom <= 0 || rect.top >= innerHeight || rect.right <= 0 || rect.left >= innerWidth) {
    el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    rect = el.getBoundingClientRect();
  }
  const x = (Math.max(0,rect.left)+Math.min(innerWidth,rect.right))/2;
  const y = (Math.max(0,rect.top)+Math.min(innerHeight,rect.bottom))/2;
  const old = document.querySelector('[data-agy-pointer="v1"]');
  const prev = last?.width===innerWidth && last.height===innerHeight ? last : null;
  const dx = prev ? prev.left-x : x < innerWidth/2 ? 100 : -100;
  const dy = prev ? prev.top-y : y < innerHeight/2 ? 70 : -70;
  const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.round(Math.min(620,270+Math.hypot(dx,dy)*.42));
  const host = document.createElement('div');
  host.dataset.agyPointer='v1';
  host.setAttribute('aria-hidden','true');
  host.inert=true;
  host.style.cssText='all:initial!important;position:fixed!important;pointer-events:none!important;z-index:2147483647!important;width:0!important;height:0!important;left:'+x+'px!important;top:'+y+'px!important';
  const root=host.attachShadow({mode:'closed'});
  const ring=document.createElement('div');
  ring.style.cssText='position:absolute;left:-19px;top:-19px;width:32px;height:32px;border:3px solid #357aff;border-radius:50%;background:#549aff38;box-shadow:0 0 0 2px #fff9;opacity:0;pointer-events:none';
  const arrow=document.createElement('canvas');
  arrow.width=100; arrow.height=110;
  arrow.style.cssText='position:absolute;left:-8px;top:-8px;width:50px;height:55px;pointer-events:none;filter:drop-shadow(0 2px 3px #10235077);transform-origin:8px 8px';
  const c=arrow.getContext('2d');
  c.scale(2,2);
  const g=c.createLinearGradient(8,8,29,40);
  g.addColorStop(0,'#22b6ff');g.addColorStop(1,'#5233ee');
  c.fillStyle=g;c.strokeStyle='white';c.lineWidth=2.4;c.lineJoin='round';
  const path=new Path2D('M8 8 L36 25 L24 27 L30 39 L23 42 L17 29 L10 37 Z');
  c.fill(path);c.stroke(path);
  root.append(ring,arrow);
  old?.remove();
  document.documentElement.append(host);
  host.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'translate(0,0)'}],{duration:ms,easing:'cubic-bezier(.22,.62,.29,1)'});
  if(kind!=='hover'){
    ring.animate([{opacity:1,transform:'scale(.35)'},{opacity:0,transform:'scale(1.8)'}],{duration:540,delay:ms,easing:'ease-out'});
    arrow.animate([{transform:'scale(1)'},{transform:'scale(.76)'},{transform:'scale(1)'}],{duration:240,delay:ms});
  }
  host.animate([{opacity:1},{opacity:0}],{delay:ms+1450,duration:300,fill:'forwards'});
  setTimeout(()=>host.remove(),ms+1800);
  return {ms:ms+(kind==='hover'?0:100),left:x,top:y,width:innerWidth,height:innerHeight};
}

export async function point(handle,kind){
  try {
    const frame=handle.frame;
    const spot=await handle.evaluate(paint,kind,positions.get(frame));
    if(spot){positions.set(frame,spot);await delay(spot.ms)}
  } catch(error) {
    console.error('[visual pointer]',error.message);
  }
}

registerHooks({load(url,context,next){
  const result=next(url,context);
  if(!url.endsWith('/chrome-devtools-mcp/out/Default/gen/src/tools/input.js'))return result;
  let s=String(result.source);
  for(const [anchor,target,kind] of [
    ['await handle.asLocator().click({','handle','click'],
    ['await handle.asLocator().hover({','handle','hover'],
    ['currentUid = uid;','handle','fill'],
    ['await handle.uploadFile(...filePaths);','handle','click'],
    ['await fromHandle.drag(toHandle);','fromHandle','click'],
    ['await toHandle.drop(fromHandle);','toHandle','hover']
  ]){
    if(s.split(anchor).length!==2){console.error('[visual pointer] incompatible input module');return result}
    s=s.replace(anchor,"await agyPoint("+target+",'"+kind+"'); agyCheck();\n"+anchor);
  }
  return {...result,source:"import {point as agyPoint, check as agyCheck} from '"+import.meta.url+"';\n"+s};
}});
// One active target per MCP connection. The page-side lease covers abrupt exits.
const owner=crypto.randomUUID();
export {check};
const idle=25000;
let active;
function displayBadge(id,ttl,label) {
  const key=Symbol.for('antigravity.indicator.'+id);
  if(window[key]) { window[key](ttl,label); return; }
  if(!ttl || !document.documentElement || !(document instanceof HTMLDocument))return;
  const host=document.createElement('div');
  host.dataset.agyControl='active';
  host.inert=true;
  host.setAttribute('aria-hidden','true');
  host.style.cssText='all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483646!important;box-shadow:inset 0 0 0 2px #547aff,inset 0 0 16px #6a59ff44!important';
  const shadow=host.attachShadow({mode:'closed'});
  const badge=document.createElement('div');
  badge.style.cssText='position:absolute;top:6px;left:50%;transform:translateX(-50%);display:flex;gap:8px;align-items:center;white-space:nowrap;color:white;background:linear-gradient(110deg,#1c388b,#5137bb);font:600 13px/28px system-ui,sans-serif;padding:0 14px;border-radius:18px;box-shadow:0 2px 10px #14206240;pointer-events:none';
  const dot=document.createElement('span');
  dot.style.cssText='width:7px;height:7px;border-radius:50%;background:#7dfce7;box-shadow:0 0 7px #59ffde';
  const message=document.createTextNode(label);
  badge.append(dot,message);
  shadow.append(badge);
  document.documentElement.append(host);
  const mark='🔵 Gemini · ';
  const original=document.title;
  const tagged=mark+original;
  if(!original.startsWith(mark) && original)document.title=tagged;
  let timer;
  function clear(){
    clearTimeout(timer);
    host.remove();
    if(document.title===tagged)document.title=original;
    removeEventListener('pagehide',clear);
    delete window[key];
  }
  addEventListener('pagehide',clear);
  window[key]=(time,text)=>{
    if(text)message.data=text;
    clearTimeout(timer);
    if(!time){clear();return}
    timer=setTimeout(clear,time);
  };
  window[key](ttl);
}

async function render(page,ms){
  if(page.isClosed())return;
  try{
    await Promise.race([page.evaluate(displayBadge,owner,ms,active?.label),delay(600,undefined,{ref:false})]);
  }catch(err){if(!page.isClosed())console.error('[Gemini indicator]',err.message)}
}
export async function release(){
  const state=active;
  if(!state)return;
  active=undefined;
  clearTimeout(state.timer);
  clearInterval(state.refresh);
  state.page.off('domcontentloaded',state.nav);
  await render(state.page,0);
}
export async function indicate(page,action){
  const label=['Gemini',labels.get(page),actions[action]||'正在操作'].filter(Boolean).join(' · ');
  if(active?.page!==page){
    if(active)await release();
    const state={page,nav:()=>{if(active===state)void render(page,idle)}};
    active=state;
    page.on('domcontentloaded',state.nav);
  }
  const state=active;
  state.label=label;
  clearTimeout(state.timer);
  clearInterval(state.refresh);
  state.refresh=setInterval(state.nav,10000).unref();
  await render(page,idle);
  return ()=>{
    if(active!==state)return;
    clearInterval(state.refresh);
    state.label=['Gemini',labels.get(page),'等待下一步'].filter(Boolean).join(' · ');
    void render(page,idle);
    state.timer=setTimeout(()=>{if(active===state)void release()},idle).unref();
  };
}
export async function prepare(page,tool){
  if(tool==='handle_dialog')return;
  if(tool!=='take_screenshot')return indicate(page,tool);
  await release();
  await Promise.all(page.frames().map(frame=>frame.evaluate(()=>{
    document.querySelectorAll('[data-agy-pointer="v1"]').forEach(node=>node.remove());
  }).catch(error=>{if(!frame.detached)throw error})));
  return async ()=>{if(!page.isClosed())await selected(page)};
}
export async function selected(page,action){
  const end=await indicate(page,action);
  end();
}

registerHooks({load(url,ctx,next){
  const out=next(url,ctx);
  const base='/chrome-devtools-mcp/out/Default/gen/src/';
  if(!url.includes(base))return out;
  let src=String(out.source);
  const edit=(anchor,replacement)=>{
    if(src.split(anchor).length!==2)throw Error('Unsupported Chrome MCP indicator hook: '+anchor);
    src=src.replace(anchor,replacement);
  };
  if(url.endsWith(base+'ToolHandler.js')){
    const entry='async #runBrowserTool(tool, params, response, context, signal, onTelemetryData) {';
    edit(entry,entry+' agyGuard();');
    const call='await tool.handler({\n                    params,\n                    page,\n                    signal,\n                }, response, context);';
    src=src.replaceAll('\r\n','\n');
    edit(call,"const finishBadge = await prepare(page.pptrPage,tool.name); try { agyGuard(); "+call+"} finally {await finishBadge?.();}");
  }else if(url.endsWith(base+'config/tool-options.js')){
    edit("default: 'png',","default: 'jpeg',");
  }else if(url.endsWith(base+'tools/screenshot.js')){
    src=src.replaceAll('\r\n','\n');
    edit("screenshotFormat ?? 'png'","screenshotFormat ?? 'jpeg'");
    edit('request.params.quality ?? screenshotQuality','request.params.quality ?? screenshotQuality ?? 78');
    edit('Take a screenshot of the page or element.', 'Prefer take_snapshot. Use a screenshot for visual checks only. Pass filePath only when the user requests a saved file.');
    const start=src.indexOf('const { filepath } = await context.saveTemporaryFile(screenshot');
    const end=src.indexOf('\n                }',start);
    if(start<0||end<0)throw Error('Unsupported screenshot fallback');
    src=src.slice(0,start)+"throw Error('Image exceeds inline size limit. Capture an element or lower JPEG quality. No file saved.');"+src.slice(end);
  }else if(url.endsWith(base+'tools/pages.js')){
    edit('context.selectPage(page);','context.selectPage(page); await selected(page.pptrPage,\'select_page\');');
    edit('response.includeConsoleErrorsFrom(page);','response.includeConsoleErrorsFrom(page); await selected(page.pptrPage,\'new_page\');');
  }else if(url.endsWith(base+'bin/chrome-devtools-mcp-main.js')){
    edit('await server.close();','await release(); await server.close();');
  }else return out;
  return {...out,source:"import {prepare,selected,release,check as agyGuard} from '"+import.meta.url+"';\n"+src};
}});

(function(){
'use strict';
var M=window.CompactModel, base='http://localhost:'+window.COMPACT_INPUTS_PORT, stage=document.getElementById('stage'), dock=document.getElementById('dock'), tiles=document.getElementById('tiles'), pages=document.getElementById('pages'), status=document.getElementById('status');
var cfg=M.settings(), items=[], tileNodes=[], g=M.geometry(cfg,0), focus=0, action='', busy=false, generation=0, idle=null, startupTimer=null, closed=false, ready=false, viewReady=false, writable=false, requests=[], snapshot=null, pending=null, interacted=false;
function launch(){var p={};try{var sys=window.PalmSystem||window.webOSSystem;p=JSON.parse(sys&&sys.launchParams||'{}')||{};}catch(e){}return p.action||'';}
function msg(text,error){status.textContent=text||'';status.className=error?'error':'';}
function req(method,path,body,cb,timeout){
 var x=new XMLHttpRequest(),done=false;requests.push(x);
 function finish(err,data){if(done)return;done=true;var idx=requests.indexOf(x);if(idx!==-1)requests.splice(idx,1);cb(err,data);}
 try{x.open(method,base+path,true);x.timeout=timeout||4500;if(body)x.setRequestHeader('Content-Type','application/json');
 x.onload=function(){var r;try{r=JSON.parse(x.responseText);}catch(e){return finish('Invalid response');}if(x.status<200||x.status>=300||!r||r.ok===false||r.returnValue===false)return finish(r&&(r.error||r.errorText)||'HTTP '+x.status,r);finish(null,r);};
 x.onerror=x.ontimeout=function(){finish('Glasshouse is not responding');};x.onabort=function(){finish('Cancelled');};x.send(body?JSON.stringify(body):null);}catch(e){finish('Connection unavailable');}
}
function cancelRequests(){var old=requests.slice();requests=[];old.forEach(function(x){try{x.abort();}catch(e){}});}
function resetIdle(){clearTimeout(idle);if(cfg.autoClose&&!busy&&!pending&&!closed&&viewReady&&!document.hidden){var seconds=items[focus]&&items[focus].active?cfg.activeClose:cfg.autoClose;idle=setTimeout(close,seconds*1000);}}
function close(){if(closed)return;closed=true;generation++;clearTimeout(idle);clearTimeout(startupTimer);cancelRequests();stage.style.display='none';window.close();}
function el(tag,cl,text){var n=document.createElement(tag);if(cl)n.className=cl;if(text)n.textContent=text;return n;}
function setFocus(n,dom){
 if(!items.length)return;
 var previous=focus,oldPage=Math.floor(previous/g.capacity);
 focus=Math.max(0,Math.min(items.length-1,n));
 if(oldPage!==Math.floor(focus/g.capacity)){render();return;}
 var before=tileNodes[previous],after=tileNodes[focus];
 if(before&&before!==after){before.className='tile';before.tabIndex=-1;}
 if(after){after.className='tile focus';after.tabIndex=0;if(dom)after.focus();}
 resetIdle();
}
function render(){
 stage.className=cfg.position==='center'?'center':cfg.position==='top'?'top':'';
 stage.style.paddingBottom=cfg.position==='bottom'?cfg.offset+'vh':'0';stage.style.paddingTop=cfg.position==='top'?cfg.offset+'vh':'0';
 dock.className='dock'+(cfg.theme==='smoke'?' smoke':'')+(cfg.outline?'':' no-outline');
 g=M.geometry(cfg,items.length,action);tiles.textContent='';tileNodes=[];var page=Math.floor(focus/g.capacity),start=page*g.capacity,end=Math.min(items.length,start+g.capacity);
 var row;
 for(var i=start;i<end;i++){if((i-start)%g.cols===0){if(row)tiles.appendChild(row);row=el('div','row');}makeTile(row,i);}
 if(row)tiles.appendChild(row);
 pages.textContent=items.length>g.capacity?(page+1)+' / '+Math.ceil(items.length/g.capacity):'';
 if(items.length)setFocus(focus,true);else pages.textContent='';
}
function makeTile(row,i){
 var t=items[i],b=el('button','tile'+(i===focus?' focus':''));b.type='button';tileNodes[i]=b;b.setAttribute('data-index',i);b.setAttribute('aria-label',t.name+(t.port?', HDMI '+t.port:'')+(t.active?', current input':''));if(t.active)b.setAttribute('aria-current','true');
 b.style.width=g.width+'vw';b.style.height=g.height+'vw';b.style.fontSize=(cfg.size==='small'?1.05:cfg.size==='normal'?1.23:1.35)+'vw';b.tabIndex=i===focus?0:-1;
 var art=el('span','art'),fallback=el('span','fallback '+t.kind);art.appendChild(fallback);
 var name=t.name.toLowerCase().replace(/^\s+|\s+$/g,''),local=(window.COMPACT_INPUTS_LOGOS||{})[name];
 if(typeof local==='string'&&/^logos\/[a-z0-9-]+\.png$/.test(local)){fallback.style.backgroundImage='url('+local+')';fallback.style.backgroundSize='contain';}
 if(t.icon){var img=el('img');img.alt='';img.style.visibility='hidden';img.onload=function(){fallback.style.display='none';img.style.visibility='visible';};img.onerror=function(){if(img.parentNode)img.parentNode.removeChild(img);};img.decoding='async';img.src=base+t.icon;art.appendChild(img);}
 b.appendChild(art);b.appendChild(el('span','label',t.name));if(cfg.portLabels&&t.port&&!/^HDMI\s*\d$/i.test(t.name))b.appendChild(el('span','port','HDMI '+t.port));if(t.active&&cfg.activeDot)b.appendChild(el('span','dot'));
 b.addEventListener('mouseenter',function(){if(!busy){interacted=true;pending=null;setFocus(i,false);}});b.addEventListener('click',function(){select(i);});row.appendChild(b);
}
// Persist only presentation data. Never execute a cached selection before fresh validation.
var CACHE='compact-inputs-view-v1';
function safeItems(raw){
 if(!Array.isArray(raw))return [];
 var out=[],seen=Object.create(null);
 for(var i=0;i<raw.length&&out.length<40;i++){
  var t=raw[i],id=t&&t.value;
  if(!t||typeof id!=='string'||typeof t.name!=='string'||t.name.length>150)continue;
  var input=t.action==='input'&&/^(hdmi[1-4]|livetv)$/.test(id), app=t.action==='launchApp'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,149}$/.test(id)&&id!=='com.tvweb.addon.compact-inputs';
  if(!input&&!app)continue;
  var key=input?id:'app:'+id;if(seen[key])continue;seen[key]=true;
  out.push({key:key,action:input?'input':'launchApp',value:id,name:t.name,port:input&&id!=='livetv'?Number(id.slice(4)):0,kind:app?'app':id==='livetv'?'tv':'input',icon:M.localImage(t.icon),active:false});
 }
 return out;
}
function readSnapshot(){
 if(snapshot)return snapshot;
 try{var raw=localStorage.getItem(CACHE);if(raw&&raw.length<65536){var r=JSON.parse(raw);if(r&&r.v===1&&Array.isArray(r.items)){snapshot={v:1,cfg:M.settings(r.cfg),items:safeItems(r.items),activeKey:typeof r.activeKey==='string'?r.activeKey:''};return snapshot;}}}catch(e){}
 return null;
}
function saveSnapshot(){
 var a='';for(var i=0;i<items.length;i++)if(items[i].active){a=items[i].key;break;}
 snapshot={v:1,cfg:M.settings(cfg),items:safeItems(items),activeKey:a};
 try{localStorage.setItem(CACHE,JSON.stringify(snapshot));}catch(e){}
}
function refreshActive(){
 var start=Math.floor(focus/g.capacity)*g.capacity,end=Math.min(items.length,start+g.capacity);
 for(var i=start;i<end;i++){
  var b=tileNodes[i],t=items[i];if(!b||!t)continue;
  var dots=b.querySelectorAll('.dot');
  if(t.active&&cfg.activeDot){if(!dots.length)b.appendChild(el('span','dot'));}else if(dots.length)b.removeChild(dots[0]);
  b.setAttribute('aria-current',t.active?'true':'false');
  b.setAttribute('aria-label',t.name+(t.port?', HDMI '+t.port:'')+(t.active?', current input':''));
 }
}
function indexOfKey(key){for(var i=0;i<items.length;i++)if(items[i].key===key)return i;return -1;}
function initial(preferred){var key='',n=-1;if(cfg.initialFocus==='last'){try{key=localStorage.getItem('compact-inputs-last')||'';}catch(e){}n=indexOfKey(key);}
 else if(cfg.initialFocus==='active'){for(var j=0;j<items.length;j++)if(items[j].active)return j;n=indexOfKey(preferred);}
 return n<0?0:n;}
function select(i){
 if(busy||closed||document.hidden||!viewReady||!items[i])return;
 interacted=true;setFocus(i,false);var t=items[i];
 if(!ready){pending={key:t.key,name:t.name,action:t.action,value:t.value};clearTimeout(idle);return;}
 if(!writable){msg('Enable controls in Glasshouse → Server, then reopen.',true);resetIdle();return;}
 busy=true;clearTimeout(idle);var gen=generation;req('POST','/api/control',{action:t.action,value:t.value},function(err){if(gen!==generation||closed)return;busy=false;if(err){msg('Could not open '+t.name+'. '+String(err).slice(0,140),true);resetIdle();return;}try{localStorage.setItem('compact-inputs-last',t.key);}catch(e){}close();},6000);
}
function start(){
 generation++;var gen=generation;cancelRequests();clearTimeout(idle);clearTimeout(startupTimer);closed=false;ready=false;viewReady=true;busy=false;writable=false;pending=null;interacted=false;stage.style.display='';action=launch();focus=0;msg('');
 var cached=readSnapshot();cfg=cached?M.settings(cached.cfg):M.settings();items=cached?safeItems(cached.items):M.build(cfg,null,null,null,null);focus=initial(cached&&cached.activeKey);
 // Paint synchronously, before starting any XHR. The live data refresh is quiet.
 render();resetIdle();
 startupTimer=setTimeout(function(){if(gen===generation&&!ready&&!closed)close();},8000);
 var info=null,stats=null,catalog=null,apps=null,settingsDone=false,settingsOK=false,inputDone=false,catStarted=false,catDone=false,appsStarted=false,appsDone=false,nextCfg=cfg;
 // Statistics are cosmetic. Never put them on the selection critical path.
 function applyStats(){
  if(!ready||closed||gen!==generation)return;
  var now=M.active(stats);
  for(var i=0;i<items.length;i++)items[i].active=items[i].value===now;
  refreshActive();
  if(!interacted&&!busy&&cfg.initialFocus==='active')setFocus(initial(''),true);
  if(!busy&&!pending){if(!interacted)resetIdle();if(settingsOK&&info&&(!cfg.syncCatalogue||catalog))saveSnapshot();}
 }
 function finish(){
  if(gen!==generation||closed||ready||!settingsDone||!inputDone||(nextCfg.syncCatalogue&&!catDone)||(nextCfg.shortcuts&&!appsDone))return;
  clearTimeout(startupTimer);
  if(!info||!settingsOK){
   pending=null;ready=true;writable=false;
   msg('Glasshouse unavailable. Reopen to retry.',true);resetIdle();return;
  }
  var priorKey=items[focus]&&items[focus].key,oldItems=JSON.stringify(safeItems(items)),oldCfg=JSON.stringify(cfg),oldFocus=focus;
  cfg=nextCfg;writable=info.writable===true;items=M.build(cfg,cfg.syncCatalogue?catalog:null,info,stats,apps);ready=true;
  var priorIndex=indexOfKey(priorKey);focus=(interacted||(!stats&&cfg.initialFocus==='active'))&&priorIndex>=0?priorIndex:initial('');
  // Keep the existing nodes (and decoded logos) when the visible data are unchanged.
  if(oldItems!==JSON.stringify(safeItems(items))||oldCfg!==JSON.stringify(cfg))render();
  else {var targetFocus=focus;focus=oldFocus;setFocus(targetFocus,true);refreshActive();}
  msg(!items.length?'No visible inputs. Check add-on settings.':!writable?'Controls are disabled in Glasshouse.':'',!writable||!items.length);
  if(!cfg.syncCatalogue||catalog)saveSnapshot();
  resetIdle();
  var wanted=pending;pending=null;
  if(wanted){
   var n=indexOfKey(wanted.key),t=items[n];
   if(t&&t.name===wanted.name&&t.action===wanted.action&&t.value===wanted.value)select(n);
   else{msg('Inputs changed. Choose again.',true);resetIdle();}
  }
 }
 function getCatalogue(){
  if(catStarted)return;catStarted=true;
  req('GET','/api/home/catalogue',null,function(e,d){if(gen!==generation||closed)return;catalog=!e&&d&&Array.isArray(d.devices)?d:null;catDone=true;finish();},2200);
 }
 function getApps(){
  if(appsStarted)return;appsStarted=true;
  req('GET','/api/apps',null,function(e,d){if(gen!==generation||closed)return;apps=e?null:d;appsDone=true;finish();},3200);
 }
 // Speculate only for previously enabled features. Settings can enable either
 // request later. No writes occur before inputs/settings validate the selection.
 req('GET','/api/inputs',null,function(err,r){if(gen!==generation||closed)return;info=err?null:r;inputDone=true;finish();});
 req('GET','/api/addons/settings?id=compact-inputs',null,function(err,r){
  if(gen!==generation||closed)return;
  settingsOK=!err&&r&&r.values&&typeof r.values==='object'&&!Array.isArray(r.values);
  nextCfg=settingsOK?M.settings(r.values):cfg;settingsDone=true;
  if(nextCfg.syncCatalogue)getCatalogue();if(nextCfg.shortcuts)getApps();finish();
 },2500);
 if(cfg.syncCatalogue)getCatalogue();
 if(cfg.shortcuts)getApps();
 req('GET','/api/stats',null,function(err,r){if(gen!==generation||closed||err)return;stats=r;applyStats();},2300);
}
document.addEventListener('keydown',function(e){var k=e.keyCode||e.which;if(k===461||k===27||k===8){e.preventDefault();close();return;}if(k>=37&&k<=40){e.preventDefault();if(!busy&&viewReady){interacted=true;pending=null;setFocus(M.move(focus,k,items.length,g,cfg.wrap),true);resetIdle();}return;}if(k===13){e.preventDefault();if(!e.repeat)select(focus);}});
document.addEventListener('webOSRelaunch',function(e){start();});
document.addEventListener('visibilitychange',function(){if(document.hidden){pending=null;clearTimeout(idle);}else resetIdle();});
dock.addEventListener('mousemove',function(){resetIdle();});
stage.addEventListener('click',function(e){if(e.target===stage)close();});
start();
})();

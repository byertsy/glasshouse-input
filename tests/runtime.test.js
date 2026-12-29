// A dependency-free DOM/XHR harness for the actual add-on code.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
class Node {
 constructor(tag){this.tagName=tag;this.children=[];this.style={};this.attrs={};this.listeners={};this.className='';this._text='';}
 set textContent(s){this._text=s;this.children=[];}
 get textContent(){return this._text+this.children.map(n=>n.textContent).join('');}
 appendChild(n){this.children.push(n);n.parentNode=this;return n;}
 removeChild(n){this.children=this.children.filter(x=>x!==n);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 getAttribute(k){return this.attrs[k];}
 addEventListener(k,v){this.listeners[k]=v;}
 focus(){}
 querySelectorAll(sel){let result=[];for(const x of this.children){if(x.className.split(' ').includes(sel.slice(1)))result.push(x);result=result.concat(x.querySelectorAll(sel));}return result;}
}
let state={catalogue:true,settings:{liveTV:false},writable:true,fail:false,hang:false,hold:false,held:[],paths:[],posts:[]};
const cat={devices:['PS5','Sonos','Switch','N64'].map((name,i)=>({name,id:'hdmi'+(i+1),port:i+1,picture:'/api/home/card-icon?name='+name})),apps:[{id:'youtube.leanback.v4',title:'YouTube'}]};
const delay=()=>new Promise(r=>setTimeout(r,30));
async function run(){
 const nodes={};for(const id of ['stage','dock','tiles','pages','status'])nodes[id]=new Node(id);
 const listeners={};const doc={getElementById:id=>nodes[id],createElement:t=>new Node(t),addEventListener:(k,v)=>listeners[k]=v};
 const timers=new Map();let nextTimer=0;
 function schedule(fn,ms){const id=++nextTimer;timers.set(id,{fn,ms});return id;}
 function cancel(id){timers.delete(id);}
 function fire(ms){const t=[...timers].find(([id,v])=>v.ms===ms);assert(t,"Missing "+ms+"ms timer");timers.delete(t[0]);t[1].fn();}
 const kv={};const sandbox={document:doc,console,setTimeout:schedule,clearTimeout:cancel,localStorage:{setItem:(k,v)=>kv[k]=v,getItem:k=>kv[k]},COMPACT_INPUTS_PORT:8080,close(){sandbox.closed=true;},XMLHttpRequest:class{
 open(m,u){this.m=m;this.p=new URL(u).pathname;}setRequestHeader(){}abort(){this.onabort&&this.onabort();}
 send(body){state.paths.push(this.p);if(state.hang)return;const p=this.p;let data,code=200;
 if(p==='/api/inputs')data={ok:true,writable:state.writable};
 if(p==='/api/stats')data={app_id:'com.webos.app.hdmi1'};
 if(p==='/api/addons/settings'){data=state.settingsFail?{ok:false}:{values:state.settings};code=state.settingsFail?503:200;}
 if(p==='/api/home/catalogue'){data=state.catalogue?cat:{ok:false};code=state.catalogue?200:404;}
 if(p==='/api/apps')data={apps:cat.apps};
 if(p==='/api/control'){state.posts.push(JSON.parse(body));data=state.fail?{ok:false,error:'Rejected'}:{ok:true};code=state.fail?400:200;}
 this.responseText=JSON.stringify(data);this.status=code;if(this.m==='GET'&&(state.hold||(state.holdPaths||[]).includes(p)))state.held.push(()=>this.onload());else setTimeout(()=>this.onload(),0);}
 }};sandbox.window=sandbox;
 vm.createContext(sandbox);for(const f of ['model.js','app.js'])vm.runInContext(fs.readFileSync(__dirname+'/../app/'+f,'utf8'),sandbox);
 function key(k){listeners.keydown({keyCode:k,preventDefault(){}});}
 function focused(){return nodes.tiles.querySelectorAll('.tile').find(n=>n.className.includes('focus')).querySelectorAll('.label')[0].textContent;}
 function reopen(){sandbox.closed=false;listeners.webOSRelaunch({});}
 await delay();assert.equal(focused(),'PS5');assert([...timers.values()].some(t=>t.ms===3000));key(39);assert.equal(focused(),'Sonos');assert([...timers.values()].some(t=>t.ms===6000));assert(![...timers.values()].some(t=>t.ms===3000));state.fail=true;key(13);await delay();assert(nodes.status.textContent.includes('Rejected'));assert.deepEqual(state.posts.pop(),{action:'input',value:'hdmi2'});
 state.fail=false;key(13);await delay();assert(sandbox.closed);assert.deepEqual(state.posts.pop(),{action:'input',value:'hdmi2'});
 // Reopening draws cached names synchronously and begins parallel reads.
 state.hold=true;state.paths=[];reopen();assert.equal(focused(),'PS5');assert(!nodes.status.textContent.includes('Loading'));
 assert(state.paths.includes('/api/home/catalogue')&&state.paths.includes('/api/addons/settings'));
 key(39);assert.equal(focused(),'Sonos');key(13);assert.equal(state.posts.length,0);
 state.hold=false;state.held.splice(0).forEach(fn=>fn());await delay();assert(sandbox.closed);assert.deepEqual(state.posts.pop(),{action:'input',value:'hdmi2'});
 // A changed source label is not silently switched using a stale visual tile.
 state.hold=true;cat.devices[1].name='Changed source';reopen();key(39);assert.equal(focused(),'Sonos');key(13);
 state.hold=false;state.held.splice(0).forEach(fn=>fn());await delay();assert.equal(state.posts.length,0);assert(nodes.status.textContent.includes('Inputs changed'));cat.devices[1].name='Sonos';key(461);
 console.log('Instant cached paint, concurrent catalogue read and selection validation passed.');
 state.catalogue=false;state.settings={liveTV:false,name1:'Fallback'};reopen();await delay();assert.equal(focused(),'Fallback');
 state.catalogue=true;state.settings={liveTV:false,layout:'row',columns:2,shortcuts:'YouTube|youtube.leanback.v4'};reopen();await delay();assert.equal(nodes.tiles.querySelectorAll('.tile').length,2);key(39);key(39);assert.equal(focused(),'Switch');key(39);key(39);assert.equal(focused(),'YouTube');key(13);await delay();assert.deepEqual(state.posts.pop(),{action:'launchApp',value:'youtube.leanback.v4'});
 state.writable=false;reopen();await delay();key(13);assert.equal(state.posts.length,0);key(461);assert(sandbox.closed);
 state.writable=true;state.settings={liveTV:false};reopen();await delay();fire(3000);assert(sandbox.closed);
 state.settings={liveTV:false,autoClose:0};reopen();await delay();assert.equal(timers.size,0);key(461);
 // The cosmetic stats endpoint may be slow, but a verified selection must still work.
 state.settings={liveTV:false};state.holdPaths=['/api/stats'];reopen();await delay();key(39);key(13);await delay();
 assert(sandbox.closed);assert.deepEqual(state.posts.pop(),{action:'input',value:'hdmi2'});
 state.held.splice(0).forEach(fn=>fn());state.holdPaths=[];
 // Never send a cached selection if live settings could not be validated.
 state.settingsFail=true;state.hold=true;reopen();key(13);state.hold=false;state.held.splice(0).forEach(fn=>fn());await delay();
 assert.equal(state.posts.length,0);key(13);assert.equal(state.posts.length,0);assert(nodes.status.textContent.length>0);key(461);state.settingsFail=false;
 // A cached shortcut configuration starts app discovery before settings return.
 state.settings={liveTV:false,shortcuts:'YouTube|youtube.leanback.v4'};reopen();await delay();key(461);
 state.hold=true;state.paths=[];reopen();assert(state.paths.includes('/api/apps'));key(461);
 state.hold=false;state.held.splice(0).forEach(fn=>fn());await delay();assert(sandbox.closed);assert.equal(state.posts.length,0);
 console.log('Slow stats do not block selection; failed settings fail closed; app discovery is parallel; stale replies are ignored.');
 state.hang=true;reopen();fire(8000);assert(sandbox.closed);assert.equal(timers.size,0);
 console.log('Runtime: 3s active timeout, 6s navigation timeout, disabled timeout and 8s startup watchdog passed.');
 console.log('Runtime: actual app code passes mocked API / DOM selection, pagination, relaunch, fallback, disabled controls, rejection and Back.');
}
run().catch(e=>{console.error(e);process.exitCode=1});

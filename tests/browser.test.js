const {chromium}=require('playwright'),assert=require('assert'),path=require('path'),fs=require('fs'),http=require('http');
const root=path.resolve(__dirname,'../app');
const preview=process.env.PREVIEW_PATH;
let inputs=[['PS5','PlayStation-Blue-360.png'],['Sonos','SONOS-White-360.png'],['Switch','Nintendo-Switch-Red-360.png'],['N64','N64-Colour-360.png']];
let state={settings:{liveTV:false},catalogue:true,fail:false,writable:true,posts:[],icons:process.env.FIXTURE_ICONS||''};
const json=(res,d,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'});res.end(JSON.stringify(d));};
const server=http.createServer((req,res)=>{
 let u=new URL(req.url,'http://localhost:8080'),p=u.pathname;
 if(p==='/api/inputs')return json(res,{ok:true,writable:state.writable});
 if(p==='/api/stats')return json(res,{app_id:'com.webos.app.hdmi1'});
 if(p==='/api/addons/settings')return json(res,{values:state.settings});
 if(p==='/api/home/catalogue'){if(!state.catalogue)return json(res,{ok:false},404);return json(res,{devices:inputs.map((d,i)=>({id:'hdmi'+(i+1),name:d[0],port:i+1,picture:'/api/home/card-icon?name='+d[1]})),order:{dev:['hdmi1','hdmi2','hdmi3','hdmi4']},layout:{hidden:{dev:[]}},apps:[{id:'youtube.leanback.v4',title:'YouTube'}]});}
 if(p==='/api/apps')return json(res,{apps:[{id:'youtube.leanback.v4',title:'YouTube'}]});
 if(p==='/api/home/card-icon'){let f=path.join(state.icons,path.basename(u.searchParams.get('name')));if(state.icons&&fs.existsSync(f)){res.writeHead(200,{'Content-Type':'image/png'});return res.end(fs.readFileSync(f));}return json(res,{},404);}
 if(p==='/api/control'&&req.method==='POST'){let b='';req.on('data',x=>b+=x);req.on('end',()=>{state.posts.push(JSON.parse(b));json(res,state.fail?{ok:false,error:'Test rejection'}:{ok:true},state.fail?400:200);});return;}
 let f=path.join(root,p==='/'?'index.html':p);if(!f.startsWith(root)||!fs.existsSync(f)||!fs.statSync(f).isFile())return json(res,{},404);
 const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.ttf':'font/ttf'};res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'text/plain'});res.end(fs.readFileSync(f));
});
(async()=>{await new Promise(r=>server.listen(8080,r));let browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});try{
 let p=await browser.newPage({viewport:{width:1920,height:1080}});await p.addInitScript(()=>{window.close=function(){window.__closed=true;};});let errors=[];p.on('pageerror',e=>errors.push(e.message));
 async function load(expected){
 await p.goto('http://localhost:8080/');
 await p.waitForFunction(name=>Array.from(document.querySelectorAll('.label')).some(e=>e.textContent===name), expected||'PS5');
 await p.evaluate(()=>document.fonts.ready);
}
 await load();assert.equal(await p.locator('.tile').count(),4);assert.equal(await p.locator('.tile.focus .label').textContent(),'PS5');await p.waitForTimeout(300);if(preview)await p.screenshot({path:preview});
 await p.keyboard.press('ArrowRight');assert.equal(await p.locator('.tile.focus .label').textContent(),'Sonos');state.fail=true;await p.keyboard.press('Enter');await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Test rejection'));assert.deepStrictEqual(state.posts.pop(),{action:'input',value:'hdmi2'});
 state.fail=false;await p.keyboard.press('Enter');await p.waitForFunction(()=>window.__closed===true);assert.deepStrictEqual(state.posts.pop(),{action:'input',value:'hdmi2'});
 state.catalogue=false;state.settings={liveTV:false,name1:'Fallback'};await load('Fallback');assert.equal(await p.locator('.tile').first().innerText(),'Fallback');
 state.catalogue=true;state.settings={liveTV:false,layout:'row',columns:2,shortcuts:'YouTube|youtube.leanback.v4'};await load();await p.waitForFunction(()=>document.querySelectorAll('.tile').length===2);assert.equal(await p.locator('.tile').count(),2);await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowRight');assert.equal(await p.locator('.tile.focus .label').textContent(),'Switch');await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowRight');assert.equal(await p.locator('.tile.focus .label').textContent(),'YouTube');await p.keyboard.press('Enter');await p.waitForFunction(()=>window.__closed===true);assert.deepStrictEqual(state.posts.pop(),{action:'launchApp',value:'youtube.leanback.v4'});
 state.settings={liveTV:false};state.writable=false;await load();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('disabled'));await p.keyboard.press('Enter');assert.equal(state.posts.length,0);await p.keyboard.press('Escape');await p.waitForFunction(()=>window.__closed===true);
 assert.deepStrictEqual(errors,[]);console.log('Browser: 1080p layout, custom names, key navigation, pages, app selection, rejection, fallback, disabled controls and Back passed.');
 }finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});

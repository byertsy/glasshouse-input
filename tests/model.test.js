const assert=require('assert'),M=require('../app/model.js').CompactModel;
const catalog={devices:[{id:'hdmi1',port:1,name:'PS5',picture:'/api/home/card-icon?name=ps5'},{id:'hdmi2',port:2,name:'Sonos'},{id:'hdmi3',port:3,name:'Switch'},{id:'hdmi4',port:4,name:'N64',unused:true},{id:'livetv',tuner:true,name:'Live TV'},{id:'cec:one',port:1,name:'Duplicate'}],order:{dev:['hdmi2','hdmi1','hdmi3','hdmi4','livetv']},layout:{hidden:{dev:['livetv']}},apps:[{id:'youtube.leanback.v4',title:'YouTube'}]};
let s=M.settings({shortcuts:'YouTube|youtube.leanback.v4; Bad|not.installed'});
let items=M.build(s,catalog,{}, {app_id:'com.webos.app.hdmi1'},null);
assert.deepStrictEqual(items.map(x=>x.name),['Sonos','PS5','Switch','YouTube']);assert(items[1].active);assert.equal(items[1].icon,'/api/home/card-icon?name=ps5');
assert.equal(M.build(M.settings({liveTV:false}),null,{},null,null).length,4);
assert.deepStrictEqual(M.build(M.settings({order:'3,1,live',name3:'Nintendo'}),null,{},null,null).map(x=>x.name),['Nintendo','HDMI 1','Live TV']);
assert.equal(M.localImage('https://evil.example/logo.png'),'');assert.equal(M.localImage('/api/home/picture?kind=screen'),'');
for(let count=1;count<=40;count++)for(let cols=2;cols<=8;cols++)for(let layout of ['row','grid','auto'])for(let size of ['small','normal','large']){
 let cfg=M.settings({columns:cols,layout,size});let g=M.geometry(cfg,count);assert(g.cols*g.width+g.cols*.62<=89.01);assert(g.capacity>0);
 for(let i=0;i<count;i++)for(let k of [37,38,39,40])for(let w of [true,false]){let n=M.move(i,k,count,g,w);assert(n>=0&&n<count);}
}
assert.equal(M.settings({layout:'invalid',theme:'invalid',initialFocus:'invalid'}).layout,'auto');
assert.doesNotThrow(()=>M.build(M.settings(),{devices:[null,{}, {id:'hdmi1',port:1}],layout:{hidden:{dev:3}}},null,null,null));
assert.equal(M.settings({shortcuts:'x'.repeat(1000)}).shortcuts.length,500);
assert.equal(M.localImage('/api/home/card-icon?x='+ 'a'.repeat(2048)),'');
console.log('Model: filtering, order, current source, local image policy, app allowlist and navigation passed.');

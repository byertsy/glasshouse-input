/* Pure, ES5-compatible model. No privileged operations. */
(function(root){
'use strict';
var defaults={layout:'auto',columns:6,size:'large',position:'bottom',offset:6,theme:'black',portLabels:false,activeDot:true,outline:true,initialFocus:'active',autoClose:6,activeClose:3,wrap:true,syncCatalogue:true,hideUnused:true,liveTV:true,order:'',name1:'',name2:'',name3:'',name4:'',shortcuts:''};
function clean(v){return typeof v==='string'?v.replace(/^\s+|\s+$/g,'').slice(0,150):'';}
function oneOf(v,choices,d){return choices.indexOf(v)>=0?v:d;}
function bounded(n,a,b,d){n=Number(n);return isFinite(n)?Math.max(a,Math.min(b,Math.round(n))):d;}
function settings(v){var o={},k;v=v||{};for(k in defaults){if(!Object.prototype.hasOwnProperty.call(defaults,k))continue;var d=defaults[k];o[k]=typeof v[k]===typeof d?v[k]:d;}
o.layout=oneOf(o.layout,['auto','row','grid'],defaults.layout);
o.size=oneOf(o.size,['small','normal','large'],defaults.size);
o.position=oneOf(o.position,['bottom','center','top'],defaults.position);
o.theme=oneOf(o.theme,['black','smoke'],defaults.theme);
o.initialFocus=oneOf(o.initialFocus,['active','first','last'],defaults.initialFocus);
['name1','name2','name3','name4','order'].forEach(function(k){o[k]=o[k].slice(0,60);});
o.shortcuts=o.shortcuts.slice(0,500);
o.columns=bounded(o.columns,2,8,6);o.offset=bounded(o.offset,2,18,6);o.autoClose=bounded(o.autoClose,0,60,6);o.activeClose=bounded(o.activeClose,1,60,3);
return o;}
function port(d){var p=Number(d.port);if(p>=1&&p<=4&&p%1===0)return p;var m=/^(?:com\.webos\.app\.)?hdmi_?([1-4])(?:$|:)/i.exec(String(d.input||d.id||''));return m?+m[1]:0;}
function localImage(v){return typeof v==='string'&&v.length<=2048&&/^\/api\/(?:home\/(?:card-icon|icon)|apps\/icon)\?[^\s#]*$/.test(v)?v:'';}
function active(stats){stats=stats||{};var a=String(stats.app_id||stats.app||'');var p=port({id:a});return p?'hdmi'+p:/livetv|com\.webos\.app\.livetv/i.test(a)?'livetv':a;}
function build(s,c,info,stats,apps){
 var list=[],by=Object.create(null),seen=Object.create(null),i,d,k,p,ordered=[],valid=c&&Array.isArray(c.devices),devices=valid?c.devices.slice(0,256):[],lay=valid?(c.layout||{}):{},hidden=lay.hidden&&Array.isArray(lay.hidden.dev)?lay.hidden.dev:[],ids=valid&&c.order&&Array.isArray(c.order.dev)?c.order.dev.slice(0,256):[],lookup=Object.create(null);
 for(i=0;i<devices.length;i++){d=devices[i];if(d&&typeof d.id==='string'&&!Object.prototype.hasOwnProperty.call(lookup,d.id))lookup[d.id]=d;}
 for(i=0;i<ids.length;i++){if(Object.prototype.hasOwnProperty.call(lookup,ids[i])&&!seen[ids[i]]){ordered.push(lookup[ids[i]]);seen[ids[i]]=true;}}
 for(i=0;i<devices.length;i++){d=devices[i];if(d&&typeof d.id==='string'&&!seen[d.id]){ordered.push(d);seen[d.id]=true;}}
 function add(t){if(!by[t.key]){by[t.key]=t;list.push(t);}}
 for(i=0;i<ordered.length;i++){d=ordered[i];p=port(d);if(!p&&!d.tuner)continue;if(hidden.indexOf(d.id)!==-1||(s.hideUnused&&d.unused===true))continue;k=p?'hdmi'+p:'livetv';if(!p&&!s.liveTV)continue;
 add({key:k,action:'input',value:k,name:clean(p?s['name'+p]:'')||clean(d.name)||clean(d.title)||(p?'HDMI '+p:'Live TV'),port:p,icon:localImage(d.picture),kind:p?'input':'tv'});}
 if(!valid){for(p=1;p<=4;p++){k='hdmi'+p;add({key:k,action:'input',value:k,name:clean(s['name'+p])||'HDMI '+p,port:p,icon:'',kind:'input'});}if(s.liveTV)add({key:'livetv',action:'input',value:'livetv',name:'Live TV',port:0,kind:'tv'});}
 else if(s.liveTV&&!by.livetv&&!devices.some(function(x){return x&&x.tuner;}))add({key:'livetv',action:'input',value:'livetv',name:'Live TV',port:0,kind:'tv'});
 if(clean(s.order)){var result=[],used={};clean(s.order).split(',').forEach(function(raw){var v=clean(raw).toLowerCase().replace(/^hdmi/,'');var id=v==='live'||v==='livetv'?'livetv':/^[1-4]$/.test(v)?'hdmi'+v:'';if(by[id]&&!used[id]){result.push(by[id]);used[id]=true;}});list=result;}
 var installed=Object.create(null);var al=apps&&(apps.apps||apps.installed)||[];if(!Array.isArray(al))al=[];if(valid&&Array.isArray(c.apps))al=al.concat(c.apps);
 al.forEach(function(a){if(a&&typeof a.id==='string')installed[a.id]=a;});
 s.shortcuts.split(';').forEach(function(raw){if(list.length>=40)return;var bits=raw.split('|'),id=clean(bits[1]),name=clean(bits[0]);if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,149}$/.test(id)||id==='com.tvweb.addon.compact-inputs'||!Object.prototype.hasOwnProperty.call(installed,id)||by['app:'+id])return;var a=installed[id];var t={key:'app:'+id,action:'launchApp',value:id,name:name||clean(a.title)||id,port:0,kind:'app',icon:localImage(a.icon)||'/api/apps/icon?id='+encodeURIComponent(id)};by[t.key]=t;list.push(t);});
 var now=active(stats);list.forEach(function(t){t.active=t.action==='input'?t.value===now:t.value===now;});return list;
}
function geometry(s,count,action){var mode=action==='compact'?'row':action==='grid'?'grid':s.layout;var width=s.size==='small'?9.4:s.size==='normal'?11:12.6;var height=s.size==='small'?7.5:s.size==='normal'?8.7:9.64;
var max=Math.max(2,Math.min(s.columns,Math.floor(89/(width+.62))));var cols=Math.min(Math.max(1,count),max);if(mode==='grid'&&count>2)cols=Math.min(cols,Math.ceil(count/2));var rows=mode==='row'?1:2;return {cols:cols,rows:rows,capacity:cols*rows,width:Math.min(width,88/cols-.62),height:height};}
function move(i,key,count,g,wrap){if(!count)return 0;var c=g.cols,cap=g.capacity,page=Math.floor(i/cap),start=page*cap,end=Math.min(count,start+cap),rel=i-start,row=Math.floor(rel/c),col=rel%c,n=i;
if(key===37||key===39){n=i+(key===37?-1:1);if(n<0||n>=count)n=wrap?(n<0?count-1:0):i;}
if(key===38){if(row>0)n=i-c;else if(page>0)n=Math.min(start-1,start-cap+(g.rows-1)*c+col);else if(wrap&&count>c){var last=Math.floor((count-1)/cap)*cap;var lastrow=Math.floor((count-1-last)/c);n=Math.min(count-1,last+lastrow*c+col);}}
if(key===40){if(i+c<end)n=i+c;else if(row<Math.floor((end-start-1)/c))n=end-1;else if(end<count)n=Math.min(count-1,end+col);else if(wrap&&count>c)n=Math.min(count-1,col);}
return n;}
root.CompactModel={settings:settings,build:build,geometry:geometry,move:move,active:active,localImage:localImage};
})(typeof module==='object'&&module.exports?module.exports:window);

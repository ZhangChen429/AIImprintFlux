import {Catalog, MessageProcessor} from '@a2ui/web_core';
import message from './surface.json' with {type:'json'};
const {surfaceId,catalogId}=message.createSurface;
const gauge={type:'object',properties:{level:{$ref:'#/$defs/DynamicNumber'}}};
const catalog=Catalog.fromJson({catalogId,components:{
 Dashboard:{type:'object',properties:{children:{$ref:'#/$defs/ChildList'}}},
 Tank:gauge,Metrics:gauge,Trend:gauge,Simulator:gauge
}},'1.0');
const engine=new MessageProcessor([catalog]);
function send(msg){
 const errors=engine.processMessagesWithErrors([msg]);
 if(errors.length)throw Error(JSON.stringify(errors));
}
send(message);
const surface=engine.getSurface(surfaceId);
const $=id=>document.getElementById(id);
const tanks=[[76.8,36.5,0.32,500],[93.2,31.8,0.28,650],[18.4,28.2,0.21,400]];
const panels={
 Tank:'<div class="bar"><h2 id="tankname"></h2><span id="status" class="badge"></span></div><svg id="vessel" viewBox="0 0 350 325"></svg><div class="bar"><small>当前储量 / 设计容量</small><strong id="volume"></strong></div>',
 Metrics:'<article>液位<br><b id="percent"></b>%<br><small>模拟范围 20–90%</small></article><article>介质温度<br><b id="temp"></b>°C<br><small>温度传感器</small></article><article>罐内压力<br><b id="pressure"></b>MPa<br><small>压力传感器</small></article>',
 Trend:'<div class="bar"><h2>液位趋势</h2><div class="segments">'+[6,12,24].map(t=>'<button data-time="'+t+'">'+t+' 小时</button>').join('')+'</div></div><svg id="plot" viewBox="0 0 640 228"></svg><div class="bar muted"><span><i class="legend"></i>液位 (%)</span><span id="stats"></span></div>',
 Simulator:'<div><h2>模拟液位</h2><small>拖动滑块更新仪表与曲线</small></div><input aria-label="模拟液位" type="range" id="range" min="0" max="100" step="0.1"><output id="value"></output><button id="reset">重置</button>'
};
const nodes=new Map([...surface.componentsModel.entries].map(([id,c])=>[id,c.componentTree]));
for(const id of nodes.get('root').children){
 const el=document.createElement('section');el.id=id;
 el.innerHTML=panels[nodes.get(id).component];$('grid').append(el);
}
const get=path=>surface.dataModel.get(path);
let last=message;
function update(path,value){
 const msg={version:'1.0',updateDataModel:{surfaceId,path,value}};
 send(msg);last=msg;draw();
}
function draw(){
 const i=get('/index'),h=get('/hours'),v=get(nodes.get('equipment').level['@path']);
 const [,temp,p,max]=tanks[i],bad=v>90||v<20;
 const c=bad?'#c77226':'#008878', y=270-v*2.05;
 document.body.style.setProperty('--c',c);
 $('devices').selectedIndex=i;
 $('tankname').textContent='储罐  /  Tank-00'+(i+1);
 $('status').textContent=v>90?'● 高液位':v<20?'● 低液位':'● 液位正常';
 $('status').className='badge'+(bad?' warn':'');
 $('range').value=v;$('value').textContent=v.toFixed(1)+'%';
 $('volume').textContent=+(v*max/100).toFixed(2)+' / '+max+' m³';
 $('percent').textContent=v.toFixed(1);$('temp').textContent=temp.toFixed(1);$('pressure').textContent=p.toFixed(2);
 $('vessel').innerHTML=`
 <defs>
 <linearGradient id="steel"><stop stop-color="#9fb3ba"/><stop offset=".24" stop-color="#f6fafc"/><stop offset=".7" stop-color="#d1dee3"/><stop offset="1" stop-color="#8da6ad"/></linearGradient>
 <linearGradient id="water"><stop stop-color="${c}"/><stop offset=".33" stop-color="${bad?'#eeaa56':'#4cc9ba'}"/><stop offset="1" stop-color="${c}"/></linearGradient>
 </defs>
 <ellipse cx="152" cy="298" rx="118" ry="14" fill="#c5d9da" opacity=".5"/>
 <g stroke="#718e98" fill="url(#steel)">
 <path d="M58 260v24a94 17 0 0 0 188 0v-24"/>
 <path d="M62 270V65Q62 31 152 28Q242 31 242 65V270a90 16 0 0 1-180 0"/>
 <path d="M134 32V17h36v15Z"/><rect x="130" y="13" width="44" height="6" rx="2"/>
 <ellipse cx="152" cy="65" rx="90" ry="16" fill="#eff7f8" opacity=".55"/>
 </g>
 ${v>0?`<path d="M63 ${y}V270a89 16 0 0 0 178 0V${y}Z" fill="url(#water)"/><ellipse cx="152" cy="${y}" rx="89" ry="15" fill="${bad?'#ffcd8a':'#80e3d6'}" stroke="${c}"/>`:''}
 <g fill="none" stroke="#455e69" opacity=".45">${[65,115,168,220,270].map(t=>`<path d="M62 ${t}a90 16 0 0 0 180 0"/>`).join('')}</g>
 <path d="M62 60V43a90 16 0 0 0 180 0v17 M39 283V60Q39 50 51 50H65V283 M47 282V69H57V282 ${Array.from({length:18},(_,j)=>'M39 '+(65+j*12)+'h26').join(' ')}" stroke="#667f89" stroke-width="2" fill="none"/>
 <rect x="98" y="143" width="113" height="50" rx="7" fill="#163340"/><text x="155" y="176" text-anchor="middle" fill="white" font-size="25" font-weight="600">${v.toFixed(1)}%</text>
 ${[0,25,50,75,100].map(t=>`<path d="M259 ${270-t*2.05}h10" stroke="#7b929b"/><text x="277" y="${274-t*2.05}" fill="#566e78" font-size="13">${t}%</text>`).join('')}
 <path d="M241 ${y}h19" stroke="${c}" stroke-width="2"/><circle cx="259" cy="${y}" r="4" fill="${c}"/>`;
 const series=Array.from({length:h*4+1},(_,k)=>{const t=k-h*4;return t===0?v:Math.min(99,Math.max(2,tanks[i][0]+t*.19+5*Math.sin(t*.16)+2*Math.sin(t*.51)+Math.sin(t*1.4)))});
 const pts=series.map((a,k)=>(40+575*k/(h*4))+','+(190-a*1.72)).join(' ');
 $('plot').innerHTML=`<defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".24"/><stop offset="1" stop-color="${c}" stop-opacity=".01"/></linearGradient></defs>
 ${[0,25,50,75,100].map(t=>`<path d="M40 ${190-t*1.72}H615" stroke="#e3eaeb"/><text x="30" y="${195-t*1.72}" fill="#607781" font-size="13" text-anchor="end">${t}</text>`).join('')}
 <polygon fill="url(#area)" points="40,190 ${pts} 615,190"/><polyline fill="none" stroke="${c}" stroke-linejoin="round" stroke-width="3" points="${pts}"/>
 <circle cx="615" cy="${190-v*1.72}" r="5" stroke="white" stroke-width="2" fill="${c}"/>
 ${[6,5,4,3,2,1,0].map(t=>`<text x="${615-t*575/6}" y="216" fill="#607781" font-size="13" text-anchor="middle">${t?'-'+h*t/6+'h':'当前'}</text>`).join('')}`;
 $('stats').textContent='最低 '+Math.min(...series).toFixed(1)+'%　最高 '+Math.max(...series).toFixed(1)+'%';
 document.querySelectorAll('[data-time]').forEach(b=>b.classList.toggle('active',+b.dataset.time===h));
}
$('range').oninput=e=>update('/level',+e.target.value);
function select(i){update('/',{index:i,level:tanks[i][0],hours:get('/hours')})}
$('devices').onchange=e=>select(e.target.selectedIndex);
$('reset').onclick=()=>select(get('/index'));
document.querySelectorAll('[data-time]').forEach(b=>b.onclick=()=>update('/hours',+b.dataset.time));
$('inspect').onclick=()=>{
 document.querySelector('pre').textContent=(last===message?[message]:[last,message]).map(m=>JSON.stringify(m,null,2)).join('\n\n');
 document.querySelector('dialog').showModal();
};
$('close').onclick=()=>document.querySelector('dialog').close();
draw();

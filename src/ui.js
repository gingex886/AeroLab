'use strict';
const $=id=>document.getElementById(id);
const paths={
 box:'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5M12 12v10M7 4.8l9 5',
 chart:'M3 3v18h18M6 15l4-5 4 3 7-8M16 5h5v5',
 layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
 flask:'M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
 folder:'M2 19V5q0-1 2-1h5l3 3h8v3M2 19l3-9h17l-3 10H3z',
 save:'M4 3h13l4 4v14H3V3z M8 3v6h8V3M7 21v-8h10v8',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2M12 17h.01',
 controls:'M3 5h4m4 0h10M3 12h11m4 0h3M3 19h6m4 0h8M7 3v4h4V3zM14 10v4h4v-4zM9 17v4h4v-4z',
 reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',chev:'M6 9l6 6 6-6',up:'M6 15l6-6 6 6',
 expand:'M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6',
 home:'M2 11 12 3l10 8M5 10v11h14V10M10 21v-7h4v7',
 wind:'M3 8h9a3 3 0 1 0-3-3M2 12h17a2.5 2.5 0 1 0-2-4M5 16h9a3 3 0 1 1-3 3',
 pulse:'M2 12h5l3-9 4 18 3-9h5',download:'M12 3v12m-5-5 5 5 5-5M3 15v6h18v-6',
 image:'M3 3h18v18H3zM3 18l6-6 4 4 3-3 5 5M14 8a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
 down:'M12 3v16m-7-7 7 7 7-7M4 22h16',drag:'M2 12h18m-7-7 7 7-7 7M3 7h5M3 17h5',
 play:'M6 4l14 8-14 8z',pause:'M8 5v14M16 5v14',stop:'M5 5h14v14H5z',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7h.01'
};
const svg=name=>`<svg viewBox="0 0 24 24" fill="${name==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${name==='pause'?3:1.75}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
const icon=name=>'<i>'+svg(name)+'</i>';
document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=svg(i.dataset.i));
const ids=['0012','0018','2412','4412','plate'];
const options=(list,fn)=>list.map(k=>'<option value="'+k+'">'+fn(k)+'</option>').join('');
const initSpec=()=>({key:'angle',start:0,end:30,step:2,ids:ids.slice()});
let state={p:{...defaults},points:[],specs:{study:initSpec(),compare:initSpec()}};
try{if(localStorage.getItem(localKey))state=readProject(localStorage.getItem(localKey))}catch{}
let page='sim',map='flow',playing=true,active=null,delay,runId=0,config=null,hits=[],msgTimer,undo;
let committed=structuredClone(state),expX='angle',currentFlow,viewData;
const workerUrl=URL.createObjectURL(new Blob([$('workerSource').textContent],{type:'text/javascript'}));
let scene;
function toast(message){
 $('toast').hidden=false;$('toast').textContent=message;
 clearTimeout(msgTimer);msgTimer=setTimeout(()=>$('toast').hidden=true,4200);
}
try{scene=tunnel($('viewport'))}catch(e){$('sceneNote').textContent='Для 3D включите WebGL в браузере';console.error(e)}
const layerNames={lines:'Линии тока',particles:'Частицы',arrows:'Векторы потока',forces:'Векторы сил',grid:'Сетка трубы'};
$('switches').innerHTML=Object.entries(layerNames).map(([k,v])=>`<label><input type="checkbox" data-switch="${k}" ${scene?.switches[k]?'checked':''}>${v}</label>`).join('');
$('switches').onchange=e=>{if(scene){scene.switches[e.target.dataset.switch]=e.target.checked;scene.visible()}};
$('layers').onclick=()=>$('switches').hidden=!$('switches').hidden;
document.addEventListener('click',e=>{if(!e.target.closest('#layers,#switches'))$('switches').hidden=true});
function status(busy=false){
 const v=state.p.speed;
 $('status').classList.toggle('warn',busy||!playing||!v);
 $('status').textContent=busy?'Расчёт…':!v?'Штиль':playing?'Симуляция активна':'Пауза';
 $('pause').innerHTML=icon(playing?'pause':'play');$('pause').title=playing?'Пауза':'Продолжить';
}
$('pause').onclick=()=>{playing=!playing;scene?.play(playing);status(!!active)};
function choose(selector,el){document.querySelectorAll(selector).forEach(b=>b.classList.toggle('active',b===el))}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{choose('[data-view]',b);scene?.view(b.dataset.view)});
$('home').onclick=()=>document.querySelector('[data-view="iso"]').click();
$('plus').onclick=()=>scene?.scale(1.25);$('minus').onclick=()=>scene?.scale(.8);
$('full').onclick=()=>$('scene').classList.toggle('big');
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('scene').classList.remove('big');$('switches').hidden=true}});
function legend(){
 $('scale').hidden=map==='flow';
 if(map==='flow')return;
 const speed=map==='speed',v=state.p.speed,q=state.p.rho*v*v/2;
 $('scale').innerHTML=(speed?'Скорость, м/с':'Δp относительно потока, Па')+'<div></div><span>'+[0,1,2].map(i=>'<b>'+fmt(speed?i*v:(i-1)*q,2)+'</b>').join('')+'</span>За шкалой — крайний цвет';
}
document.querySelectorAll('[data-map]').forEach(b=>b.onclick=()=>{
 choose('[data-map]',b);map=b.dataset.map;scene?.mode(map);legend();
 if(map!=='flow')document.querySelector('[data-view=side]').click();else $('home').click();
});
$('profile').innerHTML=options(ids,id=>profiles[id][0]);
function showProfile(){
 const {id}=state.p;$('profile').value=id;
 $('method').textContent=page==='compare'?'Хесс — Смит / пластина':id==='plate'?'Идеальная пластина':'Панельный метод · 160 панелей';
 $('profileName').textContent=profiles[id][0];$('description').textContent=profiles[id][1];
 $('mini').innerHTML='<path d="M'+outline(id).map(([x,y])=>x+','+(-y)).join(' L')+'Z" stroke="#ff4150" stroke-width="'+(id==='plate'?.028:.006)+'"/>';
}
$('profile').onchange=()=>{state.p.id=$('profile').value;showProfile();change()};
function field(k){
 const [name,unit,min,max,step]=fields[k];
 return `<div class="field ${k}"><div class="row"><label for="${k}">${k==='mu'?'Вязкость μ':name}</label><span class="pair"><input type="number" step="any" min="${min}" max="${max}" id="${k}" title="${min} … ${max} ${unit}"><small>${unit}</small></span></div><input id="r${k}" type="range" min="${min}" max="${max}" step="${step}" aria-label="${name}"></div>`;
}
$('controls').innerHTML=[['Условия обтекания','angle','speed'],['Геометрия','span','chord'],['Свойства воздуха','rho','mu']].map(([title,...ks])=>'<div class="group"><h3>'+title+'</h3>'+ks.map(field).join('')+'</div>').join('');
function sync(k){
 const r=$('r'+k),v=state.p[k];
 $(k).value=v;r.value=v;r.style.setProperty('--value',100*(v-r.min)/(r.max-r.min)+'%');
}
function inputs(){showProfile();Object.keys(fields).forEach(sync)}
for(const k in fields){
 const r=$('r'+k),n=$(k);
 r.oninput=()=>{state.p[k]=+r.value;sync(k);change()};
 n.onchange=()=>{
  if(!n.value||!n.checkValidity()){sync(k);return toast('Допустимые значения от '+n.min+' до '+n.max+' '+fields[k][1])}
  state.p[k]=n.valueAsNumber;sync(k);change();
 };
 n.onkeydown=e=>{if(e.key==='Enter')n.blur()};
}
$('reset').onclick=()=>{state.p={...defaults};inputs();change()};
function results(r){
 const big=(k,label)=>`<div class="force ${k}">${icon(k)}<div><small>${label}</small><b>${fmt(r[k],3)} <em>Н</em></b></div></div>`;
 const items=[['cl','Коэф. прижима C↓',4],['cd','Коэф. сопротивления Cᴅ',5],['eff','Эффективность E',2],['re','Число Рейнольдса Re',0],['q','Динамич. давление q',2,'Па'],['area','Площадь S',5,'м²']];
 $('metrics').innerHTML=big('down','Прижимная сила')+big('drag','Сила сопротивления')+items.map(([k,label,n,u])=>`<div class="measure ${k==='re'?'split':''}">${label}<b>${fmt(r[k],n)} <small>${u||''}</small></b></div>`).join('');
 $('limits').classList.toggle('warn',!!r.note);
 $('limits').innerHTML=icon('info')+(r.note||'Модель и ограничения');
 $('limits').title='CD трения '+fmt(r.cdf,6)+' · CD индуктивный '+fmt(r.cdi,6);
}
function graph(){
 if(!config)return;
 const m=$('metric').value;config.metric=m;
 hits=drawGraph($('chart'),config);
 $('tooltip').hidden=true;
}
new ResizeObserver(graph).observe($('graph'));
$('metric').onchange=graph;
$('axis').onchange=()=>run();
$('chart').onmousemove=e=>{
 if(!hits.length)return;
 const t=$('tooltip'),hit=hits.reduce((a,b)=>Math.abs(e.offsetX-a.u)<Math.abs(e.offsetX-b.u)?a:b);
 t.innerHTML=hit.lines.join('<br>');t.hidden=false;
 t.style.left=Math.max(0,Math.min(hit.u+10,$('chart').clientWidth-t.offsetWidth-5))+'px';t.style.top='12px';
};
$('chart').onmouseleave=()=>$('tooltip').hidden=true;
function plot(rows,x){
 config={rows,x,p:{...state.p},page,metric:$('metric').value};
 $('png').disabled=$('csv').disabled=!rows.length;graph();
}
function autoSweep(p,x){
 const end=x==='angle'?Math.max(12,Math.ceil(p.angle/5)*5):30;
 const values=Array.from(new Set([...seq(end+1,i=>i),p[x]])).sort((a,b)=>a-b);
 return values.map(v=>({...p,[x]:v}));
}
function busy(v){
 $('status').hidden=false;
 $('run').innerHTML=icon(v?'stop':'play')+(v?'Отменить расчёт':page==='sim'?'Запустить расчёт':page==='exp'?'Обновить расчёт':'Рассчитать серию');
 $('progress').hidden=!v;$('progress').value=0;
 if($('seriesRun'))$('seriesRun').disabled=v;
 $('save').disabled=v;
 if(v){$('png').disabled=$('csv').disabled=true}
 else if(config){$('png').disabled=$('csv').disabled=!config.rows.length}
 $('metrics').style.opacity=v?.35:1;
 $('plot').style.opacity=v?.55:1;
 status(v);
}
function stop(){
 clearTimeout(delay);runId++;active?.terminate();active=null;
}
function persist(){state.page=page;state.expX=expX;committed=structuredClone(state);$('saved').textContent=saveLocal(state)}
function change(){
 stop();
 if(page==='exp')return run();
 if(page==='sim')scene?.preview(state.p);
 busy(true);
 delay=setTimeout(run,155);
}
function run(){
 stop();
 if(page==='exp'){busy(false);return renderExp()}
 const p={...state.p},spec=state.specs[page],sim=page==='sim',x=sim?$('axis').value:spec.key;
 let series;
 try{series=sim?autoSweep(p,x):sweep(p,spec,page==='compare'?spec.ids:undefined)}
 catch(e){busy(false);return toast(e.message)}
 busy(true);
 const task=runId;
 const w=active=new Worker(workerUrl);
 const reuse=sim&&viewData&&p.id===viewData.id&&p.angle===viewData.angle&&!!p.speed===!!viewData.speed;
 w.onmessage=({data})=>{
  if(task!==runId)return;
  if(data.progress){$('progress').value=data.progress;return}
  if(data.error)return failure(data.error);
  stop();busy(false);
  if(sim){
   if(data.flow)currentFlow=data.flow;
   viewData=data.result;
   results(viewData);scene?.update(viewData,currentFlow);scene?.restore();legend();
  }else renderRows(data.rows,x);
  plot(data.rows,x);persist();
 };
 function failure(msg){stop();busy(false);toast(msg)}
 w.onerror=e=>failure('Ошибка расчёта. '+e.message);
 w.postMessage({p,series,scene:sim&&!reuse});
}
$('run').onclick=()=>{
 if(!$('progress').hidden){
  stop();state=structuredClone(committed);inputs();busy(false);
  if(config&&config.page===page){
   if(page==='sim'){$('axis').value=config.x;scene?.update(viewData,currentFlow);scene?.restore();legend()}
   else {labControls();renderRows(config.rows,config.x)}
   plot(config.rows,config.x);
  }else{$('lab').innerHTML='<p>Расчёт отменён</p>';if(page!=='sim')labControls();else {$('status').textContent='Расчёт отменён';$('metrics').textContent='Запустите расчёт';$('limits').textContent='Справка';scene?.preview(state.p)}}
  return toast('Расчёт отменён');
 }
 if(page==='study'||page==='compare')return submitSeries();
 run();
};
const fieldOptions=options(Object.keys(fields),k=>fields[k][0]+', '+fields[k][1]);
function labControls(){
 const s=state.specs[page],cmp=page==='compare';
 $('lab').innerHTML=`<div class="heading">${icon(cmp?'layers':'chart')}${cmp?'Сравнение профилей':'Серия расчётов'}</div>
 <div class="flex"><select id="variable" aria-label="Изменяемая величина">${fieldOptions}</select>${[['start','От'],['end','До'],['step','Шаг']].map(([k,l])=>'<label>'+l+'<input id="'+k+'" type="number" step="any" value="'+s[k]+'"></label>').join('')}<button class="primary" id="seriesRun">Рассчитать</button></div>
 ${cmp?'<div class="flex">'+ids.map(id=>'<label><input type="checkbox" value="'+id+'" '+(s.ids.includes(id)?'checked':'')+'>'+profiles[id][0]+'</label>').join('')+'</div>':''}
 <p id="conditions"></p><div class="tablewrap" id="table"></div>`;
 $('variable').value=s.key;
 $('lab').oninput=e=>{if($('conditions')&&e.target.matches('input,select'))$('conditions').textContent='Параметры серии изменены. Нажмите «Рассчитать», чтобы обновить таблицу и график.'};
 $('variable').onchange=()=>{
  const k=$('variable').value,f=fields[k];
  $('start').value=f[2];$('end').value=f[3];$('step').value=+((f[3]-f[2])/15).toPrecision(4);
 };
 $('seriesRun').onclick=submitSeries;
}
function submitSeries(){
 const spec={key:$('variable').value,start:$('start').valueAsNumber,end:$('end').valueAsNumber,step:$('step').valueAsNumber,ids:page==='compare'?[...$('lab').querySelectorAll('input:checked')].map(i=>i.value):ids.slice()};
 if(!spec.ids.length)return toast('Выберите профиль');
 try{sweep(state.p,spec,page==='compare'?spec.ids:undefined)}
 catch(e){return toast(e.message)}
 state.specs[page]=spec;run();
}
function table(headers,body){
 $('table').innerHTML='<table><thead><tr>'+headers.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table>';
}
function renderRows(rows,x){
 $('conditions').textContent=rows.length+' расч. · '+conditions(state.p,x)+' · Без моделирования срыва';
 table(['Профиль',fields[x][5]+', '+fields[x][1],'F↓, Н','Fᴅ, Н','E','C↓','Cᴅ','Re','Ограничения'],rows.map(r=>'<tr><td>'+profiles[r.id][0]+'</td>'+[x,'down','drag','eff','cl','cd','re'].map(k=>'<td>'+fmt(r[k],k===x?9:k==='re'?0:5)+'</td>').join('')+'<td class="warntext" style="white-space:normal;min-width:170px;text-align:left">'+(r.note||'—')+'</td></tr>').join(''));
}
function renderExp(){
 const {p,points}=state;
 const rows=expRows(points,p,expX),r=calculate(p);
 const title=t=>profiles[t.p.id][0]+' · '+conditions(t.p);
 $('lab').innerHTML=`<div class="heading">${icon('flask')}Натурный эксперимент</div>
 <p>${profiles[p.id][0]} · ${conditions(p)}<br>Расчёт для этой точки · F↓ = ${fmt(r.down,5)} Н · Fᴅ = ${fmt(r.drag,5)} Н <span class="warntext">${r.note}</span></p>
 <form id="addReading" class="flex"><label>Прижим, Н<input type="number" id="reading0" step="any" min="-1000000000" max="1000000000" required></label>
 <label>Сопротивление, Н<input type="number" id="reading1" step="any" min="-1000000000" max="1000000000" required></label><button class="primary">+ Добавить замер</button>${undo?'<button type="button" id="undo">Вернуть удалённый</button>':''}</form>
 <div class="flex"><label>Ось X<select id="expX">${fieldOptions}</select></label>
 <select id="jump" style="max-width:45%" aria-label="Условия опыта"><option value="">Все точки · ${points.length}</option>${options(points.map((t,i)=>i),i=>title(points[i]))}</select></div>
 <p>Показаны совпадающие условия, кроме оси X. После ± указана стандартная ошибка среднего. Отклонение в % от расчёта.</p>
 <div id="table" class="tablewrap"></div>`;
 $('expX').value=expX;
 $('expX').onchange=()=>{expX=$('expX').value;renderExp()};
 $('jump').onchange=()=>{if($('jump').value!==''){state.p={...points[+$('jump').value].p};inputs();renderExp()}};
 $('addReading').onsubmit=e=>{
  e.preventDefault();stop();busy(false);
  let t=points.find(a=>match(a.p,p));
  if(!t){t={p:{...p},values:[]};points.push(t)}
  t.values.push([$('reading0').valueAsNumber,$('reading1').valueAsNumber]);undo=null;
  renderExp();$('reading0').focus();
 };
 if(undo)$('undo').onclick=()=>{state.points=undo;undo=null;renderExp()};
 if(!rows.length)$('table').innerHTML='<p style="padding:14px">Добавьте пару измерений для текущих условий. Повторные замеры объединяются в одну точку.</p>';
 else table([fields[expX][5]+', '+fields[expX][1],'n','Сила','Расчёт, Н','Опыт ± SE, Н','|Δ|, Н','δ, %','Замеры, Н',''],rows.flatMap((a,i)=>a.observed.map((s,j)=>
 '<tr><td>'+fmt(a[expX],9)+'</td><td>'+s.n+'</td><td>'+(j?'Fᴅ':'F↓')+'</td><td>'+fmt(j?a.drag:a.down,5)+'</td><td>'+fmt(s.mean,5)+' ± '+fmt(s.se,5)+'</td><td>'+fmt(s.delta,5)+'</td><td>'+fmt(s.relative,2)+'</td><td>'+a.values.map(v=>fmt(v[j],5)).join(' / ')+'</td><td>'+(j?'':'<button data-remove="'+i+'">Убрать последнюю пару</button>')+'</td></tr>')).join(''));
 $('table').onclick=e=>{
  const i=e.target.dataset.remove;if(i==null)return;
  undo=structuredClone(points);
  const a=points.findIndex(t=>match(t.p,rows[i]));
  points[a].values.pop();if(!points[a].values.length)points.splice(a,1);
  renderExp();
 };
 plot(rows,expX);persist();
}
function openPage(next){
 stop();page=next;
 choosePage();showProfile();
 const sim=page==='sim',exp=page==='exp',cmp=page==='compare';
 $('scene').hidden=$('results').hidden=$('axisBox').hidden=!sim;$('lab').hidden=sim;
 $('scene').classList.remove('big');
 $('plotName').textContent=sim?'Аэродинамика':exp?'Опыт и расчёт':cmp?'Профили':'Зависимость';
 $('metric').innerHTML=options(exp?['down','drag']:Object.keys(metrics).filter(k=>!cmp||k!=='both'),k=>metrics[k][0]);
 config=null;hits=[];$('chart').getContext('2d').clearRect(0,0,$('chart').width,$('chart').height);
 if(!sim&&!exp)labControls();
 scene?.play(sim&&playing);
 run();
}
function choosePage(){document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('selected',b.dataset.page===page))}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>openPage(b.dataset.page));
$('print').onclick=()=>{
 const p=state.p;
 $('dimensions').textContent=profiles[p.id][0]+' · хорда '+fmt(p.chord,6)+' м · размах '+fmt(p.span,6)+' м';
 $('platePrint').hidden=p.id!=='plate';$('printError').textContent='';$('printing').showModal();
};
$('closePrint').onclick=()=>$('printing').close();
$('exportPrint').onclick=()=>{
 const p=state.p;
 try{
  const data=stl(p,$('thick').valueAsNumber);
  download(new Blob([data],{type:'model/stl'}),p.id+'_'+p.chord*1000+'x'+p.span*1000+'mm.stl');
  $('printing').close();
 }catch(e){$('printError').textContent=e.message}
};
$('help').onclick=$('limits').onclick=()=>$('manual').showModal();
$('close').onclick=()=>$('manual').close();
$('save').onclick=()=>download(new Blob([serialize(state)],{type:'application/json'}),'проект.json');
$('open').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const file=$('file').files[0];if(!file)return;
 try{
  const loaded=readProject(await file.text());
  stop();state=loaded;committed=structuredClone(loaded);undo=null;inputs();expX=loaded.expX;openPage(loaded.page);toast('Проект загружен');
 }catch(e){toast('Не удалось загрузить проект. '+e.message)}
 $('file').value='';
};
$('csv').onclick=()=>csv(config.rows,'результаты');
$('png').onclick=()=>{
 const c=document.createElement('canvas');drawGraph(c,config,true);
 c.toBlob(blob=>download(blob,'график.png'));
};
expX=state.expX||expX;inputs();openPage(state.page||'sim');

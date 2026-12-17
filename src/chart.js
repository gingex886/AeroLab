'use strict';
const metrics={both:['Обе силы','Н'],down:['Прижимная сила','Н'],drag:['Сопротивление','Н'],eff:['Эффективность','1'],cl:['Коэф. прижима','1'],cd:['Коэф. сопротивления','1'],re:['Число Рейнольдса','1'],q:['Динамическое давление','Па'],area:['Площадь','м²']};
function fmt(v,n=3){
 if(v==null||!Number.isFinite(v))return '—';
 return (v!==0&&(Math.abs(v)<10**-n||Math.abs(v)>1e7))?v.toExponential(2).replace('.',','):v.toLocaleString('ru-RU',{maximumFractionDigits:n});
}
const red='#ff4154', gold='#ffb437', blue='#5bbcff';
function groups(rows,metric,page){
 const colors=[red,blue,gold,'#70e1ac','#c58cff'];
 const set=(name,key,data,col,obs=-1)=>({name,key,data,col,obs});
 if(page==='compare')return [...new Set(rows.map(r=>r.id))].map((id,i)=>set(profiles[id][0],metric,rows.filter(r=>r.id===id),colors[i]));
 if(page==='exp')return [set('Расчёт',metric,rows,blue),set('Опыт ± стандартная ошибка',metric,rows,red,metric==='down'?0:1)];
 return (metric==='both'?['down','drag']:[metric]).map(k=>set(metrics[k][0],k,rows,k==='drag'?gold:red));
}
function drawGraph(canvas,config,exporting=false){
 const {rows,x,metric,page,p}=config,g=canvas.getContext('2d');
 const w=exporting?1240:canvas.clientWidth,h=exporting?540:canvas.clientHeight,ratio=exporting?2:Math.min(devicePixelRatio,2);
 canvas.width=w*ratio;canvas.height=h*ratio;g.scale(ratio,ratio);
 g.fillStyle='#171a20';g.fillRect(0,0,w,h);
 const font=exporting?16:12;
 function label(s,u,v,c='#aab4c5',align='left',size=font){
  g.fillStyle=c;g.textAlign=align;g.font=size+'px Segoe UI, sans-serif';g.textBaseline='middle';g.fillText(s,u,v);
 }
 function line(x1,y1,x2,y2,c,t=1){
  g.strokeStyle=c;g.lineWidth=t;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
 }
 if(!rows.length){label('Нет точек для выбранных условий',w/2,h/2,'#acb8ca','center');return []}
 const series=groups(rows,metric,page),dual=metric==='both',axis=fields[x];
 const left=exporting?118:76,right=w-(dual?left:42),bottom=h-(exporting?126:39);
 let ly=exporting?28:14,lx=left;
 for(const s of series){
  const name=s.name+(s.obs>=0?'':' · '+metrics[s.key][1]);
  if(lx>left&&lx+name.length*font*.57+34>w){ly+=18;lx=left}
  line(lx,ly,lx+16,ly,s.col,2.4);label(name,lx+23,ly,'#dbe1ec');
  lx+=g.measureText(name).width+44;
 }
 const top=ly+(exporting?37:19);
 const xs=rows.map(r=>r[x]),min=Math.min(...xs),max=Math.max(...xs);
 const X=v=>min===max?(left+right)/2:left+(v-min)/(max-min)*(right-left);
 const value=(r,s)=>s.obs<0?r[s.key]:r.observed[s.obs].mean;
 const error=(r,s)=>s.obs<0?0:r.observed[s.obs].se||0;
 const ticks=bottom-top<95?3:5;
 const scales=(dual?series.map(s=>[s]):[series]).map(set=>{
  let low=0,high=0;
  for(const s of set)for(const r of s.data){
   const a=value(r,s),e=error(r,s);if(a===null)continue;
   low=Math.min(low,a-e);high=Math.max(high,a+e);
  }
  const step=(high-low||1)/ticks,pow=10**Math.floor(Math.log10(step));
  const unit=Math.ceil(step/pow*2)/2*pow;
  low=Math.floor(low/unit)*unit;
  const count=Math.max(ticks,Math.ceil((high-low)/unit));
  const Y=v=>bottom-(v-low)/(unit*count)*(bottom-top);
  return {low,unit,count,Y};
 });
 if(x==='angle'&&max>10&&max>min){
  const u=X(Math.max(min,10));
  g.fillStyle='#ffae4210';g.fillRect(u,top,right-u,bottom-top);
  if(right-u>126&&lx<right-88)label('Риск срыва',right-7,top-10,'#e1ae6c','right',11);
 }
 scales.forEach(({low,unit,count,Y},j)=>{
  for(let i=0;i<=count;i++){
   const v=low+i*unit,y=Y(v);
   if(!j)line(left,y,right,y,'#323742');
   label(fmt(Math.abs(v)<unit*1e-8?0:v,5),j?right+10:left-10,y,dual?series[j].col:'#acb5c5',j?'left':'right',font-1);
  }
  g.save();g.translate(j?w-14:14,(bottom+top)/2);g.rotate(-Math.PI/2);
  const title=dual?(j?'Fᴅ, Н':'F↓, Н'):metric==='both'?'Сила, Н':metrics[metric].join(', ');
  label(title,0,0,dual?series[j].col:'#bcc5d5','center',Math.min(font,(bottom-top+18)/title.length*1.72));g.restore();
 });
 const cap=Math.min(10,Math.max(1,Math.floor((right-left)/(x==='mu'?94:65))));
 const nt=min===max?0:([10,9,8,7,6,5,4,3,2].find(i=>i<=cap&&(max-min)%i===0)||cap);
 for(let i=0;i<=nt;i++){
  const v=min+(max-min)*i/(nt||1),u=X(v);
  line(u,top,u,bottom,'#2c313b');label(fmt(v,x==='mu'?9:Math.min(10,Math.max(3,Math.ceil(-Math.log10((max-min||1)/(nt||1)))+1))),u,bottom+13,'#abb4c4','center',font-1);
 }
 label(axis[0]+', '+axis[1],(left+right)/2,bottom+(exporting?50:30),'#ccd4df','center');
 const hit=new Map();
 if(page==='sim'){
  const pos=X(p[x]);g.setLineDash([4,4]);line(pos,top,pos,bottom,'#abb3c6');g.setLineDash([]);
 }
 for(const [j,s] of series.entries()){
  const {Y}=scales[dual?j:0];
  let prev;
  for(const r of s.data){
   const u=X(r[x]),v=value(r,s);
   if(v==null){prev=null;continue}
   const y=Y(v),e=error(r,s),mark=page==='sim'&&r[x]===p[x];
   if(prev)line(prev[0],prev[1],u,y,s.col,2.2);
   if(s.obs>=0&&e>0){
    line(u,Y(v-e),u,Y(v+e),s.col,1.8);
    for(const k of [-1,1])line(u-5,Y(v+k*e),u+5,Y(v+k*e),s.col,1.8);
   }
   if(s.data.length<=36||mark||s.obs>=0){
    g.beginPath();g.arc(u,y,mark?4.7:s.obs>=0?4:2.6,0,2*pi);g.fillStyle=s.col;g.fill();
    if(mark){g.lineWidth=1.5;g.strokeStyle='#fff';g.stroke()}
   }
   const point=hit.get(u)||{u,lines:[axis[0]+' '+fmt(r[x],8)+' '+axis[1]]};
   point.lines.push(s.name+'  '+fmt(v,5)+(e?' ± '+fmt(e,5):'')+' '+metrics[s.key][1]);hit.set(u,point);
   prev=[u,y];
  }
 }
 if(exporting){
  label((page==='compare'?'Сравнение профилей':profiles[p.id][0])+'   •   '+conditions(p,x),35,h-48,'#d9deeb');
  label(model+'   •   Без отрыва потока',35,h-21,'#b4bfce','left',14);
 }
 return [...hit.values()];
}

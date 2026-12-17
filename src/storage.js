'use strict';
function conditions(p,except){
 return Object.entries(fields).filter(([k])=>k!==except).map(([k,f])=>f[5]+' = '+fmt(p[k],9)+' '+f[1]).join('   ·   ');
}
function download(data,name){
 const link=document.createElement('a');link.download='AeroLab_'+name;
 link.href=URL.createObjectURL(data);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function csv(rows,name){
 const cols={id:'Профиль',...Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f[0]+', '+f[1]])),
 down:'Прижим, Н',drag:'Сопротивление, Н',cl:'Cdown, 1',cd:'CD, 1',eff:'E, 1',re:'Re, 1',q:'q, Па',area:'S, м²',ar:'Удлинение, 1',c2:'Cdown сечения, 1',cdi:'CD индуктивный, 1',cdf:'CD трения, 1',note:'Предупреждения'};
 const statKeys=['n','mean','sd','se','delta','relative'];
 const etc=rows[0].observed?['Прижим','Сопротивление'].flatMap(s=>['повторы, Н (через |)','n','среднее, Н','σ выборки, Н','ошибка среднего, Н','отклонение, Н','отклонение, %'].map(t=>s+' '+t)):[];
 const data=[[...Object.values(cols),...etc,'Модель','Ограничения']];
 for(const r of rows){
  const exp=r.observed?r.observed.flatMap((s,i)=>[r.values.map(v=>String(v[i]).replace('.',',')).join(' | '),...statKeys.map(k=>s[k])]):[];
  data.push([...Object.keys(cols).map(k=>k==='id'?profiles[r.id][0]:r[k]),...exp,model,'Нет отрыва, турбулентности и сопротивления формы']);
 }
 const quote=v=>'"'+(typeof v==='number'?String(v).replace('.',','):String(v??'').replaceAll('"','""'))+'"';
 download(new Blob(['\ufeff',data.map(row=>row.map(quote).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),name+'.csv');
}
const localKey='AeroLab2026.v1';
function serialize(s){return JSON.stringify({...s,version:1,model})}
function readProject(json){
 const raw=JSON.parse(json);
 if(raw.version!==1||raw.model!==model)throw Error('Другая версия проекта');
 const params=p=>check(Object.fromEntries(keys.map(k=>[k,p[k]])));
 const points=raw.points.map(t=>{
  if(!Array.isArray(t.values)||!t.values.length||!t.values.every(a=>Array.isArray(a)&&a.length===2&&a.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e9)))throw Error('Некорректные измерения');
  return {p:params(t.p),values:t.values};
 });
 const specs={};
 for(const page of ['study','compare']){
  const {key,start,end,step,ids}=raw.specs[page];
  if(!Object.hasOwn(fields,key)||!Array.isArray(ids)||!ids.length||ids.some(id=>!Object.hasOwn(profiles,id)))throw Error('Ошибка серии');
  specs[page]={key,start,end,step,ids};
  sweep(params(raw.p),specs[page],page==='compare'?ids:undefined);
 }
 const page=['sim','study','compare','exp'].includes(raw.page)?raw.page:'sim';
 const expX=Object.hasOwn(fields,raw.expX)?raw.expX:'angle';
 return {p:params(raw.p),points,specs,page,expX};
}
function saveLocal(s){
 try{localStorage.setItem(localKey,serialize(s));return 'Сохранено локально'}
 catch{return 'Сохраните проект в файл'}
}

'use strict';
const keys=['id',...Object.keys(fields)];
function match(a,b,except){return keys.every(k=>k===except||a[k]===b[k])}
function stats(values,predicted){
 const n=values.length,mean=values.reduce((s,v)=>s+v,0)/n;
 const sd=n>1?Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/(n-1)):null;
 const delta=Math.abs(mean-predicted);
 return {n,mean,sd,se:sd===null?null:sd/Math.sqrt(n),delta,relative:predicted===0?null:delta/Math.abs(predicted)*100};
}
function compare(p,r,values){
 if(!match(p,r))throw Error('Параметры опыта не совпадают с расчётом');
 return {...r,values,observed:['down','drag'].map((k,i)=>stats(values.map(v=>v[i]),r[k]))};
}
function expRows(points,p,x){
 return points.filter(t=>match(t.p,p,x)).map(t=>compare(t.p,calculate(t.p),t.values)).sort((a,b)=>a[x]-b[x]);
}
function sweep(p,{key,start,end,step},ids=[p.id]){
 const f=fields[key];
 if(!f||![start,end,step].every(Number.isFinite)||start<f[2]||end>f[3]||start>end||step<=0)throw Error('Проверьте диапазон и положительный шаг');
 const n=1+Math.floor((end-start)/step+1e-9);
 if(n*ids.length>2500)throw Error('Увеличьте шаг. Допускается до 2500 расчётов за серию');
 // Preserve exact user endpoints for matching experiment conditions.
 const values=seq(n,i=>{
  if(i===0)return start;
  const v=start+i*step;
  if(Math.abs(v-end)<=4*Number.EPSILON*Math.max(Math.abs(v),Math.abs(end)))return end;
  const rounded=+v.toPrecision(15);
  return Math.abs(v-rounded)<=Number.EPSILON*Math.abs(v)?rounded:v;
 });
 if(new Set(values).size<n)throw Error('Слишком малый шаг');
 return ids.flatMap(id=>values.map(v=>check({...p,id,[key]:Math.min(v,end)})));
}

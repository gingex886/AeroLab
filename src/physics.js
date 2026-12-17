'use strict';
const model='Квази-3D 1.0 • Хесс — Смит (160 панелей) / идеальная пластина + Прандтль (16 гармоник) + трение Блазиуса';
const cache=new Map();
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
// In-place Gaussian elimination, partial row pivoting, multiple RHS
function solve(A){
 const n=A.length, m=A[0].length;
 for(let j=0;j<n;j++){
  let h=j;
  for(let i=j+1;i<n;i++)if(Math.abs(A[i][j])>Math.abs(A[h][j]))h=i;
  [A[h],A[j]]=[A[j],A[h]];
  const r=A[j], d=r[j];
  if(Math.abs(d)<1e-13)throw Error('Вырожденная матрица');
  for(let k=j;k<m;k++)r[k]/=d;
  for(let i=0;i<n;i++)if(i!==j){
   const t=A[i], v=t[j];
   for(let k=j;k<m;k++)t[k]-=v*r[k];
  }
 }
 return A.map(row=>row.slice(n));
}
// Unit source panel. Integrate the logarithmic Green function analytically.
// Unit CCW vortex influence is the source vector rotated by 90 degrees.
function influence(s,x,y,self){
 if(self)return [s.ty/2,-s.tx/2];
 const X=x-s.x,Y=y-s.y, u=X*s.tx+Y*s.ty, v=Y*s.tx-X*s.ty;
 const l=Math.log(Math.max(1e-24,u*u+v*v)/Math.max(1e-24,(u-s.h)**2+v*v))/(4*pi);
 const a=Math.atan2(s.h*v,u*(u-s.h)+v*v)/(2*pi);
 return [s.tx*l-s.ty*a,s.ty*l+s.tx*a];
}
function basis(id,n=160){
 const key=id+':'+n;
 if(cache.has(key))return cache.get(key);
 const poly=outline(id,n);
 if(id==='plate')return {poly,len:2,lx:0,ly:-2*pi};
 const panels=seq(n,i=>{
  const [x,y]=poly[i],dx=poly[i+1][0]-x,dy=poly[i+1][1]-y,h=Math.hypot(dx,dy);
  return {x,y,h,tx:dx/h,ty:dy/h,cx:x+dx/2,cy:y+dy/2};
 });
 const A=seq(n+1,()=>new Float64Array(n+3));
 for(let i=0;i<n;i++){
  const p=panels[i], r=A[i], k=A[n], edge=i===0||i===n-1;
  for(let j=0;j<n;j++){
   const [u,v]=influence(panels[j],p.cx,p.cy,i===j);
   const norm=u*p.ty-v*p.tx,tan=u*p.tx+v*p.ty;
   r[j]=norm; r[n]-=tan;
   if(edge){k[j]+=tan;k[n]+=norm;}
  }
  r[n+1]=-p.ty;r[n+2]=p.tx;
  if(edge){k[n+1]-=p.tx;k[n+2]-=p.ty;}
 }
 const b=solve(A), len=panels.reduce((s,p)=>s+p.h,0);
 const result={poly,panels,b,len,lx:2*len*b[n][0],ly:2*len*b[n][1]};
 cache.set(key,result);
 return result;
}
function section(id,angle,n=160){
 const base=basis(id,n),a=angle*rad,U=Math.cos(a),V=-Math.sin(a);
 let cl=base.lx*U+base.ly*V;
 if(Math.abs(cl)<1e-10)cl=0;
 const {panels,b}=base;
 const strengths=b?.map(([x,y])=>x*U+y*V), vortex=strengths?.[n];
 function velocity(x,y,self=-1){
  if(!panels){
   const d=Math.max(1e-20,x*x+y*y), re=1-x/d, im=y/d, r=Math.hypot(re,im);
   return [U+V*(y<0?-1:1)*Math.sqrt(Math.max(0,(r-re)/2)),V*Math.sqrt(Math.max(0,(r+re)/2))];
  }
  let u=U,v=V;
  for(let i=0;i<n;i++){
   const [du,dv]=influence(panels[i],x,y,self===i);
   u+=du*strengths[i]-dv*vortex;
   v+=dv*strengths[i]+du*vortex;
  }
  return [u,v];
 }
 return {...base,cl,slope:Math.hypot(base.lx,base.ly),velocity,U,V};
}
// Rectangular untwisted wing, linear induced-angle response around the 2-D solution
function lifting(ar,slope,m=16){
 const A=seq(m,i=>{
  const t=(i+1)*pi/(2*m);
  return [...seq(m,j=>{const k=2*j+1;return Math.sin(k*t)*(4*ar/slope+k/Math.sin(t))}),1/slope];
 });
 const harmonics=solve(A).map(r=>r[0]);
 return {factor:pi*ar*harmonics[0],induced:pi*ar*harmonics.reduce((s,v,i)=>s+(2*i+1)*v*v,0)};
}
function loads(q,area,cl,cd){
 const down=q*area*cl, drag=q*area*cd;
 return {down,drag,eff:drag===0?null:down/drag};
}
function calculate(p,n=160,m=16){
 check(p);
 const {speed:v,chord:c,span:b,rho,mu,id,angle}=p;
 const area=b*c, ar=b/c, q=rho*v*v/2, re=rho*v*c/mu;
 const sec=section(id,angle,n),wing=lifting(ar,sec.slope,m);
 const c2=v?sec.cl:0, cl=c2*wing.factor, cdi=wing.induced*c2*c2;
 const cdf=re?sec.len*1.328/Math.sqrt(re):0,cd=cdf+cdi;
 const notes=[];
 if(!v)notes.push('Штиль. Коэффициенты условно приняты за 0');
 if(angle>10)notes.push('Большой угол. Возможен срыв, прогноз ненадёжен');
 if(ar<4)notes.push('Малое удлинение. Поправка на размах ненадёжна');
 if(re>5e5)notes.push('Возможен переход к турбулентному трению');
 if(v&&re<5e4)notes.push('Низкое Re. Велика роль вязкости и отрыва');
 else if(id==='0012'&&re>=5e4&&re<=1e5)notes.push('NACA 0012 при низком Re. Возможна нелинейность даже при малых углах');
 if(id==='plate'&&angle>0)notes.push('Острая кромка. Возможен ранний отрыв');
 return {...p,q,re,area,ar,c2,cl,cdi,cdf,cd,...loads(q,area,cl,cd),note:notes.join('. ')};
}

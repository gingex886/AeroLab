'use strict';
const profiles = {
 '0012':['NACA 0012','Симметричный профиль толщиной 12% хорды. При 0° силы давления по вертикали уравновешены.'],
 '0018':['NACA 0018','Симметричный профиль толщиной 18% хорды с более округлой передней кромкой.'],
 '2412':['NACA 2412','Перевёрнутый, прогиб 2% на 40% хорды. Толщина 12%, есть прижим при 0°.'],
 '4412':['NACA 4412','Перевёрнутый, прогиб 4% на 40% хорды. Толщина 12%, есть прижим при 0°.'],
 plate:['Плоская пластина','Идеальная пластина нулевой толщины. У острой передней кромки скорость в модели не ограничена.']
};
const defaults={id:'2412',angle:8,speed:20,span:0.8,chord:0.16,rho:1.225,mu:0.0000181};
const fields={
 angle:['Угол атаки','°',0,45,0.5,'α'],
 speed:['Скорость потока','м/с',0,30,0.5,'V'],
 span:['Размах','м',0.05,4,0.01,'b'],
 chord:['Длина хорды','м',0.02,1.2,0.005,'c'],
 rho:['Плотность воздуха','кг/м³',0.5,2,0.005,'ρ'],
 mu:['Динамическая вязкость','Па·с',0.00001,0.00003,0.0000001,'μ']
};
const pi=Math.PI, rad=pi/180;
function check(p){
 if(typeof p.id!=='string'||!Object.hasOwn(profiles,p.id)) throw Error('Неизвестный профиль');
 for(const [k,[name,,min,max]] of Object.entries(fields))
  if(!Number.isFinite(p[k])||p[k]<min||p[k]>max)throw Error(name+' вне диапазона');
 return p;
}
// x is a station on the chord. Thickness is measured normal to the mean line.
function surface(id,x,side){
 if(id==='plate'||x===0||x===1)return [x,0];
 const m=-Number(id[0])/100, p=Number(id[1])/10, t=Number(id.slice(2))/100;
 const a = m===0?0:m/(x<p?p*p:(1-p)**2);
 const yc=a*((x<p?0:1-2*p)+2*p*x-x*x), theta=Math.atan(2*a*(p-x));
 const h=side*5*t*(0.2969*Math.sqrt(x)-0.126*x-0.3516*x*x+0.2843*x**3-0.1036*x**4);
 return [x-h*Math.sin(theta),yc+h*Math.cos(theta)];
}
// Counterclockwise, trailing edge -> upper -> lower -> trailing edge
function outline(id,n=160){
 return Array.from({length:n+1},(_,i)=>surface(id,(1+Math.cos(2*pi*i/n))/2,i<=n/2?1:-1));
}
function inside(poly,x,y){
 let hit=false;
 for(let i=1;i<poly.length;i++){
  const [a,b]=poly[i-1],[c,d]=poly[i];
  if((b>y)!==(d>y)&&x<a+(y-b)*(c-a)/(d-b))hit=!hit;
 }
 return hit;
}

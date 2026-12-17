const fs=require('node:fs'),assert=require('node:assert/strict');
const run=new Function('assert',['geometry','physics','experiments','flow'].filter(f=>fs.existsSync('src/'+f+'.js')).map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+'\n'+test.toString()+'\ntest()');
run(assert);
function test(){
 let count=0;
 function close(x,y,tol=1e-10){assert.ok(Number.isFinite(x)&&Math.abs(x-y)<=tol,x+' != '+y);count++}
 for(const id of Object.keys(profiles)){
  const p={...defaults,id};
  const calm=calculate({...p,speed:0});
  close(calm.down,0);close(calm.drag,0);assert.equal(calm.eff,null);
  if(['0012','0018','plate'].includes(id))close(calculate({...p,angle:0}).down,0);
  else assert.ok(calculate({...p,angle:0}).down>0);
  const a=calculate(p,80),b=calculate(p),c=calculate(p,320),d=calculate(p,160,32);
  console.log(id,'Cdown (80/160/320)',...[a,b,c].map(r=>r.cl.toFixed(7)),'CD',...[a,b,c].map(r=>r.cd.toFixed(7)));
  close(b.cl/c.cl,1,.003);close(b.cd/c.cd,1,.005);close(b.cd/d.cd,1,.0002);
  for(let angle=0;angle<=45;angle++)for(const speed of [0,.1,15,30])for(const span of [.05,.8,4]){
   const r=calculate({...p,angle,speed,span});
   assert.ok(r.drag>=0&&r.down>=0&&Object.values(r).every(v=>typeof v!=='number'||Number.isFinite(v)));
   count++;
  }
  const s=section(id,p.angle);
  if(id==='plate'){close(s.cl,2*pi*Math.sin(p.angle*rad));close(s.velocity(.3,0)[1],0);continue}
  let fx=0,fy=0;
  s.panels.forEach((f,i)=>{
   const [u,v]=s.velocity(f.cx,f.cy,i);
   close(u*f.ty-v*f.tx,0,1e-9);
   const cp=1-u*u-v*v;
   fx-=cp*f.ty*f.h;fy+=cp*f.tx*f.h;
  });
  close(-(fy*s.U-fx*s.V)/s.cl,1,.01);
  const top=surface(id,.4,1),bottom=surface(id,.4,-1);
  close((top[1]+bottom[1])/2,-Number(id[0])/100);
  close(Math.hypot(...surface(id,.3,1).map((x,i)=>x-surface(id,.3,-1)[i])),Number(id.slice(2))/100,.0002);
  assert.deepEqual(s.poly[0],s.poly.at(-1));
 }
 const p=calculate(defaults);
 close(p.q,245);close(p.area,.128);close(p.re,1.225*20*.16/1.81e-5,1e-8);
 const f=loads(4*p.q,p.area,p.cl,p.cd);
 close(f.down,4*p.down);close(f.drag,4*p.drag);
 assert.equal(loads(1,1,1,0).eff,null);
 assert.throws(()=>calculate({...defaults,speed:-1}));
 console.log('NASA TM-4074, Table I, Re=2000000; angle, CL exp, CL calc, relative %');
 for(const [angle,cl] of [[0,0],[1.85,.194],[4.25,.445],[6.05,.625],[8.15,.855],[16.25,.753]]){
  const v=section('0012',angle).cl;
  console.log(angle,cl,v.toFixed(5),cl?((v/cl-1)*100).toFixed(2):'—');
 }
 if(typeof stats==='function'){
  const r=stats([1,2,3],0);
  close(r.mean,2);close(r.sd,1);close(r.se,1/Math.sqrt(3));close(r.delta,2);assert.equal(r.relative,null);
  assert.equal(stats([0],1).sd,null);
  assert.throws(()=>compare({...defaults,angle:7},p,[[1,1]]));
  const arr=sweep(defaults,{key:'angle',start:0,end:30,step:2});
  assert.equal(arr.length,16);
  assert.ok(arr.every((v,i)=>match(v,defaults,'angle')&&v.angle===2*i));
  assert.throws(()=>sweep(defaults,{key:'angle',start:0,end:45,step:0}));
  assert.throws(()=>sweep(defaults,{key:'angle',start:0,end:45,step:.0001}));
 }
 if(typeof makeFlow==='function'){
  for(const [r,f] of [[0,1],[Math.sqrt(.5),.75],[1,.5],[Math.sqrt(1.5),.25],[Math.sqrt(2),0],[2,0]]){
   close(mapFraction('pressure',r),f);
   close(mapFraction('speed',r),r/2);
  }
  assert.equal(sweep(defaults,{key:'span',start:.1,end:.5,step:.1})[2].span,.3);
  assert.match(calculate({...defaults,id:'0012',speed:7}).note,/нелинейность/);
  const exact=0.123456789012345;
  assert.equal(sweep(defaults,{key:'span',start:exact,end:exact,step:.01})[0].span,exact);
  // One harmonic at midspan has a closed form. Induced drag cannot beat elliptic loading.
  const ar=5,a0=2*pi,single=lifting(ar,a0,1);
  close(single.factor,pi*ar/(4*ar+a0));
  close(single.induced,single.factor**2/(pi*ar));
  for(const ar of [1,4,5,10,20,50]){
   const wing=lifting(ar,a0);
   assert.ok(wing.induced>=wing.factor**2/(pi*ar));
  }
  const plate=calculate({...defaults,id:'plate',angle:0});
  close(plate.cdf,2*1.328/Math.sqrt(plate.re));
  close(plate.cdi,0);
  const fast=calculate({...defaults,id:'plate',angle:0,speed:30});
  close(fast.drag/plate.drag,1.5**1.5);
  close(stats([1,3],4).relative,50);
  const flow=makeFlow(p);
  assert.ok(flow.paths.length>8);
  for(const path of flow.paths)for(const v of path)assert.ok(Number.isFinite(v));
  assert.equal(makeFlow({...p,speed:0}).paths.length,0);
  for(const id of Object.keys(profiles)){
   for(const angle of [0,10,45]){
    const f=makeFlow({...p,id,angle});
    assert.ok([...f.grid,...f.skin,...f.paths.flatMap(a=>Array.from(a))].every(Number.isFinite));
    for(const a of f.paths)for(let k=7;k<a.length;k+=4)assert.ok(a[k]>a[k-4]);
   }
  }
 }
 console.log('OK',count,'основных проверок + дополнительные утверждения');
}


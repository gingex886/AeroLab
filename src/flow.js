'use strict';
// Normalized legend coordinate. Speed spans [0,2V], pressure [-q,+q].
function mapFraction(mode,r){
 const cp=1-r*r;
 return Math.min(1,Math.max(0,mode==='speed'?r/2:(cp+1)/2));
}
// x and y in chord units, origin at midchord. Pure section flow at geometric incidence.
function makeFlow(p){
 const s=section(p.id,p.angle), {U,V,poly}=s;
 function sample(x,y){
  const a=.5+U*x-V*y,b=V*x+U*y;
  if(a>-.01&&a<1.01&&Math.abs(b)<.2&&inside(poly,a,b))return null;
  const [u,v]=s.velocity(a,b);
  return [U*u+V*v,U*v-V*u,Math.hypot(u,v)];
 }
 const paths=[];
 if(p.speed){
  // Midpoint integration in arc length. w = travel time in units of c/V.
  for(let i=-9;i<=9;i++){
   let x=-6,y=i*.148-.02,t=0;
   const path=[];
   for(let j=0;j<390&&x<6&&Math.abs(y)<2.6;j++){
    const a=sample(x,y);
    if(!a||a[2]<.005)break;
    path.push(x,y,a[2],t);
    const h=Math.abs(x)<.68&&Math.abs(y)<.6?.009:Math.abs(x)<1.4?.046:.14;
    const k=h/(2*a[2]),b=sample(x+k*a[0],y+k*a[1]);
    if(!b||b[2]<.005)break;
    const dx=h*b[0]/b[2],dy=h*b[1]/b[2];
    if(p.id==='plate'&&Math.abs(x*U-y*V)<.5&&(x*V+y*U)*((x+dx)*V+(y+dy)*U)<0)break;
    x+=dx;y+=dy;t+=h/b[2];
   }
   if(path.length>4)paths.push(new Float32Array(path));
  }
 }
 const w=181,h=95,grid=new Float32Array(w*h);
 if(p.speed)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const a=sample(4*(x/(w-1)-.5),2*(y/(h-1)-.5));
  grid[y*w+x]=a?a[2]:-1;
 }
 const skin=seq(poly.length-1,i=>{
  if(!p.speed)return 0;
  const f=s.panels?.[i];
  return Math.hypot(...(f?s.velocity(f.cx,f.cy,i):s.velocity((poly[i][0]+poly[i+1][0])/2,i<80?1e-8:-1e-8)));
 });
 return {paths,grid,w,h,skin};
}

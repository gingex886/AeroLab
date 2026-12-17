'use strict';
function tunnel(canvas){
 const T=THREE, V=T.Vector3, scene=new T.Scene(), camera=new T.OrthographicCamera(-4,4,3,-3,.01,2000);
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));
 const rig=new T.Group(),air=new T.Group(),body=new T.Group(),forces=new T.Group(),frame=new T.Group();
 scene.add(rig);rig.add(air,body,forces,frame);
 const switches={lines:true,particles:true,arrows:false,forces:true,grid:true};
 let p,flow,mode='flow',yaw=-.88,pitch=.445,zoom=1,playing=true,dirty=true,time=0,last=0;
 let dots,tracks=[],lines,arrows,cut,labels=[],ar=5;
 function clear(group){
  group.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});
  group.clear();
 }
 function buffer(pos,colors){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
 }
 function redraw(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
  const a=w/h, half=Math.max(1.7,(ar*Math.abs(Math.sin(yaw))+.9)*.665/a,(ar*Math.abs(Math.cos(yaw)*Math.sin(pitch))+1.2)*.71)/zoom;
  camera.left=-half*a;camera.right=half*a;camera.top=half;camera.bottom=-half;
  camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(400);
  camera.lookAt(0,0,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  labels.forEach(([el,v])=>{
   const t=v.clone().project(camera);
   el.style.left=(t.x+1)*w/2+'px';el.style.top=(1-t.y)*h/2+'px';
   el.hidden=!switches.forces||Math.abs(t.x)>.95||Math.abs(t.y)>.94;
  });
  dirty=true;
 }
 function grid(){
  clear(frame);
  const size=Math.max(6,ar*1.6),height=Math.max(1.6,ar*.34),step=Math.max(.4,ar/12);
  const pos=[],colors=[];
  function segment(a,b,light){
   pos.push(...a,...b);
   for(const v of [a,b]){
    const f=Math.max(.01,1-Math.hypot(v[0],v[2])/(size*1.08));
    colors.push(.058*f*light,.112*f*light,.178*f*light);
   }
  }
  for(let i=-16;i<=16;i++)for(let j=-16;j<16;j++){
   const k=i*step,l=j*step,t=l+step,r=i%4?.38:1;
   segment([k,-height,l],[k,-height,t],r);
   segment([l,-height,k],[t,-height,k],r);
  }
  const wall=ar*.5+.7;
  for(let i=-16;i<=16;i++){
   const x=i*step;
   segment([x,-height,-wall],[x,height,-wall],.19);
   if(Math.abs(x)<=height)for(let j=-16;j<16;j++)segment([j*step,x,-wall],[(j+1)*step,x,-wall],.2);
  }
  for(const z of [-wall,wall])for(const y of [-height,height])segment([-size*.72,y,z],[size*.72,y,z],2);
  frame.add(new T.LineSegments(buffer(pos,colors),new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.46,depthWrite:false})));
 }
 const palette=['#2735ae','#0689ea','#19d9d3','#e6e858','#ff4c29'].map(c=>new T.Color(c));
 function color(r){
  const x=4*mapFraction(mode,r),i=Math.min(3,Math.floor(x));
  return palette[i].clone().lerp(palette[i+1],x-i);
 }
 function wing(){
  clear(body);
  const poly=outline(p.id),pos=[],colors=[],half=ar/2;
  const zs=[-1,-.988,-.946,-.938,-.926,-.922,-.91,0,.91,.922,.926,.938,.946,.988,1];
  function shade(i,z,side){
   if(mode!=='flow'&&flow)return p.speed?color(flow.skin[side]):new T.Color('#667383');
   const [x,y]=poly[i], u=Math.abs(z);
   const v=side<80?.69+.25*Math.exp(-((x-.15)**2)/.013)+.17*Math.exp(-((x-.93)**2)/.002)-.43*Math.exp(-x/.022)-.23*x:.28+.25*x;
   const c=u>.988?'#4c5462':u>.946?'#ff2637':u>.938?'#3e424b':u>.926?'#eb1027':u>.922?'#f8f8ff':u>.91?'#454954':'#eef5ff';
   return new T.Color(c).multiplyScalar(Math.max(.04,v*(.94-.17*z)+.075*Math.sin(z*4))**1.9);
  }
  for(let i=0;i<160;i++)for(let j=1;j<zs.length;j++){
   const z=(zs[j-1]+zs[j])/2;
   for(const [a,b] of [[i,j-1],[i+1,j-1],[i+1,j],[i,j-1],[i+1,j],[i,j]]){
    pos.push(poly[a][0]-.5,poly[a][1],zs[b]*half);
    colors.push(...shade(a,z,i).toArray());
   }
  }
  body.add(new T.Mesh(buffer(pos,colors),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  if(p.id!=='plate')for(const sign of [-1,1]){
   const pts=poly.map(([x,y])=>new T.Vector2(x-.5,y));
   const cap=new T.Mesh(new T.ShapeGeometry(new T.Shape(pts)),new T.MeshBasicMaterial({color:0x434d5b,side:T.DoubleSide}));
   cap.position.z=sign*half;body.add(cap);
   body.add(new T.Line(buffer(pts.flatMap(t=>[t.x,t.y,sign*(half+.0004)])),new T.LineBasicMaterial({color:0xc2c9d2})));
  }
  body.rotation.z=p.angle*rad;
 }
 function makeForces(){
  clear(forces);labels=[];
  for(const [k,d,v,c] of [['down',new V(0,-1,0),p.down,0xff3549],['drag',new V(1,0,0),p.drag,0xffb438]]){
   const el=document.getElementById(k+'Label');el.hidden=true;
   if(!v)continue;
   const offset=k==='drag'?.48:0;
   const l=offset+.56+.43*Math.sqrt(v/Math.max(p.down,p.drag));
   const base=new V(0,0,0);
   const shaft=new T.Mesh(new T.CylinderGeometry(.017,.017,l-.16-offset,12),new T.MeshBasicMaterial({color:c}));
   shaft.position.copy(d).multiplyScalar((l+offset-.16)/2);
   const tip=new T.Mesh(new T.ConeGeometry(.084,.19,16),shaft.material);
   tip.position.copy(d).multiplyScalar(l-.085);
   for(const o of [shaft,tip]){o.quaternion.setFromUnitVectors(new V(0,1,0),d);o.material.depthTest=false;o.material.transparent=true;o.renderOrder=5;forces.add(o)}
   labels.push([el,base.addScaledVector(d,l+.16)]);
  }
 }
 function makeAir(){
  clear(air);tracks=[];dots=null;cut=null;
  if(!flow||!p.speed)return;
  const pos=[],colors=[],dirs=[],marker=[],hues=[];
  const bands=Math.min(9,Math.max(3,2*Math.round(ar/2)+1));
  flow.paths.forEach((path,i)=>{
   for(let j=0;j<bands;j++){
    if(j!==Math.floor(bands/2)&&(i+2*j)%4!==0)continue;
    const z=ar*.48*(2*j/(bands-1)-1),bright=j===Math.floor(bands/2);
    let next=-4+(j%3)*.65;
    for(let k=0;k<path.length-4;k+=4){
     const x=path[k],y=path[k+1],r=path[k+2];
     pos.push(x,y,z,path[k+4],path[k+5],z);
     const c=mode==='flow'?new T.Color(bright?0x61d6ff:0x2599eb):color(r);
     if(mode==='flow')c.multiplyScalar(Math.max(.02,(1-Math.pow(Math.abs(x)/6,2))*(bright?.85:.52)));
     colors.push(...c.toArray(),...(mode==='flow'?c:color(path[k+6])).toArray());
     if(x>=next&&(bright?i%2===0:i%4===0)){
      next=x+1.4;
      const dx=path[k+4]-x,dy=path[k+5]-y,f=.105/Math.hypot(dx,dy);
      for(const sign of [-.42,.42])dirs.push(x,y,z,x-f*(dx+sign*dy),y-f*(dy-sign*dx),z);
     }
    }
    const duration=path.at(-1),count=Math.ceil(duration*1.05);
    for(let t=0;t<count;t++){
     tracks.push({path,z,phase:duration*(t+((i*.322+j*.791)%1))/count,duration,k:0});
     marker.push(0,0,0);hues.push(...new T.Color(bright?0xe1fbff:0x8ddaff).toArray());
    }
   }
  });
  lines=new T.LineSegments(buffer(pos,colors),new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:mode==='flow'?.68:.6,depthWrite:false}));
  arrows=new T.LineSegments(buffer(dirs),new T.LineBasicMaterial({color:0xbfeeff,transparent:true,opacity:.94}));
  dots=new T.Points(buffer(marker,hues),new T.PointsMaterial({vertexColors:true,size:2.65,sizeAttenuation:false,transparent:true,opacity:.96,depthWrite:false}));
  dots.frustumCulled=false;air.add(lines,arrows,dots);
  if(mode!=='flow'){
   const {w,h,grid}=flow, data=new Uint8Array(w*h*4);
   grid.forEach((r,i)=>{
    const c=color(r).convertLinearToSRGB();
    data.set([c.r*255,c.g*255,c.b*255,r<0?0:255],4*i);
   });
   const map=new T.DataTexture(data,w,h);
   map.magFilter=T.LinearFilter;map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
   cut=new T.Mesh(new T.PlaneGeometry(4,2),new T.MeshBasicMaterial({map,side:T.DoubleSide,transparent:true,opacity:1,depthWrite:false}));
   cut.renderOrder=-2;air.add(cut);
  }
  move();
 }
 function move(){
  if(!dots)return;
  const b=dots.geometry.attributes.position;
  tracks.forEach((t,i)=>{
   const a=t.path,u=(time+t.phase)%t.duration;
   let k=t.k;if(a[k+3]>u)k=0;
   while(k<a.length-8&&a[k+7]<u)k+=4;
   const r=(u-a[k+3])/(a[k+7]-a[k+3]);
   b.setXYZ(i,a[k]+r*(a[k+4]-a[k]),a[k+1]+r*(a[k+5]-a[k+1]),t.z);t.k=k;
  });
  b.needsUpdate=true;
 }
 function visible(){
  frame.visible=switches.grid;forces.visible=switches.forces;
  if(dots){lines.visible=switches.lines;dots.visible=switches.particles;arrows.visible=switches.arrows}
  redraw();
 }
 function update(data,f){
  p=data;flow=f;ar=p.span/p.chord;
  grid();wing();makeAir();makeForces();visible();
 }
 function tick(t){
  requestAnimationFrame(tick);
  if(playing&&dots&&dots.visible&&t-last>=16){
   time+=Math.min(.08,(t-last)/1000)*p.speed/p.chord/70;move();dirty=true;
  }
  last=t-last>=16?t:last;
  if(dirty){renderer.render(scene,camera);dirty=false}
 }
 requestAnimationFrame(tick);
 let cursor;
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);cursor=[e.clientX,e.clientY]};
 canvas.onlostpointercapture=()=>cursor=null;
 canvas.onpointermove=e=>{
  if(!cursor)return;
  yaw-=(e.clientX-cursor[0])*.009;pitch=Math.max(-1.5699,Math.min(1.5699,pitch+(e.clientY-cursor[1])*.008));
  cursor=[e.clientX,e.clientY];redraw();document.querySelectorAll('[data-view]').forEach(x=>x.classList.remove('active'));
 };
 function scale(v){zoom=Math.max(.2,Math.min(80,zoom*v));redraw()}
 canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001))};
 new ResizeObserver(redraw).observe(canvas);
 return {update,scale,switches,visible,
  play(v){playing=v;last=performance.now()},
  preview(v){body.rotation.z=v.angle*rad;air.visible=forces.visible=false;labels.forEach(([el])=>el.hidden=true);dirty=true},
  restore(){air.visible=true;visible()},
  mode(v){mode=v;if(p)update(p,flow)},
  view(v){[yaw,pitch]=({iso:[-.88,.445],side:[0,0],front:[-pi/2,0],top:[0,pi/2-.0001]})[v];zoom=1;redraw()}
 };
}

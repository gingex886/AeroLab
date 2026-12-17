'use strict';
// Binary STL. Convert SI to slicer millimetres only here. Z is spanwise.
function stl(p,plateThickness=0){
 check(p);
 const plate=p.id==='plate';
 if(plate&&(!Number.isFinite(plateThickness)||plateThickness<=0||plateThickness>=p.chord))throw Error('Для печати нужна толщина больше нуля и меньше хорды');
 const pts=plate?[[0,0],[p.chord,0],[p.chord,plateThickness],[0,plateThickness]]:
  outline(p.id).slice(0,-1).map(a=>a.map(x=>p.chord*x));
 const rim=pts.map(([x,y])=>new THREE.Vector2(x*1000,y*1000));
 const caps=THREE.ShapeUtils.triangulateShape(rim,[]);
 if(caps.length!==rim.length-2)throw Error('Не удалось замкнуть поверхность');
 const lower=rim.map(v=>new THREE.Vector3(v.x,v.y,0));
 const upper=lower.map(v=>new THREE.Vector3(v.x,v.y,1000*p.span));
 const faces=[];
 for(let i=0;i<rim.length;i++){
  const j=(i+1)%rim.length;
  faces.push([lower[i],lower[j],upper[j]],[lower[i],upper[j],upper[i]]);
 }
 for(let [a,b,c] of caps){
  if(new THREE.Triangle(upper[a],upper[b],upper[c]).getNormal(new THREE.Vector3()).z<0)[b,c]=[c,b];
  faces.push([lower[a],lower[c],lower[b]],[upper[a],upper[b],upper[c]]);
 }
 const buffer=new ArrayBuffer(84+50*faces.length),file=new DataView(buffer);
 new Uint8Array(buffer).set(new TextEncoder().encode('AeroLab '+p.id+' mm, chord X, span Z'));
 file.setUint32(80,faces.length,true);
 let offset=84;
 for(const f of faces){
  const normal=new THREE.Triangle(...f).getNormal(new THREE.Vector3());
  for(const vector of [normal,...f])for(const x of vector.toArray()){
   file.setFloat32(offset,x,true);offset+=4;
  }
  offset+=2;
 }
 return buffer;
}

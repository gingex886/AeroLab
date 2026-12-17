const assert=require('node:assert/strict'),fs=require('node:fs');
const THREE=require('../vendor/three.min.js');
const run=new Function('THREE','assert',['geometry','print'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+'\n'+test.toString()+'\ntest()');
run(THREE,assert);
function test(){
 for(const id of Object.keys(profiles)){
  const file=new DataView(stl({...defaults,id},.002)),n=file.getUint32(80,true);
  const edges=new Map();
  let volume=0;
  for(let i=0;i<n;i++){
   const [normal,a,b,c]=[0,1,2,3].map(j=>new THREE.Vector3(...[0,1,2].map(k=>file.getFloat32(84+50*i+12*j+k*4,true))));

   assert.ok(new THREE.Triangle(a,b,c).getNormal(new THREE.Vector3()).dot(normal)>.999);
   volume+=a.dot(b.clone().cross(c))/6;
   for(const [x,y] of [[a,b],[b,c],[c,a]]){
    const key=x.toArray()+'>'+y.toArray();
    assert.ok(!edges.has(key));edges.set(key,1);
   }
  }
  for(const key of edges.keys())assert.ok(edges.has(key.split('>').reverse().join('>')));
  assert.ok(volume>0);
  console.log(id,n,'треугольников, поверхность замкнута, объём',Math.round(volume),'мм³');
 }
}

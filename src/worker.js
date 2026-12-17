onmessage=({data:{p,series,scene}})=>{
 try{
  const result=calculate(p);
  postMessage({progress:10});
  const rows=series.map((v,i)=>{
   if(i%20===0)postMessage({progress:10+Math.round((scene?30:87)*i/series.length)});
   return calculate(v);
  });
  const flow=scene?makeFlow(p):null;
  postMessage({result,flow,rows});
 }catch(e){postMessage({error:e.message})}
};

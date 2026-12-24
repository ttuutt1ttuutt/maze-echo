// Two clinical wings flank a continuous spine. Each suite has a second
// doorway onto a transverse hall, so either route can break a pursuit.
export function hospital(n,code){
 const walls=new Set(),shafts=new Set(),eastLadders=new Set(),rooms=[],obstacles=[]
 const rand=randomizer(code+'#wards'),mid=Math.floor(n/2)
 const edge=(x,y,k,z)=>[x+(k===1),y+(k===2),k%2,z].join()
 const pick=(a,b)=>a+Math.floor(rand()*(b-a+1))
 for(let z=0;z<n;z++){
  for(let i=0;i<n;i++){
   walls.add(edge(i,0,0,z));walls.add(edge(i,n-1,2,z))
   walls.add(edge(0,i,3,z));walls.add(edge(n-1,i,1,z))
  }
  const bands=[]
  for(let y=0;y<n-1;){
   let bottom=Math.min(n-1,y+pick(1,n>=8?3:1))
   if(n-bottom===3)bottom++
   bands.push([y,bottom]);y=bottom+2
  }
  const names=z===0?['TRIAGE','ICU','RECEPTION','WARD 01','PHARMACY','STORAGE']:
   ['WARD '+String(z+1).padStart(2,'0'),z%2?'ICU':'MORGUE',z%2?'THEATRE':'STORAGE','ISOLATION','RECOVERY','SUPPLY']
  for(const [top,bottom] of bands)for(const right of [false,true]){
   const a=right?mid+1:0,b=right?n-1:mid-1
   const door=pick(top,bottom),hall=top===0?2:0
   const other=right?pick(b-1,b):pick(a,a+1)
   for(let y=top;y<=bottom;y++)if(y!==door)walls.add(edge(right?a:b,y,right?3:1,z))
   for(let x=a;x<=b;x++){
    if(top&&!(hall===0&&x===other))walls.add(edge(x,top,0,z))
    if(bottom<n-1&&!(hall===2&&x===other))walls.add(edge(x,bottom,2,z))
   }
   // Long wards have a central partition with a door into the outer bay.
   if(b-a>=3||b-a===2&&rand()<.55){
    const split=pick(a+1,b-1),gap=pick(top,bottom)
    for(let y=top;y<=bottom;y++)if(y!==gap)walls.add(edge(split,y,1,z))
    if(b-a>=6&&split-a>=3){
     const second=pick(a,split-2),opening=pick(top,bottom)
     for(let y=top;y<=bottom;y++)if(y!==opening)walls.add(edge(second,y,1,z))
    }
   }
   rooms.push({name:names.shift()||'WARD '+(rooms.length+1),z,x:(a+b+1)/2,y:top+1,top,bottom,a,b,wall:right?a:b+1,signY:door===top?bottom:top,right})
  }
  if(z<n-1)for(const x of [0,n-1]){
   const y=(z%2===0)===(x===0)?0:n-1,t=x+y*n+z*n*n
   shafts.add(t);if(x)eastLadders.add(t)
  }
 }
 function clearAt(x,y,z,radius=.185,ignore=null){
  const l=Math.floor(x-radius),r=Math.floor(x+radius),a=Math.floor(y-radius),b=Math.floor(y+radius)
  if(l<0||a<0||r>=n||b>=n||z<0||z>=n)return false
  if(l!==r)for(let j=a;j<=b;j++)if(walls.has(edge(l,j,1,z)))return false
  if(a!==b)for(let i=l;i<=r;i++)if(walls.has(edge(i,a,2,z)))return false
  for(const o of obstacles[z]||[]){
   if(o!==ignore&&Math.abs(x-o.x)<o.w/2+radius&&Math.abs(y-o.y)<o.d/2+radius)return false
  }
  return true
 }
 return {walls,shafts,eastLadders,edge,rooms,obstacles,clearAt,px:mid+.5,py:n-.5}
}

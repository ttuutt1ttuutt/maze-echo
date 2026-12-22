function randomizer(code){
 let state=1
 for(const ch of code)state=(Math.imul(state,31)+ch.charCodeAt(0))>>>0
 return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
}
const dirs=[[0,-1],[1,0],[0,1],[-1,0]]
// Classic and hospital share one topology and collision model.
function mazeLayout(n,levels,code,treasureMode){
 let sheet=0,walls,px,py
 const shafts=new Set(),tileAt=(x,y,z)=>x+n*y+n*n*z
 const atPlayer=()=>tileAt(Math.floor(px),Math.floor(py),0)
 function edge(i,j,k,z=sheet){
  const key=[i+(k===1),j+(k===2),k%2].join()
  return levels===1?key:key+','+z
 }
 const inside=(i,j)=>i>=0&&j>=0&&i<n&&j<n
 const eastLadders=new Set()
 function placeLadders(code,divider){
  eastLadders.clear()
  const random=randomizer(code+'#ladders')
  for(let z=0;z<levels-1;z++){
   const count=treasureMode?2+Math.floor(random()*3):2
   const pool=[],chosen=[]
   for(let x=0;x<n;x++)for(let y=0;y<n;y++){
    const tile=tileAt(x,y,z)
    if(shafts.has(tile-n*n)||tile===atPlayer())continue
    const solid=k=>walls.has(edge(x,y,k,z))&&walls.has(edge(x,y,k,z+1))
    if(solid(3)||solid(1))pool.push({tile,x,y,east:!solid(3),noise:random()})
   }
   for(let i=0;i<count;i++){
    let best,score=-1
    for(const cell of pool){
     if(chosen.includes(cell)||i===0&&cell.x>=divider||i===1&&cell.x<divider)continue
     const gap=chosen.length?Math.min(...chosen.map(c=>Math.hypot(cell.x-c.x,cell.y-c.y))):0
     const value=gap+cell.noise*n*.25
     if(value>score){best=cell;score=value}
    }
    chosen.push(best)
    shafts.add(best.tile)
    if(best.east)eastLadders.add(best.tile)
   }
  }
 }
 walls=new Set()
 const x=Math.floor((n-1)/2),y=n-1
 px=x+.5;py=y+.5
 let random
 for(let z=0;z<levels;z++){
  random=randomizer(z?code+'#'+z:code)
  sheet=z
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)
   for(let k=0;k<4;k++)walls.add(edge(i,j,k))
  // Alternating floors have two components. Each has a ladder into
  // an adjacent connected floor, so the whole cube remains traversable.
  const split=levels>1&&z%2===0
  const stack=[[x,y]], carved=new Set([x+y*n])
  while(carved.size<n*n){
   if(!stack.length){stack.push([0,0]);carved.add(0)}
   const [i,j]=stack.at(-1)
   const options=[0,1,2,3].filter(k=>{
    const a=i+dirs[k][0],b=j+dirs[k][1]
    if(split&&(a<x)!==(i<x))return false
    return inside(a,b)&&!carved.has(a+b*n)
   })
   if(!options.length){stack.pop();continue}
   const k=carved.size<=3?0:options[Math.floor(random()*options.length)]
   walls.delete(edge(i,j,k))
   const a=i+dirs[k][0],b=j+dirs[k][1]
   stack.push([a,b]);carved.add(a+b*n)
  }
  // Guarantee a horizontal cycle, even on a separated landing.
  if(levels>1)for(let offset=0;offset<2;offset++){
   walls.delete(edge(offset,0,2))
   walls.delete(edge(0,offset,1))
  }
 }
 if(levels>1)placeLadders(code,x)
 function clearAt(x,y,z=0){
  const r=levels>1 ? .185 : .17,left=Math.floor(x-r),right=Math.floor(x+r)
  const top=Math.floor(y-r),bottom=Math.floor(y+r)
  if(left!==right)for(let j=top;j<=bottom;j++)if(walls.has(edge(left,j,1,z)))return false
  if(top!==bottom)for(let i=left;i<=right;i++)if(walls.has(edge(i,top,2,z)))return false
  return true
 }
 return {walls,shafts,eastLadders,random,clearAt,edge,px,py}
}

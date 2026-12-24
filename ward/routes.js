// Static geometry is regenerated from the room seed. Only latch times,
// stock and ongoing traversal are replicated by the host.
export function routes(maze,n,code,occupied,items,center,gap,distances){
 const rand=randomizer(code+'#routes'),area=n*n,fixtures=[],cuts=new Map()
 const shuffled=list=>list.map(t=>[rand(),t]).sort((a,b)=>a[0]-b[0]).map(v=>v[1])
 const cells=shuffled(Array.from({length:area*n},(_,i)=>i))
 const free=t=>!occupied.has(t)
 const outside=t=>t%n===0||t%n===n-1
 const wall=(t,kind)=>{
  const c=center(t),dx=t%n?1:-1
  const o={...c,x:c.x+.5*dx,dx,dy:0,t,kind,id:fixtures.length,height:.31}
  o.edge=maze.edge(Math.floor(c.x),Math.floor(c.y),dx>0?1:3,Math.floor(c.z))
  fixtures.push(o);occupied.add(t);cuts.set(o.edge,o)
  return o
 }
 // A paired exterior service shaft bypasses at least one entire storey.
 for(const t of cells){
  if(!outside(t)||!free(t))continue
  const dest=cells.find(u=>u%area===t%area&&Math.abs(u-t)>=area*2&&free(u))
  if(dest===undefined)continue
  const a=wall(t,'Vent'),b=wall(dest,'Vent')
  a.other=b.id;b.other=a.id
  break
 }
 const station=cells.find(t=>outside(t)&&free(t))
 if(station!==undefined)wall(station,'First aid')
 // Coils live on the floor, with one reserved during quest placement.
 const needed=Math.ceil(n/2)+1
 for(let z=0;z<needed+1;z++){
  const t=cells.find(t=>free(t)&&gap[t]>=3&&Math.floor(t/area)===z%n)??cells.find(t=>free(t)&&gap[t]>=3)
  if(t==null)break
  const d=distances(t)
  for(const i of cells)gap[i]=Math.min(gap[i],d[i])
  occupied.add(t)
  items.push({...center(t),kind:'Rope',id:'rope-'+t,height:0})
 }
 const coils=items.filter(o=>o.kind==='Rope')
 if(coils.length<needed)coils[0].count=needed-coils.length+1
 function partition(z,kind,filter){
  for(const t of cells){
   if(!free(t)||Math.floor(t/area)!==z)continue
   const a=center(t)
   for(const [dx,dy] of [[1,0],[0,1]]){
    const u=t+dx+dy*n
    if(a.x+dx>=n||a.y+dy>=n||!free(u))continue
    const edge=maze.edge(Math.floor(a.x),Math.floor(a.y),dx?1:2,z)
    if(maze.walls.has(edge)!==(kind==='Window')||!filter(a,dx,dy))continue
    const o={x:a.x+dx*.5,y:a.y+dy*.5,z:a.z,dx,dy,t,u,kind,edge,id:fixtures.length,height:.48}
    fixtures.push(o);cuts.set(edge,o);occupied.add(t);occupied.add(u)
    return true
   }
  }
 }
 for(let z=0;z<n;z++){
  const wing=(a,dx)=>dx&&Math.abs(a.x+.5-maze.px)===.5
  const any=()=>true
  if(!partition(z,'Door',wing))partition(z,'Door',any)
  if(z%2===0)partition(z,'Window',any)
  if(z%2||n>=8)partition(z,'Fallen cabinet',a=>a.x!==maze.px)
 }
 return {fixtures,cuts}
}

export function passage(game,state){
 const {fixtures,center,maze}=game
 const controls=o=>state.latches[o.id]||{}
 const near=(o,x,y,pad)=>Math.abs(o.dx?x-o.x:y-o.y)<pad&&Math.abs(o.dx?y-o.y:x-o.x)<.5
 function blocked(x,y,z,crouch,r=.185){
  for(const o of fixtures){
   if(Math.floor(o.z)!==z||!near(o,x,y,r+.045))continue
   const lateral=Math.abs(o.dx?y-o.y:x-o.x)
   if(o.kind==='Door'&&(!controls(o).open||lateral+r>.32))return true
   if(o.kind==='Fallen cabinet'&&(crouch<.8||lateral+r>.405))return true
  }
  return false
 }
 function prompt(o){
  const l=controls(o)
  if(o.kind==='First aid')return state.refill>state.time?'Refilling · '+timer(state.refill-state.time):'Take bandage'
  if(o.kind==='Door')return l.open?'Close door':'Open door'
  if(o.kind==='Fallen cabinet')return 'C · Crawl underneath'
  if(!l.open)return 'Open '+o.kind.toLowerCase()
  if(!l.tied)return state.ropes?'Tie rope':'Find a rope'
  return o.kind==='Vent'?'Crouch · Shaft to F'+(1+Math.floor(fixtures[o.other].z)):'Crouch · Cross window'
 }
 function operate(p,o,tell,storeItem){
  const l=state.latches[o.id]??={}
  if(o.kind==='First aid'){
   if(state.time<state.refill)return tell(p,prompt(o))
   const slot=storeItem(p,{kind:'Bandage',count:1})
   if(slot<0)return tell(p,'No space for bandage',true)
   p.slot=slot;state.refill=state.time+90
   return tell(p,'Bandage collected · Refill in 01:30')
  }
  if(o.kind==='Fallen cabinet')return tell(p,prompt(o))
  if(o.kind==='Door'){
   if(l.open&&[...state.players,...state.enemies,...state.items,...game.chairs].some(a=>Math.floor(a.z)===Math.floor(o.z)&&near(o,a.x,a.y,.24)))return tell(p,'Doorway blocked')
   l.open=!l.open;l.at=state.time
   return
  }
  if(!l.open){l.open=true;l.at=state.time;return}
  if(!l.tied){
   if(!state.ropes)return tell(p,'Find a coil of rope',true)
   if(state.players.some(a=>a.travel?.id===o.id||a.travel?.id===o.other&&o.other!=null))return
   state.ropes--;p.travel={kind:'Tie rope',t:0,duration:1.15,id:o.id}
   return
  }
  if(p.crouch<.8)return tell(p,'Press C to crouch first')
  const vent=o.kind==='Vent',from=o.dx?(p.x<o.x):(p.y<o.y)
  const dst=center(vent?fixtures[o.other].t:from?o.u:o.t)
  if(!maze.clearAt(dst.x,dst.y,Math.floor(dst.z)))return tell(p,'Landing obstructed')
  p.travel={kind:o.kind,id:o.id,t:0,duration:vent?1.8+.34*Math.abs(dst.z-p.z):1.26,
   x:p.x,y:p.y,z:p.z,dst}
 }
 function travel(p,dt,predict){
  const a=p.travel,o=fixtures[a.id]
  a.t=Math.min(1,a.t+dt/a.duration)
  const t=a.t,smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
  const mix=(x,y,u)=>x+(y-x)*u
  if(a.kind==='Vent'){
   const out=smooth(t*4),back=smooth(t*4-3)
   p.x=mix(mix(a.x,o.x+o.dx*.32,out),a.dst.x,back)
   p.y=mix(mix(a.y,o.y,out),a.dst.y,back)
   p.z=mix(a.z,a.dst.z,smooth(t*2-.5))
  }else if(a.kind==='Window'){
   p.x=mix(a.x,a.dst.x,smooth(t));p.y=mix(a.y,a.dst.y,smooth(t))
  }
  if(t<1)return
  if(!predict&&a.kind==='Tie rope'){
   state.latches[o.id].tied=true
   if(o.other!=null)state.latches[o.other]={open:true,tied:true,at:state.time}
  }
  p.travel=null
 }
 return {blocked,controls,operate,travel,prompt,near}
}
export function timer(seconds){
 const s=Math.max(0,Math.ceil(seconds))
 return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
}

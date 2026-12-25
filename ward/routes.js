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
 const columns=new Set()
 function link(kind,span){
  for(const t of cells){
   if(!outside(t)||!free(t)||columns.has(t%area))continue
   const dest=cells.find(u=>u%area===t%area&&Math.abs(u-t)>=area*span&&free(u))
   if(dest===undefined)continue
   const a=wall(Math.max(t,dest),kind),b=wall(Math.min(t,dest),kind)
   a.other=b.id;b.other=a.id;b.lower=true
   columns.add(t%area)
   return true
  }
 }
 link('Vent',2)
 link('Window',1)
 const station=cells.find(t=>outside(t)&&free(t))
 if(station!==undefined)wall(station,'First aid')
 // Coils live on the floor, with one reserved during quest placement.
 for(let j=1;j<Math.ceil(n/2);j++)if(!link('Window',1))break
 const needed=columns.size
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
    if(maze.walls.has(edge)||!filter(a,dx,dy))continue
    const o={x:a.x+dx*.5,y:a.y+dy*.5,z:a.z,dx,dy,t,u,kind,edge,id:fixtures.length,height:.48}
    o.swing=dx&&a.x<maze.px?1:-1
    fixtures.push(o);cuts.set(edge,o);occupied.add(t);occupied.add(u)
    return true
   }
  }
 }
 for(let z=0;z<n;z++){
  const wing=(a,dx)=>dx&&Math.abs(a.x+.5-maze.px)===.5
  const any=()=>true
  if(!partition(z,'Door',wing))partition(z,'Door',any)

  if(z%2||n>=8)partition(z,'Fallen cabinet',a=>a.x!==maze.px)
 }
 return {fixtures,cuts}
}

export function opening(l,time){
 if(l.at==null)return l.open?1:0
 const t=Math.min(1,Math.max(0,(time-l.at)/.54))
 const u=t*t*(3-2*t)
 return l.open?u:1-u
}

export function passage(game,state){
 const {fixtures,center,maze}=game
 const controls=o=>state.latches[o.id]||{}
 const near=(o,x,y,pad)=>Math.abs(o.dx?x-o.x:y-o.y)<pad&&Math.abs(o.dx?y-o.y:x-o.x)<.5
 function blocked(x,y,z,crouch,r=.185){
  for(const o of fixtures){
   if(Math.floor(o.z)!==z)continue
   const depth=-(x-o.x)*o.dx-(y-o.y)*o.dy
   const lateral=Math.abs(o.dx?y-o.y:x-o.x)
   if(o.kind==='Door'&&Math.abs(depth)<.32+r&&lateral<.5+r){
    if(Math.abs(depth)<r+.04&&lateral+r>.303)return true
    // Mirror both leaves onto the same hinge and project onto the moving panel.
    const angle=opening(controls(o),state.time)*Math.PI/2
    const x=.307-lateral,y=depth*o.swing,c=Math.cos(angle),s=Math.sin(angle)
    const along=Math.max(0,Math.min(.305,x*c+y*s))
    if(Math.hypot(x-along*c,y-along*s)<r+.02)return true
   }
   if(!near(o,x,y,r+.105))continue
   if(o.kind==='Fallen cabinet'&&(crouch<.8||lateral+r>.244))return true
  }
  return false
 }
 // Walk along the service duct up to its shaft. The rope is needed only for the vertical leg.
 function ductAt(x,y,z){
  return fixtures.find(o=>o.kind==='Vent'&&Math.floor(o.z)===z&&controls(o).open&&
   state.time-controls(o).at>=.48&&Math.abs(y-o.y)<.11&&
   (x-o.x)*o.dx>=-.26&&(x-o.x)*o.dx<=.83)
 }
 function prompt(o){
  const l=controls(o)
  if(o.kind==='First aid')return state.refill>state.time?'Refilling · '+timer(state.refill-state.time):'Take bandage'
  if(o.kind==='Door')return l.open?'Close door':'Open door'
  if(o.kind==='Fallen cabinet')return 'C · Crawl underneath'
  if(!l.open)return 'Open '+o.kind.toLowerCase()
  if(!l.tied&&o.lower)return 'Tie rope above on F'+(1+Math.floor(fixtures[o.other].z))
  if(!l.tied)return state.ropes?'Tie rope':'Find a rope'
  return 'Climb '+o.kind.toLowerCase()+' to F'+(1+Math.floor(fixtures[o.other].z))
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
   if(state.time-l.at<.54)return
   l.open=!l.open;l.at=state.time
   return
  }
  if(!l.open){l.open=true;l.at=state.time;return}
  if(!l.tied){
   if(o.lower)return tell(p,prompt(o),true)
   if(!state.ropes)return tell(p,'Find a coil of rope',true)
   if(state.players.some(a=>a.travel?.id===o.id||a.travel?.id===o.other&&o.other!=null))return
   state.ropes--;p.travel={kind:'Tie rope',t:0,duration:1.15,id:o.id}
   return
  }
  const vent=o.kind==='Vent'
  const dst=center(fixtures[o.other].t)
  if(!maze.clearAt(dst.x,dst.y,Math.floor(dst.z)))return tell(p,'Landing obstructed')
  p.travel={kind:o.kind,id:o.id,t:0,duration:(vent?2.4:1.8)+.44*Math.abs(dst.z-p.z),
   x:p.x,y:p.y,z:p.z,dst}
 }
 function travel(p,dt,predict){
  const a=p.travel,o=fixtures[a.id]
  a.t=Math.min(1,a.t+dt/a.duration)
  const t=a.t,smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
  const mix=(x,y,u)=>x+(y-x)*u
  if(a.dst){
   // Cross the sill or crawl through the horizontal duct before descending.
   const out=smooth(t/.29),back=smooth((t-.71)/.29),vent=a.kind==='Vent'
   if(vent)p.crouch=Math.min(1,(p.crouch||0)+dt*6)
   const depth=vent?.78:.34
   p.x=mix(mix(a.x,o.x+o.dx*depth,out),a.dst.x,back)
   const align=smooth(t/.115),leave=smooth((t-.79)/.21)
   p.y=mix(mix(a.y,o.y+(vent?0:-o.dx*.187),align),a.dst.y,leave)
   p.z=mix(a.z,a.dst.z,smooth((t-.29)/.42))
  }
  if(t<1)return
  if(!predict&&a.kind==='Tie rope'){
   state.latches[o.id].tied=true
   if(o.other!=null)state.latches[o.other]={open:true,tied:true,at:state.time}
  }
  p.travel=null
 }
 return {ductAt,blocked,controls,operate,travel,prompt,near}
}
export function timer(seconds){
 const s=Math.max(0,Math.ceil(seconds))
 return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
}

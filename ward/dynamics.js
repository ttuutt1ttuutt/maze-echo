// World units are 3 m. Integrate in short steps so the narrowest props
// cannot tunnel through a partition on a slow frame.
export function dynamics(game,state){
 const {maze,chairs,pass,tile,n,fixtures,impact}=game
 const floor=o=>Math.floor(o.z)
 // Capsules along the model's long axis, in the same units as the GLBs.
 const shapes={'Medical pipe':[.195,.037],Crowbar:[.195,.039],'IV stand':[.235,.062],
  Revolver:[.061,.021],Bandage:[.059,.031],Rope:[.105,.105],Ammunition:[.066,.037]}
 function footprint(o){
  const [half,r]=shapes[o.kind]||[.066,.052]
  const axis=(o.spin??0)+(o.kind==='Revolver'?Math.PI/2:0)
  const reach=(half-r)*Math.abs(Math.cos(o.roll||0))
  const dx=Math.cos(axis)*reach,dy=-Math.sin(axis)*reach
  const count=Math.max(1,Math.ceil(reach/r))
  return Array.from({length:2*count+1},(_,i)=>[dx*(i/count-1),dy*(i/count-1),r])
 }
 function movable(o){
  return !o.mount&&!o.chest&&!o.flight&&!['Main exit','Witch'].includes(o.kind)
 }
 function push(p,dx,dy,predict){
  if(predict||!(dx||dy))return
  const length=Math.hypot(dx,dy)
  function contact(o,r,mass,ox=0,oy=0){
   if(floor(o)!==floor(p))return
   const x=o.x+ox-p.x,y=o.y+oy-p.y,d=Math.hypot(x,y)
   if(d>r+length||d<.001)return
   const approach=(dx*x+dy*y)/(length*d)
   if(approach<.08)return
   const v=Math.min(1.45,length*36)*approach/mass
   o.vx=dx/length*v;o.vy=dy/length*v
   if(shapes[o.kind]){
    o.spin??=o.lean?-o.side*Math.PI/2:0
    o.twist=(ox*o.vy-oy*o.vx)*16
    if(o.lean){o.lean=false;o.height=0;o.roll=Math.PI/2;o.tip=0}
   }
   o.moved=true
  }
  for(const o of chairs)contact(o,.37,1.12)
  for(const e of state.enemies)if(e.died&&!e.hp)contact(e,.31,2.4)
  for(const o of state.items)if(movable(o)&&floor(o)===floor(p)&&Math.hypot(o.x-p.x,o.y-p.y)<.55){
   const [x,y,r]=footprint(o).sort(([a,b],[c,d])=>
    Math.hypot(o.x+a-p.x,o.y+b-p.y)-Math.hypot(o.x+c-p.x,o.y+d-p.y))[0]
   contact(o,.185+r,.87,x,y)
  }
 }
 function drift(o,dt,r,friction){
  const z=floor(o),air=o.flight
  const item=o.kind&&o.kind!=='Chair'
  const clear=(x,y)=>item?footprint(o).every(([dx,dy,r])=>
   maze.clearAt(x+dx,y+dy,z,r,o)&&!pass.blocked(x+dx,y+dy,z,1,r)):
   maze.clearAt(x,y,z,r,o)&&!pass.blocked(x,y,z,1,r)
  if(item){
   const old=o.spin||0
   if(air){
    o.spin=old+air.turn*dt
    o.roll=(o.roll||0)+air.turn*3.1*dt
   }else if(o.twist){
    o.spin=old+o.twist*dt;o.twist*=Math.exp(-6*dt)
   }
   if(o.rest!=null){
    o.roll+=(o.rest-o.roll)*(1-Math.exp(-24*dt))
    if(Math.abs(o.rest-o.roll)<.009){o.roll=o.rest;delete o.rest}
   }
   if(o.tip!=null){
    o.tip+=dt*10
    o.roll=Math.max(0,o.roll-o.tip*dt)
    if(!o.roll)delete o.tip
   }
   if(!clear(o.x,o.y)){
    o.spin=old
    if(air)air.turn*=-.52
    else o.twist=0
   }
  }
  for(const [axis,v] of [['x','vx'],['y','vy']]){
   const x=o.x+(axis==='x'?o.vx*dt:0),y=o.y+(axis==='y'?o.vy*dt:0)
   const t=tile({x,y,z})
   const landing=maze.shafts.has(t)||maze.shafts.has(t-n*n)
   if(clear(x,y)&&
      !(landing&&(o.kind==='Chair'||o.died))&&
      !state.enemies.some(e=>e!==o&&e.died&&!e.hp&&floor(e)===z&&Math.hypot(x-e.x,y-e.y)<r+.11&&Math.hypot(o.x-e.x,o.y-e.y)>Math.hypot(x-e.x,y-e.y))){
    o[axis]=axis==='x'?x:y
   }else o[v]*=air?-.23:0
  }
  if(air){
   const g=9.81/3
   o.height+=air.v*dt-.5*g*dt*dt;air.v-=g*dt
   if(o.height>.82){o.height=.82;air.v=-Math.abs(air.v)*.18}
   if(o.height>0)return
   const t=tile(o)-n*n
   if(maze.shafts.has(t)&&Math.abs(o.y%1-.5)<.38&&
     (maze.eastLadders.has(t)?o.x%1>.55:o.x%1<.45)){
    o.z--;o.height+=1;return
   }
   o.height=0
   if(!air.landed){impact(o,air);air.landed=true}
   if(Math.abs(air.v)>.72){
    air.v*=-.19;air.turn*=.32;o.vx*=.55;o.vy*=.55
    return
   }
   o.rest=Math.round(o.roll/Math.PI)*Math.PI
   o.twist=air.turn;delete o.flight
  }
  const speed=Math.hypot(o.vx,o.vy)
  if(speed<=friction*dt){
   if(o.tip!=null||o.rest!=null){o.vx=o.vy=0;return}
   delete o.twist;delete o.vx;delete o.vy;return
  }
  const factor=1-friction*dt/speed
  o.vx*=factor;o.vy*=factor
 }
 // Resolve a moving leaf against the whole body before regular movement resumes.
 // Prefer the direction of swing, falling back to the other side if pinned.
 function sweepDoors(dt){
  for(const o of fixtures){
   const latch=pass.controls(o)
   if(latch.at==null||state.time-latch.at>.54+dt)continue
   const z=floor(o),direction=o.swing*(latch.open?-1:1)
   function displace(a,r){
    if(floor(a)!==z||!pass.near(o,a.x,a.y,.32+r)||a.climb||a.travel)return
    const fits=(x,y)=>!pass.blocked(x,y,z,1,r)&&maze.clearAt(x,y,z,r,a)
    if(!pass.blocked(a.x,a.y,z,1,r))return
    for(const side of [direction,-direction]){
     for(let i=1;i<=65;i++){
      const x=a.x+side*o.dx*i*.01,y=a.y+side*o.dy*i*.01
      if(!fits(x,y))continue
      a.x=x;a.y=y
      if(a.kind){a.moved=true;a.vx=side*o.dx*.36;a.vy=side*o.dy*.36}
      return
     }
    }
   }
   for(const p of state.players)displace(p,.185)
   for(const e of state.enemies)displace(e,.185)
   for(const c of chairs)displace(c,.135)
   for(const a of state.items)if(movable(a)||a.flight)displace(a,shapes[a.kind]?.[0]??.066)
  }
 }
 function advance(dt){
  sweepDoors(dt)
  const count=Math.ceil(dt*90),step=dt/count
  for(let i=0;i<count;i++){
   for(const o of chairs)if(o.vx!=null)drift(o,step,.135,1.1)
   for(const e of state.enemies)if(e.vx!=null)drift(e,step,.17,2.7)
   for(const o of state.items)if(o.vx!=null)drift(o,step,.068,2.2)
  }
 }
 return {push,advance}
}

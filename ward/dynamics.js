// World units are 3 m. Integrate in short steps so the narrowest props
// cannot tunnel through a partition on a slow frame.
export function dynamics(game,state){
 const {maze,chairs,pass,tile,n}=game
 const floor=o=>Math.floor(o.z)
 function movable(o){
  return !o.mount&&!o.chest&&!o.flight&&!['Main exit','Witch'].includes(o.kind)
 }
 function push(p,dx,dy,predict){
  if(predict||!(dx||dy))return
  const length=Math.hypot(dx,dy)
  function contact(o,r,mass){
   if(floor(o)!==floor(p))return
   const x=o.x-p.x,y=o.y-p.y,d=Math.hypot(x,y)
   if(d>r+length||d<.001)return
   const approach=(dx*x+dy*y)/(length*d)
   if(approach<.08)return
   const v=Math.min(1.45,length*36)*approach/mass
   o.vx=dx/length*v;o.vy=dy/length*v
   if(o.lean){o.lean=false;o.height=0}
   o.moved=true
  }
  for(const o of chairs)contact(o,.37,1.12)
  for(const e of state.enemies)if(e.died&&!e.hp)contact(e,.31,2.4)
  for(const o of state.items)if(movable(o))contact(o,.24,.87)
 }
 function drift(o,dt,r,friction){
  const z=floor(o),air=o.flight
  for(const [axis,v] of [['x','vx'],['y','vy']]){
   const x=o.x+(axis==='x'?o.vx*dt:0),y=o.y+(axis==='y'?o.vy*dt:0)
   const t=tile({x,y,z})
   const landing=maze.shafts.has(t)||maze.shafts.has(t-n*n)
   if(maze.clearAt(x,y,z,r,o)&&!pass.blocked(x,y,z,1,r)&&
      !(landing&&(o.kind==='Chair'||o.died))&&
      !state.enemies.some(e=>e!==o&&e.died&&!e.hp&&floor(e)===z&&Math.hypot(x-e.x,y-e.y)<r+.11&&Math.hypot(o.x-e.x,o.y-e.y)>Math.hypot(x-e.x,y-e.y))){
    o[axis]=axis==='x'?x:y
   }else o[v]*=air?-.23:0
  }
  if(air){
   const g=9.81/3
   o.height+=air.v*dt-.5*g*dt*dt;air.v-=g*dt
   o.spin+=dt*air.turn
   if(o.height>.82){o.height=.82;air.v=-Math.abs(air.v)*.18}
   if(o.height>0)return
   const t=tile(o)-n*n
   if(maze.shafts.has(t)&&Math.abs(o.y%1-.5)<.38&&
     (maze.eastLadders.has(t)?o.x%1>.55:o.x%1<.45)){
    o.z--;o.height+=1;return
   }
   o.height=0
   if(Math.abs(air.v)>.72){
    air.v*=-.19;air.turn*=.32;o.vx*=.55;o.vy*=.55
    return
   }
   delete o.flight
  }
  const speed=Math.hypot(o.vx,o.vy)
  if(speed<=friction*dt){delete o.vx;delete o.vy;return}
  const factor=1-friction*dt/speed
  o.vx*=factor;o.vy*=factor
 }
 function advance(dt){
  const count=Math.ceil(dt*90),step=dt/count
  for(let i=0;i<count;i++){
   for(const o of chairs)if(o.vx!=null)drift(o,step,.135,1.1)
   for(const e of state.enemies)if(e.vx!=null)drift(e,step,.17,2.7)
   for(const o of state.items)if(o.vx!=null)drift(o,step,.068,2.2)
  }
 }
 return {push,advance}
}

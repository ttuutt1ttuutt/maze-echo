// Each step has a sequence number. The host applies it once, even when
// successive packets overlap. Replay only unacknowledged motion on the guest.
export function motion(game){
 let queuedTime=0,seq=0,ack=0,budget=.5,last=performance.now()
 // Both peers generated the same fixtures. Only transmit their indices.
 const fixtures=game.state.items.slice()
 const ids=new Map(fixtures.map((o,i)=>[o,i]))
 function snapshot(){
  const items=game.state.items.map(o=>o.moved||o.chest||o.kind==='Witch'?o:ids.get(o)??o)
  const pushed=[]
  game.chairs.forEach((o,i)=>{if(o.moved)pushed.push([i,o.x,o.y])})
  return {...game.state,items,pushed}
 }
 const pending=[]
 const player=()=>game.state.players[1]
 function predict(input,dt){
  // Bound prediction by elapsed time so high refresh rates get the same
  // tolerance for delayed acknowledgements as slower displays.
  if(queuedTime>=3||pending.length>=1500||!(dt>0&&dt<=.04))return
  queuedTime+=dt
  const step={...input,dt,seq:++seq}
  pending.push(step)
  game.move(player(),step,dt,true)
 }
 function reconcile(state,confirmed){
  if(!Number.isSafeInteger(confirmed)||confirmed<ack||confirmed>seq)return
  const items=state.items.map(o=>Number.isInteger(o)?fixtures[o]:o)
  if(items.some(o=>!o))return
  ack=confirmed
  while(pending.length&&pending[0].seq<=ack)queuedTime-=pending.shift().dt
  for(const [i,x,y] of state.pushed||[])Object.assign(game.chairs[i],{x,y})
  Object.assign(game.state,state,{items})
  for(const step of pending)game.move(player(),step,step.dt,true)
 }
 function apply(steps){
  if(!Array.isArray(steps)||game.state.end)return
  const now=performance.now()
  budget=Math.min(.65,budget+(now-last)/1000);last=now
  let action=false
  for(const i of steps){
   if(!i||i.seq!==ack+1)continue
   if(![i.a,i.pitch,i.f,i.r,i.dt].every(Number.isFinite)||Math.abs(i.pitch)>Math.PI/2||
     Math.abs(i.f)>1||Math.abs(i.r)>1||i.dt<=0||i.dt>.04||i.dt>budget||
     ![0,1,2,3].includes(i.slot)||!Number.isSafeInteger(i.pick)||!Number.isSafeInteger(i.use)||!Number.isSafeInteger(i.drop??0))break
   const p=player()
   if(['pick','drop','use','mark','slot'].some(k=>i[k]!==undefined&&i[k]!==p[k]))action=true
   game.move(p,i,i.dt)
   budget-=i.dt;ack=i.seq
  }
  return action
 }
 function resetGuest(){
  ack=0;budget=.5;last=performance.now()
  Object.assign(player(),{pick:0,use:0,drop:0,mark:0})
 }
 return {snapshot,predict,reconcile,apply,resetGuest,steps:()=>pending.slice(0,64),ack:()=>ack}
}

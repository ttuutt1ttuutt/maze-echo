// Each step has a sequence number. The host applies it once, even when
// successive packets overlap. Replay only unacknowledged motion on the guest.
export function motion(game){
 let seq=0,ack=0,budget=.5,last=performance.now()
 const pending=[]
 const player=()=>game.state.players[1]
 function predict(input,dt){
  if(pending.length>=160)return
  const step={...input,dt,seq:++seq}
  pending.push(step)
  game.move(player(),step,dt,true)
 }
 function reconcile(state,confirmed){
  if(!Number.isSafeInteger(confirmed)||confirmed<ack||confirmed>seq)return
  ack=confirmed
  while(pending.length&&pending[0].seq<=ack)pending.shift()
  Object.assign(game.state,state)
  for(const step of pending)game.move(player(),step,step.dt,true)
 }
 function apply(steps){
  if(!Array.isArray(steps)||game.state.end)return
  const now=performance.now()
  budget=Math.min(.65,budget+(now-last)/1000);last=now
  for(const i of steps){
   if(!i||i.seq!==ack+1)continue
   if(![i.a,i.pitch,i.f,i.r,i.dt].every(Number.isFinite)||Math.abs(i.pitch)>Math.PI/2||
     Math.abs(i.f)>1||Math.abs(i.r)>1||i.dt<=0||i.dt>.04||i.dt>budget||
     ![0,1,2,3].includes(i.slot)||!Number.isSafeInteger(i.pick)||!Number.isSafeInteger(i.use))break
   game.move(player(),i,i.dt)
   budget-=i.dt;ack=i.seq
  }
 }
 return {predict,reconcile,apply,steps:()=>pending.slice(0,80),ack:()=>ack}
}

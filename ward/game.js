import {hospital} from './layout.js'
import {rules as R,relics,equipment} from './config.js'
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const floor=p=>Math.floor(p.z)
export const facing=(p,o)=>Math.sin(p.a)*(o.x-p.x)-Math.cos(p.a)*(o.y-p.y)
export function createWard(code,n){
 const area=n*n, maze=hospital(n,code), {walls,shafts,eastLadders,edge}=maze
 const rand=randomizer(code+'#ward'),roll=([a,b])=>a+Math.floor(rand()*(b-a+1))
 const tile=p=>Math.floor(p.x)+n*Math.floor(p.y)+area*floor(p)
 const center=t=>({x:t%n+.5,y:Math.floor(t/n)%n+.5,z:Math.floor(t/area)+.5})
 const start={x:maze.px,y:maze.py,z:.5}
 const neighbors=Array.from({length:n*area},(_,t)=>{
  const x=t%n,y=Math.floor(t/n)%n,z=Math.floor(t/area)
  return dirs.flatMap(([dx,dy],k)=>walls.has(edge(x,y,k,z))?[]:[t+dx+n*dy])
 })
 function distances(root,vertical=true){
  const d=new Int32Array(n*area).fill(-1),q=[root]
  d[root]=0
  for(const t of q){
   const near=neighbors[t].slice()
   if(vertical&&shafts.has(t))near.push(t+area)
   if(vertical&&shafts.has(t-area))near.push(t-area)
   for(const k of near)if(d[k]<0){d[k]=d[t]+1;q.push(k)}
  }
  return d
 }
 // Trace every crossed edge, including shots and melee through corners.
 function visible(a,b){
  if(floor(a)!==floor(b))return false
  let t=tile(a),end=tile(b)
  const dx=b.x-a.x,dy=b.y-a.y,sx=Math.sign(dx),sy=Math.sign(dy)
  let u=dx?((Math.floor(a.x)+(sx>0))-a.x)/dx:Infinity
  let v=dy?((Math.floor(a.y)+(sy>0))-a.y)/dy:Infinity
  for(let i=0;t!==end&&i<=2*n;i++){
   const horizontal=u<v,k=t+(horizontal?sx:sy*n)
   if(!neighbors[t]?.includes(k))return false
   if(horizontal)u+=1/Math.abs(dx);else v+=1/Math.abs(dy)
   t=k
  }
  return t===end
 }
 const all=neighbors.map((_,i)=>i),fromExit=distances(tile(start))
 // One downhill step in walking distance, including vertical edges.
 const exitStep=all.map(t=>{
  const next=neighbors[t].slice()
  if(shafts.has(t-area))next.push(t-area)
  if(shafts.has(t))next.push(t+area)
  return next.find(k=>fromExit[k]===fromExit[t]-1)
 })
 const landings=new Set([...shafts,...Array.from(shafts,t=>t+area)])
 const available=all.filter(t=>!landings.has(t)&&fromExit[t]>0)
 const on=z=>available.filter(t=>Math.floor(t/area)===z)
 const gap=fromExit.slice(),items=[],enemies=[]
 function place(kind,candidates,score=()=>rand(),required=false){
  const allowed=candidates.filter(t=>gap[t]>=R.itemSpacing)
  if(!allowed.length){
   if(required)throw Error('Insufficient space for '+kind)
   return
  }
  const t=allowed.map(i=>[i,score(i)]).sort((a,b)=>b[1]-a[1])[0][0]
  const d=distances(t)
  for(const i of all)gap[i]=Math.min(gap[i],d[i])
  items.push({...center(t),kind,id:kind+'-'+t})
  return t
 }
 const dead=t=>neighbors[t].length===1?1:0
 const tools=['Medical pipe','Crowbar','IV stand']
 place('Medical pipe',on(0),t=>-fromExit[t],true)
 const map=place('Hospital map',on(0),()=>rand(),true)
 const fromMap=distances(map)
 place('Radar',on(0),t=>fromMap[t],true)
 const upper=available.filter(t=>t>=area)
 const deep=t=>dead(t)*10000+fromExit[t]+rand()
 place('Witch',upper,deep,true)
 place(relics[3],upper,t=>dead(t)*10000+gap[t]*3+fromExit[t]+rand(),true)
 const floors=Array.from({length:n-1},(_,i)=>i+1)
 for(let i=0;i<3;i++){
  const z=floors.splice(Math.floor(rand()*floors.length),1)[0]
  place(relics[i],on(z),t=>gap[t]*rand(),true)
 }
 place('Revolver',on(1),t=>-fromExit[t],true)
 for(let z=1;z<n;z++){
  if(z>1&&rand()<R.pistolChance)place('Revolver',on(z))
  if(z<=2||rand()<R.ammoChance)place('Ammunition',on(z),t=>gap[t]*rand())
  if(rand()<R.pipeChance)place(tools[z%3],on(z))
 }
 for(let z=0;z<n;z++)if(rand()<R.bandageChance)place('Bandage',on(z),t=>dead(t)+rand())
 for(const o of items){
  if(o.kind==='Revolver')o.rounds=roll(R.pistolRounds)
  if(o.kind==='Ammunition')o.rounds=roll(R.boxRounds)
 }
 const beds=[]
 function spawn(t,boss){
  const pos=center(t)
  const health=roll(boss?R.enhancedHits:R.ordinaryHits)
  beds.push(pos)
  enemies.push({...pos,boss,hp:health,maxHp:health,mode:"dormant",awake:0,stun:0,attack:0,a:0})
 }
 // Keep the carrier above the first weapon cache and off all ladder cells.
 const bossTile=upper.filter(t=>gap[t]>0&&t>=2*area).sort((a,b)=>gap[b]-gap[a])[0]
 spawn(bossTile,true)
 // The carrier occupies its pair's slot. An odd final floor gets its own slot.
 for(let z=0;z<n;z+=R.floorsPerMonster){
  const end=Math.min(n,z+R.floorsPerMonster)
  if(bossTile>=z*area&&bossTile<end*area)continue
  const pool=available.filter(t=>t>=z*area&&t<end*area&&gap[t]>0&&fromExit[t]>3)
  spawn(pool[Math.floor(rand()*pool.length)],false)
 }
 items.push({...start,y:n-.07,kind:'Main exit',id:'exit'})
 const player=()=>({...start,a:0,pitch:0,hp:100,ammo:0,wraps:0,gun:false,pipe:false,slot:3,shot:0,swing:0,hit:0,notice:'',until:0})
 const state={players:[player(),player()],time:0,enemies,items,books:[],alarm:false,key:false,map:false,radar:false,end:''}
 const tell=(p,text)=>{p.notice=text;p.until=state.time+3}
 function aimed(p,o,meters,cone){
  const d=dist(p,o)
  const target=o.kind==='Main exit'||o.kind==='Witch'||!o.kind?0:-.44
  const dot=(facing(p,o)*Math.cos(p.pitch)+target*Math.sin(p.pitch))/Math.hypot(d,target)
  return d*R.metres<=meters&&visible(p,o)&&(dot>cone||d<.19||target<0&&d<.57&&facing(p,o)>d*.7&&p.pitch<.25)
 }
 function focus(p){
  return state.items.filter(o=>aimed(p,o,R.reach,.79)).sort((a,b)=>dist(p,a)-dist(p,b))[0]
 }
 function interact(p){
  const o=focus(p)
  if(!o)return
  const k=o.kind
  if(k==='Main exit'){
   if(state.key)state.end='Escaped'
   else tell(p,'Locked · Find the Master Ward Key')
   return
  }
  if(k==='Witch'){
   if(state.key)tell(p,'Back to the main exit on floor 1.')
   else if(state.books.length<5)tell(p,'The eye, three books, the crystal… '+(5-state.books.length)+' still missing.')
   else{state.books=[];state.key=true;tell(p,'Master Ward Key · Return to the exit on floor 1')}
   return
  }
  if(relics.includes(k))state.books.push(k)
  if(k==='Hospital map')state.map=true
  if(k==='Radar')state.radar=true
  if(k==='Bandage'){p.wraps++;p.slot=2}
  if(k===relics[4])state.alarm=true
  if(tools.includes(k)){p.pipe=true;p.tool=k;p.slot=1}
  if(k==='Revolver'){p.gun=true;p.ammo+=o.rounds;p.slot=0}
  if(k==='Ammunition'){
   // Hand spare rounds to the armed partner if only one person has a gun.
   const recipient=p.gun?p:state.players.find(q=>q.hp&&q.gun)||p
   recipient.ammo+=o.rounds
   if(recipient!==p)tell(recipient,'Ammunition from partner')
  }
  state.items.splice(state.items.indexOf(o),1)
  tell(p,k+(k==='Hospital map'?' · All floors revealed':''))
 }
 function use(p){
  const now=state.time
  if(p.slot===2&&p.wraps){
   if(p.hp>=100)return tell(p,'Already at full health')
   p.wraps--;p.hp=Math.min(100,p.hp+R.bandageHeal);p.heal=now;return
  }
  const fire=p.slot===0&&p.gun
  if(fire){
   if(p.shot>now)return
   if(!p.ammo)return tell(p,'Empty chamber')
   p.ammo--;p.shot=now+R.shotDelay
  }else if(p.slot===1&&p.pipe){
   if(p.swing>now)return
   p.swing=now+R.pipeDelay
  }else return tell(p,'Equip a collected item')
  const e=state.enemies.filter(e=>e.hp>0&&aimed(p,e,fire?18:2,fire?.982:.68)).sort((a,b)=>dist(p,a)-dist(p,b))[0]
  if(!e)return
  if(!e.awake)e.awake=now
  e.flash=now+.16
  if(!fire){e.stun=now+R.stun;e.bite=0;e.mode='stunned'}
  e.hp-=R.shotDamage
  if(e.hp<=0&&e.boss)state.items.push({x:e.x,y:e.y,z:e.z,id:'eye',kind:relics[4]})
 }
 function move(p,input,dt,predict=false){
  if(!p.hp)return
  p.a=input.a;p.pitch=input.pitch;p.slot=input.slot
  if(!p.climb){
   const t=tile(p),up=shafts.has(t),base=up?t:t-area,dir=up?1:-1
   const side=eastLadders.has(base)?1:-1
   const depth=side===1?1-p.x%1:p.x%1
   const near=shafts.has(base)&&depth<=.31&&Math.abs(p.y%1-.5)<=.34
   if(!near||!input.f&&Math.abs(p.pitch)<.5)p.landed=false
   const steep=p.pitch*dir>=R.climbAngle*Math.PI/180
   const forward=input.f>0&&side*Math.sin(p.a)>.65&&p.pitch*dir>-.45
   if(near&&(steep||!p.landed&&forward)&&maze.clearAt(p.x,p.y,floor(p)+dir))
    p.climb={from:p.z,dir,t:0}
  }
  if(p.climb){
   const c=p.climb;c.t=Math.min(1,c.t+dt);p.z=c.from+c.dir*c.t*c.t*(3-2*c.t)
   if(c.t===1){p.climb=null;p.landed=true}
   return
  }
  const s=Math.sin(p.a),c=Math.cos(p.a),step=dt*R.speed/Math.max(1,Math.hypot(input.f,input.r))
  const x=p.x+(s*input.f+c*input.r)*step,y=p.y+(-c*input.f+s*input.r)*step
  if(maze.clearAt(x,p.y,floor(p)))p.x=x
  if(maze.clearAt(p.x,y,floor(p)))p.y=y
  if(predict)return
  if(input.pick!==p.pick){p.pick=input.pick;if(p.pick){interact(p);p.equipped=p.slot}}
  if(input.use!==p.use){p.use=input.use;if(p.use)use(p)}
 }
 const paths=new WeakMap()
 function tick(dt,inputs){
  if(state.end)return
  dt=Math.min(.05,dt);state.time+=dt
  const now=state.time
  inputs.forEach((input,i)=>{if(input)move(state.players[i],input,dt)})
  const alive=state.players.slice(0,inputs.length).filter(p=>p.hp)
  if(!alive.length){state.end='Signal lost';return}
  if(inputs.length===2&&alive.length===1){
   const fallen=state.players.find(p=>!p.hp),survivor=alive[0]
   survivor.ammo+=fallen.ammo;fallen.ammo=0
   survivor.tool ||= fallen.tool;survivor.gun ||= fallen.gun;survivor.pipe ||= fallen.pipe
  }
  for(const p of alive)if(p.hp<100&&now-p.hit>=R.regenDelay-.45)
   p.hp=Math.min(100,p.hp+dt*R.regenRate)
  const targets=alive.filter(p=>!p.climb).map(p=>{
   const root=tile(p)
   const old=paths.get(p)
   if(old?.root===root)return old
   const path={p,root,d:distances(root,false)}
   paths.set(p,path)
   return path
  })
  for(const e of state.enemies){
   if(e.hp<=0||e.stun>now)continue
   const t=tile(e),sense=state.alarm?1.55:1
   const nearby=targets.filter(v=>v.d[t]>=0).sort((a,b)=>a.d[t]-b.d[t])
   const target=nearby[0]
   if(!e.awake){
    if(nearby.some(v=>(dist(v.p,e)*R.metres<=R.wakeDistance*sense&&v.d[t]<=3*sense)||aimed(v.p,e,R.beamRange*sense,.965)))e.awake=now
    else continue
   }
   if(now-e.awake<R.wakeTime){e.mode='waking';continue}
   if(e.bite){
    if(now<e.bite)continue
    const victim=state.players[e.victim]
    if(victim.hp&&!victim.climb&&dist(e,victim)*R.metres<=R.swipeDistance&&visible(e,victim)&&facing(e,victim)>=0){
     victim.hp=Math.max(0,victim.hp-roll(R.swipeDamage));victim.hit=now+.45
    }
    e.bite=0;e.snap=now;e.attack=now+R.swipeCooldown
   }
   if(now<(e.snap??-1)+R.recovery){e.mode=now-e.snap<.16?'bite':'recover';continue}
   const chase=target&&target.d[t]<=4*sense
   let p,d
   if(chase){
    p=target.p;d=target.d
    if(dist(p,e)*R.metres<=R.swipeDistance&&visible(e,p)){
     e.a=Math.atan2(p.x-e.x,e.y-p.y)
     if(e.attack<=now){
      e.bite=now+R.windup;e.victim=state.players.indexOf(p);e.mode='windup'
     }else e.mode='recover'
     continue
    }
    e.mode='chase'
   }else{
    e.mode='patrol'
    if(e.waypoint==null||dist(e,center(e.waypoint))<.04){
     const choices=neighbors[t].filter(k=>k!==e.lastTile)
     e.lastTile=t;e.waypoint=choices[Math.floor(rand()*choices.length)]??neighbors[t][0]
    }
    p=center(e.waypoint);d=distances(e.waypoint,false)
   }
   // Follow cell centres when turning. Validate both axes even on a direct chase.
   const next=neighbors[t].find(k=>d[k]===d[t]-1)
   let goal=t===tile(p)?p:center(next)
   const mid=center(t)
   if(t!==tile(p)&&Math.abs(goal.x-e.x)>.01&&Math.abs(goal.y-e.y)>.01)goal=mid
   const len=dist(e,goal)||1,speed=Math.min(1,dt*R.speed*R.pursuit*(chase?1:.65)*(state.key?1.35:1)/len)
   e.a=Math.atan2(goal.x-e.x,e.y-goal.y)
   const x=e.x+(goal.x-e.x)*speed,y=e.y+(goal.y-e.y)*speed
   if(maze.clearAt(x,e.y,floor(e)))e.x=x
   if(maze.clearAt(e.x,y,floor(e)))e.y=y
  }
 }
 return {n,maze,state,beds,exitStep,tick,move,focus,tile,neighbors,visible,center}
}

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
 const anchors=new Map()
 for(const t of all){
  const c=center(t)
  // Prefer a side wall. Do not occupy either end of a ladder or a fixture bay.
  if(landings.has(t))continue
  for(const k of [1,3,0,2]){
   if(!walls.has(edge(Math.floor(c.x),Math.floor(c.y),k,floor(c))))continue
   if(k===1&&c.x===n-.5||k===3&&c.x===.5)continue
   anchors.set(t,k);break
  }
 }
 const available=all.filter(t=>!landings.has(t)&&fromExit[t]>0)
 const on=z=>available.filter(t=>Math.floor(t/area)===z)
 const gap=fromExit.slice(),items=[],enemies=[]
 function place(kind,candidates,score=()=>rand(),required=false){
  const allowed=candidates.filter(t=>gap[t]>=R.itemSpacing)
  if(!allowed.length){
   if(required)throw Error('Insufficient space for '+kind)
   return
  }
  const anchored=allowed.filter(t=>anchors.has(t))
  const t=(anchored.length?anchored:allowed).map(i=>[i,score(i)]).sort((a,b)=>b[1]-a[1])[0][0]
  const d=distances(t)
  for(const i of all)gap[i]=Math.min(gap[i],d[i])
  const pos=center(t),side=anchors.get(t)
  if(side!==undefined&&kind!=='Witch'){
   pos.x+=dirs[side][0]*.21;pos.y+=dirs[side][1]*.21
  }
  items.push({...pos,kind,id:kind+'-'+t})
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
 // Shelves are fixed landmarks. Their contents and search state are shared.
 const shelves=[]
 for(let z=0;z<n;z++){
  const candidates=items.filter(o=>floor(o)===z&&o.kind!=='Witch'&&anchors.has(tile(o)))
  const hidden=candidates.find(o=>relics.includes(o.kind))||candidates.find(o=>o.kind==='Bandage'||o.kind==='Ammunition')
  const t=hidden?tile(hidden):on(z).find(t=>anchors.has(t)&&gap[t]>0)
  if(t===undefined)continue
  const side=anchors.get(t),pos=center(t),id='cabinet-'+t
  pos.x+=dirs[side][0]*.39;pos.y+=dirs[side][1]*.39
  shelves.push({...pos,side,id,kind:'Shelf'})
  if(hidden)hidden.shelf=id
 }
 for(const room of maze.rooms){
  if(!['STORAGE','MORGUE','SUPPLY','ISOLATION','RECOVERY','PHARMACY'].includes(room.name))continue
  const y=room.y===1?1.5:room.y===n-1?n-1.5:room.y
  const shelf={kind:'Shelf',x:room.right?n-.11:.11,y,z:room.z+.5,side:room.right?1:3}
  shelf.id='storage-'+tile(shelf)
  const supply=items.find(o=>floor(o)===room.z&&!o.shelf&&o.kind==='Bandage')
  if(supply)supply.shelf=shelf.id
  shelves.push(shelf)
 }
 const reserved=new Set(shelves.map(tile))
 const roomWall=t=>anchors.has(t)&&!reserved.has(t)&&gap[t]>0
 const beds=[]
 function spawn(t,boss){
  const side=anchors.get(t),pos=center(t)
  pos.x+=dirs[side][0]*.265;pos.y+=dirs[side][1]*.265
  const health=roll(boss?R.enhancedHits:R.ordinaryHits)
  beds.push({...pos,side})
  enemies.push({...pos,boss,crawl:!boss&&enemies.length%2===1,hp:health,maxHp:health,mode:"dormant",awake:0,stun:0,attack:0,a:(side+1)*Math.PI/2})
 }
 // Keep the carrier above the first weapon cache and off all ladder cells.
 const bossTile=upper.filter(t=>roomWall(t)&&t>=2*area).sort((a,b)=>gap[b]-gap[a])[0]
 spawn(bossTile,true)
 // The carrier occupies its pair's slot. An odd final floor gets its own slot.
 for(let z=0;z<n;z+=R.floorsPerMonster){
  const end=Math.min(n,z+R.floorsPerMonster)
  if(bossTile>=z*area&&bossTile<end*area)continue
  const pool=available.filter(t=>t>=z*area&&t<end*area&&roomWall(t)&&fromExit[t]>3)
  if(!pool.length)pool.push(...available.filter(t=>t>=z*area&&t<end*area&&roomWall(t)))
  spawn(pool[Math.floor(rand()*pool.length)],false)
 }
 items.push({...start,y:n-.07,kind:'Main exit',id:'exit'})
 const player=()=>({...start,trail:[tile(start)],a:0,pitch:0,hp:100,ammo:0,wraps:0,gun:false,pipe:false,slot:3,shot:0,swing:0,hit:0,notice:'',until:0})
 const state={players:[player(),player()],time:0,searched:[],enemies,items,books:[],alarm:false,key:false,map:false,radar:false,end:''}
 const tell=(p,text,error=false)=>{
  p.notice=text;p.until=state.time+3;p.error=error;p.event=(p.event||0)+1
  p.history=[...(p.history||[]),{i:p.event,text,error}].slice(-6)
 }
 function aimed(p,o,meters,cone){
  const d=dist(p,o)
  const target=o.kind==='Shelf'||o.kind==='Main exit'||o.kind==='Witch'||!o.kind?0:-.44
  const dot=(facing(p,o)*Math.cos(p.pitch)+target*Math.sin(p.pitch))/Math.hypot(d,target)
  return d*R.metres<=meters&&visible(p,o)&&(dot>cone||d<.19||target<0&&d<.57&&facing(p,o)>d*.7&&p.pitch<.25)
 }
 function focus(p){
  const near=o=>aimed(p,o,R.reach,.79)
  return state.items.filter(o=>!o.shelf&&!o.flight&&near(o)).sort((a,b)=>dist(p,a)-dist(p,b))[0]
   ||shelves.find(o=>!state.searched.includes(o.id)&&near(o))
 }
 function interact(p){
  let o=focus(p)
  if(!o)return
  if(o.kind==='Shelf'){
   const shelf=o
   o=state.items.find(item=>item.shelf===shelf.id)
   if(!o){state.searched.push(shelf.id);return tell(p,'Searched shelf · empty')}
  }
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
  if(tools.includes(k)&&p.pipe||k==='Revolver'&&p.gun||k==='Bandage'&&p.wraps>=3)
   return tell(p,'Inventory full · Select the occupied slot and press Q to drop',true)
  if(o.shelf)state.searched.push(o.shelf)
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
  tell(p,'Picked up '+k+(o.shelf?' from shelf':'')+(k==='Hospital map'?' · Floor hints unlocked':''))
 }
 let dropId=0
 function drop(p){
  let kind,rounds
  if(p.slot===0&&p.gun){kind='Revolver';rounds=p.ammo;p.gun=false;p.ammo=0}
  else if(p.slot===1&&p.pipe){kind=p.tool||'Medical pipe';p.pipe=false;p.tool=null}
  else if(p.slot===2&&p.wraps){kind='Bandage';p.wraps--}
  else return tell(p,'Nothing equipped to drop',true)
  const speed=1.85*Math.cos(p.pitch)
  state.items.push({kind,rounds,id:'drop-'+(++dropId),x:p.x,y:p.y,z:p.z,height:.39,
   flight:{x:speed*Math.sin(p.a),y:-speed*Math.cos(p.a),v:.45+Math.sin(p.pitch)}})
  tell(p,'Dropped '+kind)
 }
 function advanceDrops(dt){
  for(const o of state.items){
   const v=o.flight
   if(!v)continue
   for(const k of ['x','y']){
    const next={...o,[k]:o[k]+v[k]*dt}
    if(maze.clearAt(next.x,next.y,floor(o)))o[k]=next[k]
    else v[k]*=-.36
   }
   o.height+=dt*(v.v-=4.8*dt)
   if(o.height<=0){
    o.height=0
    if(landings.has(tile(o))){
     const base=shafts.has(tile(o))?tile(o):tile(o)-area
     const middle=Math.floor(o.x)+.5
     o.x=eastLadders.has(base)?Math.min(middle,o.x):Math.max(middle,o.x)
    }
    if(Math.abs(v.v)<.55)delete o.flight
    else{v.v*=-.26;v.x*=.4;v.y*=.4}
   }
  }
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
   p.swing=now+R.swingTime
  }else return tell(p,'Equip a collected item')
  const e=state.enemies.filter(e=>e.hp>0&&aimed(p,e,fire?18:2,fire?.982:.68)).sort((a,b)=>dist(p,a)-dist(p,b))[0]
  if(!e)return
  if(!e.awake)e.awake=now
  e.flash=now+.16
  if(!fire){e.stun=now+R.stun;e.bite=0;e.mode='stunned'}
  e.hp-=R.shotDamage
  if(e.hp<=0){e.hp=0;e.died=now;e.mode='dead';e.bite=0}
  if(e.hp<=0&&e.boss)state.items.push({x:e.x,y:e.y,z:e.z,id:'eye',kind:relics[4]})
 }
 function move(p,input,dt,predict=false){
  if(!p.hp)return
  p.running=input.run===true;p.a=input.a;p.pitch=input.pitch;p.slot=input.slot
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
  const s=Math.sin(p.a),c=Math.cos(p.a),step=dt*R.speed*(input.run===true?1.4:1)/Math.max(1,Math.hypot(input.f,input.r))
  const x=p.x+(s*input.f+c*input.r)*step,y=p.y+(-c*input.f+s*input.r)*step
  if(maze.clearAt(x,p.y,floor(p)))p.x=x
  if(maze.clearAt(p.x,y,floor(p)))p.y=y
  if(predict)return
  if(p.trail.at(-1)!==tile(p)){
   p.trail.push(tile(p))
   if(p.trail.length>16)p.trail.shift()
  }
  if(input.drop!==p.drop){p.drop=input.drop;if(p.drop)drop(p)}
  if(input.pick!==p.pick){p.pick=input.pick;if(p.pick){interact(p);p.equipped=p.slot}}
  if(input.use!==p.use){
   const presses=Math.min(8,input.use-(p.use||0))
   p.use=input.use
   for(let i=0;i<presses;i++)use(p)
  }
 }
 const paths=new WeakMap()
 function tick(dt,inputs){
  if(state.end)return
  dt=Math.min(.05,dt);state.time+=dt
  const now=state.time
  inputs.forEach((input,i)=>{if(input)move(state.players[i],input,dt)})
  advanceDrops(dt)
  const alive=state.players.slice(0,inputs.length).filter(p=>p.hp)
  if(!alive.length){state.end='Signal lost';return}
  if(inputs.length===2&&alive.length===1){
   const fallen=state.players.find(p=>!p.hp),survivor=alive[0]
   if(!fallen.transferred){
    fallen.transferred=true
    survivor.ammo+=fallen.ammo;fallen.ammo=0
    survivor.tool ||= fallen.tool;survivor.gun ||= fallen.gun;survivor.pipe ||= fallen.pipe
   }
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
    if(nearby.some(v=>(dist(v.p,e)*R.metres<=R.wakeDistance*sense&&v.d[t]<=3*sense)||now>=16.32&&aimed(v.p,e,R.beamRange*sense,.965)))e.awake=now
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
   // Take a direct path if the entire body clears the walls. Use the
   // floor graph only to find a waypoint around an obstructed corner.
   let goal=p
   const samples=Math.ceil(dist(e,p)/.09)
   for(let j=1;j<=samples;j++){
    if(maze.clearAt(e.x+(p.x-e.x)*j/samples,e.y+(p.y-e.y)*j/samples,floor(e)))continue
    const next=neighbors[t].find(k=>d[k]===d[t]-1)
    goal=center(next??t)
    if(Math.abs(e.x-goal.x)>.29&&Math.abs(e.y-goal.y)>.29)goal=center(t)
    break
   }
   const len=dist(e,goal)||1,speed=Math.min(1,dt*R.speed*R.pursuit*(chase?1:.65)*(state.key?1.35:1)/len)
   e.a=Math.atan2(goal.x-e.x,e.y-goal.y)
   const x=e.x+(goal.x-e.x)*speed,y=e.y+(goal.y-e.y)*speed
   if(maze.clearAt(x,e.y,floor(e)))e.x=x
   if(maze.clearAt(e.x,y,floor(e)))e.y=y
  }
 }
 return {n,maze,state,beds,shelves,exitStep,tick,move,focus,tile,neighbors,visible,center}
}

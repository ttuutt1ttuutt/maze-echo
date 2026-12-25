import {routes,passage} from './routes.js'
import {dynamics} from './dynamics.js'
import {hospital} from './layout.js'
import {rules as R,relics} from './config.js'
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const floor=p=>Math.floor(p.z)
export const facing=(p,o)=>Math.sin(p.a)*(o.x-p.x)-Math.cos(p.a)*(o.y-p.y)
export function createWard(code,n){
 const area=n*n, maze=hospital(n,code), {walls,shafts,eastLadders,edge}=maze
 const rand=randomizer(code+'#ward'),roll=([a,b])=>a+Math.floor(rand()*(b-a+1))
 const tile=p=>Math.max(0,Math.min(n-1,Math.floor(p.x)))+n*Math.floor(p.y)+area*floor(p)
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
   const gate=cuts.get(edge(t%n,Math.floor(t/n)%n,horizontal?(sx>0?1:3):(sy>0?2:0),floor(a)))
   if(gate?.kind==='Door'){
    const at=horizontal?u:v
    if(pass.blocked(a.x+dx*at,a.y+dy*at,floor(a),1,.001))return false
   }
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
 // The north end of the central hall is reserved for a breaker on some floors.
 const panelFloors=Array.from({length:n},(_,z)=>z)
 const panels=[]
 const powerRand=randomizer(code+'#power')
 while(panels.length<Math.ceil(n*.45)){
  const z=panelFloors.splice(Math.floor(powerRand()*panelFloors.length),1)[0]
  panels.push({kind:'Breaker',id:'power-'+z,x:maze.px,y:.105,z:z+.5,mode:0,lights:[]})
 }
 const panelTiles=new Set(panels.map(tile))
 const available=all.filter(t=>!landings.has(t)&&!panelTiles.has(t)&&fromExit[t]>0)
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
  if(side!==undefined&&kind!=='Witch'&&kind!=='Rope'){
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
 place('Witch',upper,()=>rand(),true)
 place(relics[3],upper,t=>dead(t)*10000+gap[t]*3+fromExit[t]+rand(),true)
 const floors=Array.from({length:n-1},(_,i)=>i+1)
 for(let i=0;i<3;i++){
  const z=floors.splice(Math.floor(rand()*floors.length),1)[0]
  place(relics[i],on(z),t=>gap[t]*rand(),true)
 }
 place('Revolver',on(1),t=>-fromExit[t],true)
 place('Rope',available,t=>-fromExit[t],true)
 for(let z=1;z<n;z++){
  if(z>1&&rand()<R.pistolChance)place('Revolver',on(z))
  if(z<=2||rand()<R.ammoChance)place('Ammunition',on(z),t=>gap[t]*rand())
  if(rand()<R.pipeChance)place(tools[[0,0,1,0,2][z%5]],on(z))
 }
 const keyFloor=roll([0,n-1])
 place('Chest key',on(keyFloor).some(t=>gap[t]>=R.itemSpacing)?on(keyFloor):available,()=>rand(),true)
 for(let z=0;z<n;z++)if(rand()<R.bandageChance)place('Bandage',on(z),t=>dead(t)+rand())
 for(const o of items){
  if(o.kind==='Revolver')o.rounds=roll(R.pistolRounds)
  if(o.kind==='Ammunition')o.rounds=roll(R.boxRounds)
 }
 // Mount each pickup on the wall of its own cell, preserving item spacing.
 const shelves=[],beds=[]
 for(const o of items){
  const t=tile(o),side=anchors.get(t)??0
  const offset=amount=>{
   const c=center(t)
   o.x=c.x+dirs[side][0]*amount;o.y=c.y+dirs[side][1]*amount;o.side=side
  }
  if(o.kind==='Witch'){
   offset(.323);beds.push({...center(t),x:o.x,y:o.y,side,witch:true})
   offset(.218)
   o.height=.43;continue
  }
  if(o.kind===relics[3]){o.chest=true;o.height=.16;offset(.325);continue}
  if(!anchors.has(t)||o.kind==='Rope')continue
  if(tools.includes(o.kind)){offset(.27);o.lean=true;continue}
  if(o.kind==='Chest key'||o.kind==='Hospital map'||o.kind==='Radar')continue
  const rack=o.kind==='Revolver'||o.kind==='Ammunition'||rand()<.35
  offset(.39)
  shelves.push({...center(t),x:o.x,y:o.y,id:'mount-'+t,side,rack})
  o.height=rack?.526:.451
  o.mount=rack?'rack':'shelf'
 }
 const reserved=new Set([...shelves.map(tile),...panelTiles])
 const roomWall=t=>anchors.has(t)&&!reserved.has(t)&&gap[t]>0
 function spawn(t,boss){
  const side=anchors.get(t),pos=center(t)
  pos.x+=dirs[side][0]*.323;pos.y+=dirs[side][1]*.323
  const health=roll(boss?R.enhancedHits:R.ordinaryHits)
  reserved.add(t);beds.push({...pos,side})
  enemies.push({...center(t),boss,crawl:!boss&&enemies.length%2===1,hp:health,maxHp:health,mode:"dormant",awake:0,stun:0,attack:0,a:(side+2)*Math.PI/2})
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
 if(n===16){
  const extra=upper.filter(t=>roomWall(t)&&!beds.some(b=>floor(b)===floor(center(t))))
  spawn(extra[Math.floor(rand()*extra.length)],false)
 }
 // Place furniture away from occupied cells. The footprint plus the player
 // radius never reaches a cell centre line, keeping every graph edge walkable.
 const occupied=new Set([tile(start),...landings,...items.map(tile),...beds.map(tile),...panelTiles])
 let monitors=0,seatCount=0
 const {fixtures,cuts}=routes(maze,n,code,occupied,items,center,gap,distances)
 for(let z=0;z<n;z++){
  const list=maze.obstacles[z]=[]
  // Keep large fixtures parallel to their wall. Use the same footprints
  // for path clearance, predicted guest movement and authoritative physics.
  function solid(o,kind,width,depth){
   const rotated=o.side%2
   list.push({x:o.x,y:o.y,z:o.z,kind,w:rotated?depth:width,d:rotated?width:depth})
  }
  for(const b of beds)if(floor(b)===z)solid(b,'Bed',.65,.27)
  for(const o of shelves)if(floor(o)===z)solid(o,o.rack?'Rack':'Shelf',.55,.146)
  for(const o of items)if(o.chest&&floor(o)===z)solid(o,'Chest',.404,.276)
  for(const o of panels)if(floor(o)===z)solid({...o,x:o.x-.16},'Panel',.65,.13)
  const suites=maze.rooms.filter(r=>r.z===z)
  for(const room of suites){
   const desk=['RECEPTION','TRIAGE'].includes(room.name)
   if(!desk&&!['THEATRE','ICU'].includes(room.name)&&!room.name.startsWith('WARD'))continue
   if(!desk&&(monitors>=20||suites.filter(r=>r.fixture&&!r.fixture.desk).length>=Math.ceil(20/n)))continue
   for(let row=room.top;row<=room.bottom;row++){
    const t=z*area+row*n+(room.right?n-1:0)
    if(occupied.has(t))continue
    const inset=desk?.166:.087
    const fixture={x:room.right?n-inset:inset,y:row+.5,z:z+.5,side:1}
    room.fixture={...fixture,desk,design:desk?0:monitors++%4}
    solid(fixture,desk?'Desk':'Monitor',desk?.91:.33,desk?.25:.106)
    occupied.add(t)
    break
   }
  }
  for(const room of suites){
   if(seatCount>=30||list.filter(o=>o.kind==='Chair').length>=Math.ceil(30/n))continue
   const candidates=on(z).filter(t=>{
    const c=center(t)
    return !occupied.has(t)&&c.x>=room.a&&c.x<room.b+1&&c.y>=room.top&&c.y<room.bottom+1
   })
   if(!candidates.length)continue
   const c=center(candidates[roll([0,candidates.length-1])])
   const x=c.x+(room.right?-.33:.33),y=c.y+(c.y<room.top+1?.33:-.33)
   if(list.some(o=>Math.hypot(o.x-x,o.y-y)<.55))continue
   const chair={x,y,z:z+.5,w:.19,d:.27,kind:'Chair',cart:rand()<.45}
   if(!list.some(o=>Math.abs(o.x-x)<(o.w+chair.w)/2+.03&&Math.abs(o.y-y)<(o.d+chair.d)/2+.03)){
    chair.design=seatCount++%6;list.push(chair);occupied.add(tile(chair))
   }
  }
  const lights=[]
  for(let x=0;x<n;x++)for(let y=0;y<n;y++){
   const t=x+n*y+z*area
   if(!shafts.has(t)&&((x+y+z)%3===0||x===Math.floor(n/2)&&y%2===n%2))lights.push(t)
  }
  const panel=panels.find(o=>floor(o)===z)
  if(panel)for(let i=0;i<Math.min(3,Math.floor(n/2));i++)
   panel.lights.push(lights.splice(Math.floor(powerRand()*lights.length),1)[0])
 }
 items.push({...start,y:n-.07,kind:'Main exit',id:'exit'})
 const player=()=>({...start,trail:[tile(start)],a:0,pitch:0,hp:100,bag:[null,null,null],reserve:0,slot:3,shot:0,swing:0,hit:0,notice:'',until:0})
 const state={latches:{},ropes:0,refill:0,players:[player(),player()],time:0,panels,chestKey:false,unlocked:false,enemies,items,books:[],alarm:false,key:false,map:false,flags:[],radar:false,end:''}
 const chairs=maze.obstacles.flat().filter(o=>o.kind==='Chair')
 for(const list of [beds,shelves.filter(o=>o.rack),shelves.filter(o=>!o.rack)]){
  list.forEach((o,i)=>o.design=i%Math.max(2,Math.ceil(list.length/5)))
 }
 const pass=passage({maze,center,fixtures,chairs},state)
 function alert(e,p){
  e.awake||=state.time
  e.lastSeen=tile(p);e.seenUntil=state.time+5
  e.a=Math.atan2(p.x-e.x,e.y-p.y);e.waypoint=null
 }
 function impact(o,air){
  const source=state.players[air.owner]
  if(!source)return
  const range=1.8*(air.quiet?.48:1)
  for(const e of state.enemies){
   if(e.hp&&floor(o)===floor(e)&&dist(e,o)<range&&visible(e,o))alert(e,air.origin)
  }
 }
 const physics=dynamics({maze,pass,chairs,n,tile,fixtures,impact},state)
 const tell=(p,text,error=false)=>{
  p.notice=text;p.until=state.time+3;p.error=error;p.event=(p.event||0)+1
  p.history=[...(p.history||[]),{i:p.event,text,error}].slice(-6)
 }
 function aimed(p,o,meters,cone){
  const d=dist(p,o)
  const target=(o.kind==='Breaker'||o.kind==='Main exit'?0:(o.height??.06)-.5)+.17*(p.crouch||0)
  const dot=(facing(p,o)*Math.cos(p.pitch)+target*Math.sin(p.pitch))/Math.hypot(d,target)
  return d*R.metres<=meters&&visible(p,o)&&(dot>cone||d<.19||target<0&&d<.57&&facing(p,o)>d*.7&&p.pitch<.25)
 }
 function focus(p){
  const duct=pass.ductAt(p.x,p.y,floor(p))
  if(duct&&(p.x-duct.x)*duct.dx>=-.22)return duct
  const near=o=>aimed(p,o,R.reach,.79)
  const item=[...state.items,...state.panels].filter(o=>!o.flight&&near(o)).sort((a,b)=>dist(p,a)-dist(p,b))[0]
  const feature=fixtures.find(o=>floor(p)===floor(o)&&dist(p,o)<.82&&
   (tile(p)===o.t||tile(p)===o.u)&&(facing(p,o)>.58*dist(p,o)||dist(p,o)<.17))
  return feature&&(!item||dist(p,feature)<dist(p,item))?feature:item

 }
 function interact(p){
  let o=focus(p)
  if(!o)return
  if(o.edge)return pass.operate(p,o,tell,storeItem)
  const k=o.kind
  if(k==='Rope')state.ropes+=o.count||1
  if(k==='Breaker'){
   const wasOpen=o.mode>0
   o.mode=o.mode===2?1:o.mode+1
   return tell(p,o.mode===2?'Local circuit on · '+o.lights.length+' lamps':wasOpen?'Local circuit off':'Cover open · E to switch on')
  }
  if(k==='Chest key')state.chestKey=true
  if(o.chest&&!state.unlocked){
   if(!state.chestKey)return tell(p,'Locked · Find the chest key',true)
   state.unlocked=true;o.height=.27
   return tell(p,'Chest unlocked · E to take the crystal')
  }
  if(k==='Main exit'){
   if(state.key)state.end='Escaped'
   else tell(p,'Locked · Find the Master Ward Key')
   return
  }
  if(k==='Witch'){
   o.look=state.players.indexOf(p);o.until=state.time+3
   if(state.key)tell(p,'Back to the main exit on floor 1.')
   else if(state.books.length<5)tell(p,'The eye, three books, the crystal… '+(5-state.books.length)+' still missing.')
   else{state.books=[];state.key=true;tell(p,'Master Ward Key · Return to the exit on floor 1')}
   return
  }
  if(tools.includes(k)||k==='Revolver'||k==='Bandage'){
   const slot=storeItem(p,{kind:k,rounds:o.rounds,count:1})
   if(slot<0)return tell(p,'Inventory full · Select a slot and press Q to drop',true)
   p.slot=slot
  }
  if(relics.includes(k))state.books.push(k)
  if(k==='Hospital map')state.map=true
  if(k==='Radar')state.radar=true
  if(k===relics[4])state.alarm=true
  if(k==='Ammunition'){
   const recipient=gun(p)?p:state.players.find(q=>q.hp&&gun(q))||p
   const weapon=gun(recipient)
   if(weapon)weapon.rounds+=o.rounds
   else recipient.reserve+=o.rounds
   if(recipient!==p)tell(recipient,'Ammunition from partner')
  }
  state.items.splice(state.items.indexOf(o),1)
  tell(p,'Picked up '+k+(k==='Hospital map'?' · Full plans unlocked · M to inspect':''))
 }
 function gun(p){
  const active=p.bag[p.slot]
  return active?.kind==='Revolver'?active:p.bag.find(o=>o?.kind==='Revolver')
 }
 function storeItem(p,item){
  if(item.kind==='Bandage'){
   const stack=p.bag.findIndex(o=>o?.kind==='Bandage')
   if(stack>=0){
    if(p.bag[stack].count+item.count>3)return -1
    p.bag[stack].count+=item.count
    return stack
   }
  }
  const i=p.bag.indexOf(null)
  if(i<0)return -1
  if(item.kind==='Revolver'){item.rounds+=p.reserve;p.reserve=0}
  p.bag[i]=item
  return i
 }
 let dropId=0
 function drop(p){
  const item=p.bag[p.slot]
  if(!item)return tell(p,'Nothing equipped to drop',true)
  const {kind,rounds}=item
  if(--item.count===0)p.bag[p.slot]=null
  const speed=1.58*Math.cos(p.pitch)
  state.items.push({kind,rounds,id:'drop-'+(++dropId),x:p.x,y:p.y,z:p.z,height:.39-.17*(p.crouch||0),
   vx:speed*Math.sin(p.a),vy:-speed*Math.cos(p.a),spin:-p.a||0,
   flight:{v:.29+1.15*Math.sin(p.pitch),turn:.42,owner:state.players.indexOf(p),
    origin:{x:p.x,y:p.y,z:p.z},quiet:p.crouch>.5}})
  tell(p,'Dropped '+kind)
 }
 function use(p){
  const now=state.time
  const item=p.bag[p.slot]
  if(item?.kind==='Bandage'){
   if(p.hp>=100&&!p.bleed)return tell(p,'Already at full health')
   if(--item.count===0)p.bag[p.slot]=null
   p.hp=Math.min(100,p.hp+R.bandageHeal);p.heal=now;p.bleed=0;return
  }
  const fire=item?.kind==='Revolver'
  if(fire){
   if(p.shot>now)return
   if(!item.rounds)return tell(p,'Empty chamber')
   item.rounds--;p.shot=now+R.shotDelay
  }else if(tools.includes(item?.kind)){
   if(p.melee>now)return
   p.melee=now+R.meleeDelay
   p.swing=now+R.swingTime
  }else return tell(p,'Equip a collected item')
  // Sample the length of the prone torso, from the hips to the head.
  // Test against the sight ray in 3D, including downward shots.
  function hit(e){
   if(!e.hp||!visible(p,e))return false
   const d=dist(p,e)
   if(!fire)return d*R.metres<=2&&(d<.2||facing(p,e)>d*.52)
   if(d<.18)return true
   const low=e.crawl&&e.awake&&now-e.awake>=R.wakeTime
   for(const offset of low?[0,.16,.32,.46]:[0]){
    const dx=e.x+Math.sin(e.a)*offset-p.x,dy=e.y-Math.cos(e.a)*offset-p.y
    const range=Math.hypot(dx,dy),forward=dx*Math.sin(p.a)-dy*Math.cos(p.a)
    if(forward<=0||range*R.metres>18||Math.abs(dx*Math.cos(p.a)+dy*Math.sin(p.a))>.14)continue
    const height=.5-.17*(p.crouch||0)+Math.tan(p.pitch)*forward
    if(height>=-.025&&height<=(low?.41:e.boss?.82:.66))return true
   }
   return false
  }
  const e=state.enemies.filter(hit).sort((a,b)=>dist(p,a)-dist(p,b))[0]
  if(fire){
   const x=p.x-Math.sin(p.a)*.037,y=p.y+Math.cos(p.a)*.037
   if(maze.clearAt(x,y,floor(p))&&!pass.blocked(x,y,floor(p),p.crouch)){p.x=x;p.y=y}
  }
  if(!e)return
  alert(e,p)
  e.flash=now+.16
  if(!fire){e.stun=now+R.stun;e.bite=0;e.mode='stunned'}
  e.hp-=R.shotDamage
  if(e.hp<=0){e.climb=null;e.z=floor(e)+.5;e.hp=0;e.died=now;e.mode='dead';e.bite=0;e.impact=p.a}
  if(e.hp<=0&&e.boss&&!e.eyeDropped){e.eyeDropped=true;state.items.push({x:e.x,y:e.y,z:e.z,id:'eye',kind:relics[4]})}
 }
 function move(p,input,dt,predict=false){
  if(!p.hp)return
  if(p.travel){pass.travel(p,dt,predict);return}
  const duct=pass.ductAt(p.x,p.y,floor(p))
  const underneath=p.crouch>=.8&&fixtures.some(o=>o.kind==='Fallen cabinet'&&floor(o)===floor(p)&&pass.near(o,p.x,p.y,.30))
  p.crouch=(p.crouch||0)+((duct||underneath||input.crouch===true?1:0)-(p.crouch||0))*(1-Math.exp(-dt*12))
  p.running=input.run===true&&p.crouch<.1;p.a=input.a;p.pitch=input.pitch;p.slot=input.slot
  if(!predict&&Number.isSafeInteger(input.mark)&&input.mark>(p.mark||0)){
   p.mark=input.mark
   const t=input.flag
   if(Number.isInteger(t)&&t>=0&&t<n*area){
    const i=state.flags.indexOf(t)
    if(i>=0)state.flags.splice(i,1)
    else state.flags.push(t)
   }
  }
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
  const s=Math.sin(p.a),c=Math.cos(p.a),step=dt*R.speed*(p.running?1.4:1-.48*p.crouch)/Math.max(1,Math.hypot(input.f,input.r))
  const x=p.x+(s*input.f+c*input.r)*step,y=p.y+(-c*input.f+s*input.r)*step
  physics.push(p,x-p.x,y-p.y,predict)
  const free=(x,y)=>pass.ductAt(x,y,floor(p))||
   (maze.clearAt(x,y,floor(p))&&!pass.blocked(x,y,floor(p),p.crouch))
  if(free(x,p.y))p.x=x
  if(free(p.x,y))p.y=y
  if(predict)return
  if(p.trail.at(-1)!==tile(p)){
   p.trail.push(tile(p))
   if(p.trail.length>16)p.trail.shift()
  }
  if(duct&&(p.x-duct.x)*duct.dx>0){
   if(input.pick!==p.pick){p.pick=input.pick;if(p.pick)interact(p)}
   p.drop=input.drop;p.use=input.use
   return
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
  physics.advance(dt)
  for(const p of state.players)if(p.hp&&p.bleed&&now>=p.bleed){
   p.hp=Math.max(0,p.hp-roll([1,3]));p.bleed+=8;p.hit=now+.22
  }
  const alive=state.players.slice(0,inputs.length).filter(p=>p.hp)
  if(!alive.length){state.end='Signal lost';return}
  if(inputs.length===2&&alive.length===1){
   const fallen=state.players.find(p=>!p.hp),survivor=alive[0]
   if(!fallen.transferred){
    fallen.transferred=true
    const weapon=gun(survivor)
    if(weapon)weapon.rounds+=fallen.reserve
    else survivor.reserve+=fallen.reserve
    fallen.reserve=0
    fallen.bag.forEach((o,i)=>{
     if(!o)return
     if(storeItem(survivor,o)<0){
      for(let j=0;j<o.count;j++)state.items.push({kind:o.kind,rounds:o.rounds,id:'drop-'+(++dropId),x:fallen.x,y:fallen.y,z:fallen.z})
     }
     fallen.bag[i]=null
    })
   }
  }
  for(const p of alive)if(!p.bleed&&p.heal!==now&&p.hp<100&&now-p.hit>=R.regenDelay-.45)
   p.hp=Math.min(100,p.hp+dt*R.regenRate)
  const targets=alive.filter(p=>!p.climb&&!p.travel&&p.x>=0&&p.x<n).map(p=>{
   const root=tile(p)
   const old=paths.get(p)
   if(old?.root===root)return old
   const path={p,root,d:distances(root,true)}
   paths.set(p,path)
   return path
  })
  for(const e of state.enemies){
   if(!e.hp&&e.died&&now-e.died>=(state.key?R.enragedRevive:R.revive)){
    Object.assign(e,{hp:e.maxHp,awake:now,mode:'waking',rising:true,seenUntil:0,attack:0,bite:0,waypoint:null})
    delete e.died;delete e.vx;delete e.vy
   }
   if(e.hp<=0||e.stun>now)continue
   if(e.climb){
    const c=e.climb
    c.t=Math.min(1,c.t+dt*(state.key?1.5:1)/1.6)
    e.z=c.from+c.dir*c.t*c.t*(3-2*c.t)
    if(c.t===1){e.climb=null;e.waypoint=null}
    continue
   }
   const t=tile(e),sense=state.alarm?1.55:1
   const nearby=targets.filter(v=>v.d[t]>=0).sort((a,b)=>a.d[t]-b.d[t])

   if(!e.awake){
    if(state.key||nearby.some(v=>floor(v.p)===floor(e)&&((dist(v.p,e)*R.metres<=R.wakeDistance*sense*(1-.55*(v.p.crouch||0))&&v.d[t]<=3*sense)||now>=16.32&&aimed(v.p,e,R.beamRange*sense,.965))))e.awake=now
    else continue
   }
   if(now-e.awake<R.wakeTime){e.mode='waking';continue}
   e.rising=false
   if(e.bite){
    if(now<e.bite)continue
    const victim=state.players[e.victim]
    if(victim.hp&&!victim.climb&&!victim.travel&&dist(e,victim)*R.metres<=R.swipeDistance&&visible(e,victim)&&facing(e,victim)>=0){
     victim.hp=Math.max(0,victim.hp-roll(state.key?[35,42]:R.swipeDamage));victim.bleed||=now+8;victim.hit=now+.45
    }
    e.bite=0;e.snap=now;e.attack=now+R.swipeCooldown
   }
   if(now<(e.snap??-1)+R.recovery){e.mode=now-e.snap<.16?'bite':'recover';continue}
   // Close contact overrides the sight cone. Crouching muffles movement.
   const target=nearby.find(({p})=>visible(e,p)&&(
    dist(e,p)<.94*(1-.55*(p.crouch||0))||
    dist(e,p)<=8*sense*(1-.35*(p.crouch||0))&&facing(e,p)>=dist(e,p)*.574))
   if(target){
    e.lastSeen=target.root;e.seenUntil=now+5
    e.waypoint=null
   }
   if(!target)for(const q of alive){
    if(q.climb&&e.seenUntil>now&&e.lastSeen===tile(q)&&visible(e,q)&&facing(e,q)>=dist(e,q)*.574){
     e.lastSeen+=q.climb.dir*area;e.seenUntil=now+7
    }
   }
   const tracking=!target&&now<e.seenUntil&&e.lastSeen!==t
   const chase=!!target||tracking
   let p,d
   if(chase){
    p=target?.p??center(e.lastSeen);d=target?.d??distances(e.lastSeen,true)
    if(target&&dist(p,e)*R.metres<=R.swipeDistance&&visible(e,p)){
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
   if(floor(e)!==floor(p)){
    const next=[...neighbors[t],...(shafts.has(t)?[t+area]:[]),...(shafts.has(t-area)?[t-area]:[])].find(k=>d[k]===d[t]-1)
    if(Math.abs(next-t)===area){
     const base=Math.min(t,next),side=eastLadders.has(base)?1:-1
     goal=center(t);goal.x+=side*.24
     if(dist(e,goal)<.065){
      e.mode='climbing';e.a=side*Math.PI/2;e.climb={from:e.z,dir:Math.sign(next-t),t:0}
      continue
     }
    }else goal=center(next??t)
   }
   const samples=floor(e)===floor(p)?Math.ceil(dist(e,p)/.09):0
   for(let j=1;j<=samples;j++){
    const sx=e.x+(p.x-e.x)*j/samples,sy=e.y+(p.y-e.y)*j/samples
    if(maze.clearAt(sx,sy,floor(e))&&!pass.blocked(sx,sy,floor(e),1))continue
    const next=neighbors[t].find(k=>d[k]===d[t]-1)
    goal=center(next??t)
    if(Math.abs(e.x-goal.x)>.29&&Math.abs(e.y-goal.y)>.29)goal=center(t)
    break
   }
   const len=dist(e,goal)||1,speed=Math.min(1,dt*R.speed*R.pursuit*(chase?1:.65)*(state.key?1.5:1)/len)
   e.a=Math.atan2(goal.x-e.x,e.y-goal.y)
   const x=e.x+(goal.x-e.x)*speed,y=e.y+(goal.y-e.y)*speed
   const gate=fixtures.find(o=>o.kind==='Door'&&floor(o)===floor(e)&&pass.near(o,x,y,.24))
   if(gate&&!pass.controls(gate).open){state.latches[gate.id]={open:true,at:now};continue}
   if(maze.clearAt(x,e.y,floor(e))&&!pass.blocked(x,e.y,floor(e),1))e.x=x
   if(maze.clearAt(e.x,y,floor(e))&&!pass.blocked(e.x,y,floor(e),1))e.y=y
  }
 }
 return {n,maze,state,fixtures,cuts,pass,chairs,beds,shelves,exitStep,tick,move,focus,tile,neighbors,visible,center}
}

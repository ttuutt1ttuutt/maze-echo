// Run from the repository root with node tests/ward.mjs.
import {Group} from "../vendor/three.js"
import {collapse} from "../ward/ragdoll.js"
import {motion} from '../ward/motion.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInThisContext} from 'node:vm'
import {createWard,floor,dist} from '../ward/game.js'
import {rules,relics} from '../ward/config.js'
runInThisContext(readFileSync('maze.js','utf8'))
// One second without an acknowledgement must not freeze a 240 Hz client.
{
 const game=createWard('fast-screen',5),client=motion(game)
 for(let i=0;i<240;i++)client.predict({a:i/240,pitch:0,f:0,r:0,pick:0,use:0,slot:3},1/240)
 assert.equal(game.state.players[1].a,239/240)
}
// Delay a host snapshot, then deliver duplicate inputs and an old snapshot.
{
 const host=createWard('sync',5),guest=createWard('sync',5)
 const server=motion(host),client=motion(guest)
 const pos=()=>guest.state.players[1]
 const origin={...pos()}
 const input={a:0,pitch:0,f:1,r:0,pick:0,use:0,slot:3}
 for(let i=0;i<10;i++)client.predict(input,1/60)
 server.apply(client.steps())
 const snapshot=structuredClone(host.state)
 for(let i=0;i<14;i++)client.predict(input,1/60)
 const y=pos().y
 assert.ok(Math.abs(origin.y-y-rules.speed*.4)<1e-8)
 client.reconcile(snapshot,server.ack())
 assert.equal(pos().y,y)
 server.apply(client.steps())
 server.apply(client.steps())
 assert.equal(server.ack(),24)
 assert.equal(host.state.players[1].y,y)
 client.reconcile(structuredClone(host.state),server.ack())
 client.reconcile(snapshot,10)
 assert.equal(pos().y,y)
 assert.equal(client.steps().length,0)
}
for(const n of [5,8,12,16])for(let i=0;i<(n>8?4:80);i++){
 const g=createWard('tape'+i,n),s=g.state
 for(const group of [g.chairs,g.beds,g.shelves.filter(o=>o.rack),g.shelves.filter(o=>!o.rack),
    g.maze.rooms.map(o=>o.fixture).filter(o=>o&&!o.desk)]){
  const count=new Map()
  for(const o of group){
   count.set(o.design,(count.get(o.design)||0)+1)
   assert(count.get(o.design)<=5)
  }
 }
 for(const o of g.fixtures.filter(o=>o.other!=null)){
  const pair=g.fixtures[o.other]
  assert.equal(pair.other,o.id)
  assert.equal(pair.kind,o.kind)
  assert.equal(pair.t%(n*n),o.t%(n*n))
  assert(o.lower?o.z<pair.z:o.z>pair.z)
 }
 const visited=new Set([g.tile(s.players[0])])
 for(const t of visited){
  for(const j of g.neighbors[t])visited.add(j)
  if(g.maze.shafts.has(t))visited.add(t+n*n)
  if(g.maze.shafts.has(t-n*n))visited.add(t-n*n)
 }
 assert.equal(visited.size,n**3)
 for(let start=0;start<n**3;start++){
  let t=start,steps=0
  while(g.exitStep[t]!==undefined){
   const next=g.exitStep[t]
   assert(g.neighbors[t].includes(next)||Math.abs(next-t)===n*n&&g.maze.shafts.has(Math.min(t,next)))
   t=next;assert(++steps<n**3)
  }
  assert.equal(t,g.tile(s.players[0]))
 }
 for(const k of [...relics.slice(0,4),'Witch','Hospital map','Radar','Main exit'])
  assert.equal(s.items.filter(o=>o.kind===k).length,1)
 assert(s.items.some(o=>o.kind==="Medical pipe"&&floor(o)===0))
 assert.equal(s.enemies.filter(e=>e.boss).length,1)
 assert.equal(s.enemies.length,Math.ceil(n/2)+(n===16?1:0))
 assert(s.panels.length>0&&s.panels.length<n)
 for(const box of s.panels){
  assert(box.lights.length>=2&&box.lights.length<=3)
  assert(box.lights.every(t=>Math.floor(t/(n*n))===floor(box)))
 }
 for(let z=0;z<n;z+=2){
  assert(s.enemies.some(e=>floor(e)>=z&&floor(e)<z+2))
 }
 const occupied=new Set(s.items.filter(o=>o.kind!=='Main exit').map(g.tile))
 for(const t of occupied){
  let near=new Set([t])
  for(let k=1;k<rules.itemSpacing;k++)near=new Set([...near,...[...near].flatMap(i=>g.neighbors[i])])
  for(const i of near)assert(i===t||!occupied.has(i))
 }
 assert(s.items.filter(o=>o.kind==='Ammunition').length>=2)
}
const g=createWard('night',5),s=g.state,p=s.players[0],boss=s.enemies[0]
const input={a:0,pitch:0,f:0,r:0,pick:0,use:0,slot:3}
function tick(n=1){for(let i=0;i<n;i++)g.tick(.05,[input])}
function take(k){
 const o=s.items.find(i=>i.kind===k)
 assert(o,k)
 const target=o
 Object.assign(p,{x:target.x,y:target.y+.04,z:target.z})
 input.pick++;tick()
}
input.f=-1;tick(15);assert(p.y<5-.18)
input.f=0;input.a=Math.PI;input.pick++;tick();assert(!s.end)
input.a=0
take('Hospital map');take('Radar');assert(s.map&&s.radar)
take('Revolver');take('Ammunition');take('Ammunition')
take('Witch');assert(!s.key)
take(relics[3]);assert(!s.unlocked&&!s.books.includes(relics[3]))
take('Chest key');assert(s.chestKey)
take(relics[3]);assert(s.unlocked&&!s.books.includes(relics[3]))
for(const k of relics.slice(0,4))take(k)
s.enemies.slice(1).forEach(e=>e.hp=0)
Object.assign(p,{x:boss.x,y:boss.y+.08,z:boss.z,hp:100})
input.slot=0
while(boss.hp>0&&p.bag[0].rounds){input.use++;tick(8)}
assert.equal(boss.hp,0)
const eye=s.items.find(o=>o.kind===relics[4])
assert(eye&&dist(eye,boss)===0)
take(relics[4]);assert.equal(new Set(s.books).size,5)
take('Witch');assert(s.key&&!s.books.length)
Object.assign(p,{x:g.maze.px,y:g.maze.py,z:.5})
input.a=Math.PI;input.pick++;tick();assert.equal(s.end,'Escaped')
console.log('Ward generation, collision, objectives and escape passed')

// Contact, elapsed-time effects and damage must respect walls and cooldowns.
const arena=createWard('watch',5),a=arena.state,h=a.players[0],mob=a.enemies[1]
a.enemies.forEach(m=>m.hp=0)
Object.assign(mob,{hp:3,a:Math.PI,x:h.x,y:h.y-1,z:h.z})
const control={a:0,pitch:0,f:0,r:0,pick:0,use:0,slot:3}
const advance=steps=>{for(let j=0;j<steps;j++)arena.tick(.05,[control])}
advance(34)
assert(mob.awake&&dist(mob,h)===1)
advance(7)
const startRange=dist(mob,h)
advance(1)
assert(Math.abs(startRange-dist(mob,h)-.05*rules.speed*.4)<1e-8)
advance(6)
h.bag[1]={kind:'Medical pipe',count:1};control.slot=1;control.use++
advance(1)
const before=dist(mob,h),swung=h.swing
assert.equal(mob.stun,a.time+rules.stun)
assert.equal(swung,a.time+rules.swingTime)
control.use++;advance(1)
assert.equal(dist(mob,h),before);assert.equal(h.swing,swung);assert.equal(mob.hp,2)
advance(19)
assert(h.hp>=70&&h.hp<=75)
const wounded=h.hp
advance(10)
assert.equal(h.hp,wounded)
control.slot=2;h.bag[2]={kind:'Bandage',count:1};control.use++;advance(1)
assert(h.hp===100&&!h.bag[2])
const left=arena.neighbors.findIndex((v,i)=>i%5<4&&!v.includes(i+1))
Object.assign(h,arena.center(left));Object.assign(mob,arena.center(left+1))
assert(!arena.visible(h,mob))
h.bag[0]={kind:'Revolver',rounds:2,count:1};control.slot=0;control.a=Math.PI/2;control.use++
advance(1)
assert(h.bag[0].rounds===1&&mob.hp===2)
console.log('Wake-up, stun, healing, swipe cooldown and blocked shots passed')

// Both ladder orientations work with W. Holding W at the landing must
// not automatically send the player back down.
for(const t of g.maze.shafts){
 const east=g.maze.eastLadders.has(t),q={...g.center(t),hp:100}
 q.x+=east?.26:-.26
 const climb={...control,a:east?Math.PI/2:-Math.PI/2,f:1,pitch:0}
 const step=()=>g.move(q,climb,.025,true)
 const z=q.z
 step();assert(q.climb&&q.z>z&&q.z<z+.025)
 for(let i=0;i<45;i++)step()
 assert.equal(q.z,z+1)
 climb.f=0;step();climb.f=1
 for(let i=0;i<41;i++)step()
 assert.equal(q.z,z)
 climb.f=0;step();climb.a=0;climb.pitch=Math.PI/3
 for(let i=0;i<41;i++)step()
 assert.equal(q.z,z+1)
 climb.pitch=0;step();climb.pitch=-Math.PI/3
 for(let i=0;i<41;i++)step()
 assert.equal(q.z,z)
}
assert(s.alarm&&s.key)
assert(g.maze.rooms.some(r=>r.name==='TRIAGE'))
assert(g.maze.rooms.some(r=>r.name==='THEATRE'))
Object.assign(h,{...arena.center(22),hp:100})
Object.assign(mob,{...arena.center(22),y:h.y-.4,a:Math.PI,awake:.01,attack:0,stun:0,bite:0,snap:0})
advance(1);assert.equal(mob.mode,'windup')
h.y+=.25;advance(11)
assert.equal(h.hp,100);assert(['bite','recover'].includes(mob.mode))
mob.hp=0;h.hp=22;h.hit=a.time+.45
advance(139);assert.equal(h.hp,22)
advance(21);assert(h.hp>=23.9&&h.hp<=24.2)
advance(800);assert.equal(h.hp,100)
console.log('Dual ladder controls, landing latch, bite dodge and regeneration passed')

// An off-axis target three cells down the spine is outside initial hearing.
{
 const ward=createWard('lockdown',5),state=ward.state,player=state.players[0]
 const enemy=state.enemies[1]
 state.enemies.forEach(e=>e.hp=0)
 Object.assign(enemy,{...ward.center(7),hp:2})
 const wait={a:Math.PI,pitch:0,f:0,r:0,slot:3,pick:0,use:0}
 const step=()=>ward.tick(.05,[wait])
 step();assert.equal(enemy.mode,'dormant')
 state.alarm=true;step();assert.equal(enemy.mode,'waking')
 enemy.awake=-2;enemy.a=0
 step();assert.equal(enemy.mode,'patrol')
 enemy.a=Math.PI
 step();assert.equal(enemy.mode,'chase')
 Object.assign(player,ward.center(47))
 step();assert.equal(enemy.mode,'chase')
 const before={...enemy}
 step();const normal=dist(before,enemy)
 state.key=true
 const from={...enemy}
 step();assert(Math.abs(dist(from,enemy)-normal*1.5)<1e-8)
}
console.log('Hearing escalation and extraction patrol speed passed')

// Inventory failures leave world objects intact. A weapon can be handed
// back after a ballistic drop without minting any ammunition.
{
 const world=createWard('exchange',8),state=world.state,me=state.players[0]
 const keys={a:0,pitch:0,f:0,r:0,slot:0,pick:0,use:0,drop:0}
 const run=frames=>{while(frames--)world.tick(.025,[keys])}
 me.bag[0]={kind:'Revolver',rounds:7,count:1}
 keys.drop++;run(1)
 const gun=state.items.find(o=>o.id.startsWith('drop-'))
 run(5);assert(Math.abs(gun.roll)>.05&&Math.abs(gun.roll)<.2)
 assert(gun.flight&&gun.height>0&&gun.rounds===7&&!me.bag[0])
 run(65)
 assert(Math.abs(Math.sin(gun.roll))<.01)
 assert(!gun.flight&&!gun.height&&world.maze.clearAt(gun.x,gun.y,floor(gun)))
 assert(gun.y<me.y-.75)
 Object.assign(me,{x:gun.x,y:gun.y+.08})
 keys.pick++;run(1)
 assert(me.bag[0].rounds===7&&!state.items.includes(gun))
 const spare=state.items.find(o=>o.kind==='Revolver')
 Object.assign(me,{x:spare.x,y:spare.y+.05,z:spare.z})
 keys.pick++;run(1)
 assert.equal(me.bag[1].rounds,spare.rounds)
 keys.slot=1;keys.use++;run(1)
 assert.equal(me.bag[1].rounds,spare.rounds-1)
 assert.equal(me.bag[0].rounds,7)
 keys.slot=0;keys.drop++;run(1)
 assert(!me.bag[0]&&me.bag[1].kind==='Revolver')
 function collect(kind){
  const o={kind,x:me.x,y:me.y-.04,z:me.z}
  state.items.unshift(o)
  keys.pick++;run(1)
  return o
 }
 collect('Crowbar');collect('Medical pipe')
 assert.deepEqual(me.bag.map(o=>o.kind),['Crowbar','Revolver','Medical pipe'])
 const extra=collect('Bandage')
 assert(me.error&&me.notice.includes('Inventory full')&&state.items.includes(extra))
 keys.slot=0;keys.drop++;run(1)
 keys.pick++;run(1)
 assert.equal(me.bag[0].kind,'Bandage')
 collect('Bandage')
 assert.equal(me.bag[0].count,2)
 const book=state.items.find(o=>o.mount&&relics.includes(o.kind))
 Object.assign(me,world.center(world.tile(book)))
 keys.a=book.side*Math.PI/2
 assert.equal(world.focus(me),book)
 keys.pick++;run(1)
 assert(state.books.includes(book.kind))
 assert(!state.items.includes(book)&&!me.error)
 const panel=state.panels[0]
 Object.assign(me,world.center(world.tile(panel)));keys.a=0
 for(const mode of [1,2,1]){
  keys.pick++;run(1)
  assert.equal(panel.mode,mode)
  assert(state.panels.slice(1).every(box=>box.mode===0))
 }
 assert(state.enemies.some(e=>e.crawl))
 for(const b of world.beds){
  assert(world.maze.walls.has(world.maze.edge(Math.floor(b.x),Math.floor(b.y),b.side,floor(b))))
  assert(!world.maze.shafts.has(world.tile(b))&&!world.maze.shafts.has(world.tile(b)-64))
 }
}
{
 const world=createWard('direct',8),state=world.state,me=state.players[0],e=state.enemies[1]
 Object.assign(me,world.center(9))
 Object.assign(e,world.center(0),{awake:-3,hp:1,a:Math.PI*.75})
 const keys={...control,a:-Math.PI/4,slot:1,use:0}
 world.tick(.04,[keys])
 assert(e.x>.5&&Math.abs(e.x-e.y)<1e-6)
 me.bag[1]={kind:'Medical pipe',count:1}
 Object.assign(me,{x:e.x+.29,y:e.y+.29})
 keys.use++;world.tick(.04,[keys])
 assert.equal(e.hp,0);assert.equal(e.mode,'dead');assert(e.died>0)
}
console.log('Drops, inventory limits, direct shelf pickups, wall beds, diagonal chase and death passed')

for(const distance of [.6,1.5,2.2])for(const angle of [Math.PI,Math.PI/2]){
 const g=createWard('crawler',8),{players,enemies}=g.state,p=players[0],e=enemies[1]
 p.bag[0]={kind:'Revolver',rounds:3,count:1}
 Object.assign(e,{x:p.x,y:p.y-distance,z:p.z,hp:3,crawl:true,a:angle,awake:-3})
 const keys={...control,a:0,pitch:-Math.atan2(.24,distance),slot:0,use:1}
 const origin=p.y
 g.tick(.02,[keys])
 assert.equal(e.hp,2)
 assert(p.y>origin)
 g.tick(.02,[{...keys,use:2}])
 assert.equal(p.bag[0].rounds,2)
}
for(const n of [5,8,12,16]){
 const g=createWard('carts',n)
 for(const list of g.maze.obstacles)for(const [i,o] of list.entries()){
  assert(!g.maze.clearAt(o.x,o.y,floor(o)),o.kind)
  assert(!g.maze.shafts.has(g.tile(o))&&!g.maze.shafts.has(g.tile(o)-n*n))
  for(const q of list.slice(i+1))
   assert(Math.abs(q.x-o.x)>=(q.w+o.w)/2||Math.abs(q.y-o.y)>=(q.d+o.d)/2)
 }
 for(const [t,neighbors] of g.neighbors.entries()){
  const a=g.center(t)
  for(const u of neighbors){
   const b=g.center(u)
   for(const f of [0,.25,.5,.75])
    assert(g.maze.clearAt(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,floor(a)))
  }
 }
}
console.log('Crawler targeting, recoil, shot timing and furniture clearance passed')

for(const crawl of [true,false]){
 const g=createWard('fall',5),body=new Group()
 function child(parent){
  const part=new Group()
  parent.add(part)
  return part
 }
 const legs=[child(body),child(body)]
 const rig={body,legs,knees:legs.map(child),arms:[child(body),child(body)],head:child(body)}
 const e={...g.state.players[0],crawl,died:1,impact:0}
 collapse(rig,e,1,g.maze)
 const initial=rig.joints.head.point.y
 collapse(rig,e,4,g.maze)
 assert.equal(rig.joints.frame,132)
 assert(rig.joints.head.point.y<initial&&rig.joints.head.point.y<.1)
 for(const {point,r} of rig.joints.points)assert(point.y>=r)
 const settled=body.position.clone()
 collapse(rig,e,100,g.maze)
 assert(body.position.equals(settled))
}
console.log('Standing and crawling ragdolls settle and stay on the floor')

{
 const host=createWard('flags',5),guest=createWard('flags',5)
 const client=motion(guest),server=motion(host)
 const map=host.state.items.find(o=>o.kind==='Hospital map')
 Object.assign(host.state.players[1],{x:map.x,y:map.y+.04,z:map.z})
 for(const mark of [1,2]){
  client.predict({...input,slot:3,f:0,pick:1,use:0,mark,flag:74},.02)
  server.apply(client.steps())
  server.apply(client.steps())
  client.reconcile(structuredClone(host.state),server.ack())
  for(const g of [host,guest]){
   assert(g.state.map)
   assert.deepEqual(g.state.flags,mark===1?[74]:[])
  }
 }
}
console.log('Guest map pickup and shared flag placement/removal passed')

// Compact updates must preserve the seeded item list after removals and drops.
{
 const host=createWard('compact',16),guest=createWard('compact',16)
 const server=motion(host),client=motion(guest),p=host.state.players[1]
 const oldSize=JSON.stringify(host.state).length
 const compactSize=JSON.stringify(server.snapshot()).length
 assert(compactSize<oldSize)
 console.log('Expert snapshot bytes:',oldSize,'to',compactSize)
 const gun=host.state.items.find(o=>o.kind==='Revolver')
 Object.assign(p,{x:gun.x,y:gun.y+.04,z:gun.z})
 for(const drop of [0,1]){
  client.predict({a:0,pitch:0,f:0,r:0,slot:0,pick:1,use:0,drop},.02)
  assert.equal(server.apply(client.steps()),true)
  assert.equal(server.apply(client.steps()),false)
  client.reconcile(JSON.parse(JSON.stringify(server.snapshot())),server.ack())
  assert.deepEqual(guest.state.items,host.state.items)
 }
 assert.equal(host.state.items.filter(o=>o.id.startsWith('drop-')).length,1)
}

{
 const g=createWard('crouch',5),p=g.state.players[0]
 const keys={...control,slot:0,crouch:true,run:true,use:0}
 p.bag[0]={kind:'Crowbar',count:1}
 g.move(p,keys,.025,true)
 assert(p.crouch>0&&p.crouch<1&&!p.running)
 const height=p.crouch
 g.move(p,{...keys,crouch:false},.025,true)
 assert(p.crouch>0&&p.crouch<height)
 keys.use++;g.tick(.025,[keys])
 const first=p.swing
 keys.use++;g.tick(.025,[keys]);assert.equal(p.swing,first)
 for(let i=0;i<41;i++)g.tick(.025,[keys])
 keys.use++;g.tick(.025,[keys]);assert(p.swing>first)
}
console.log('Smooth crouch and melee cooldown passed')

// Operate every shortcut using the same E counter as the browser.
{
 const world=createWard('night',5),s=world.state,p=s.players[0]
 s.enemies.forEach(e=>e.hp=0)
 const keys={a:0,pitch:0,f:0,r:0,slot:3,pick:0,use:0,drop:0}
 const run=n=>{while(n--)world.tick(.025,[keys])}
 const press=()=>{keys.pick++;run(1)}
 function face(kind){
  const o=world.fixtures.find(o=>o.kind===kind)
  keys.a=Math.atan2(o.dx,-o.dy)
  Object.assign(p,world.center(o.t))
  run(1);assert.equal(world.focus(p),o)
  return o
 }
 const door=face('Door')
 assert(world.pass.blocked(door.x,door.y,floor(door),0))
 press();run(15);assert(!world.pass.blocked(door.x,door.y,floor(door),0))
 const cabinet=face('Fallen cabinet')
 assert(world.pass.blocked(cabinet.x,cabinet.y,floor(cabinet),0))
 assert(!world.pass.blocked(cabinet.x,cabinet.y,floor(cabinet),1))
 for(const kind of ['Window','Vent']){
  const o=face(kind)
  const lower=world.fixtures[o.other]
  Object.assign(p,world.center(lower.t))
  s.ropes=1;press();press();assert(!p.travel);assert.equal(s.ropes,1)
  Object.assign(p,world.center(o.t))
  s.ropes=0;press();press();assert(!p.travel)
  s.ropes=1;press();assert.equal(p.travel.kind,'Tie rope')
  run(50);assert(world.pass.controls(o).tied&&!s.ropes)
  keys.crouch=false;run(14);press();assert.equal(p.travel.kind,kind)
  run(20);assert.equal(p.z,o.z)
  run(280);assert(!p.travel)
  assert.equal(world.tile(p),lower.t)
  press();run(300);assert.equal(world.tile(p),o.t)
 }
 face('First aid');press();press()
 assert.equal(p.bag[0].count,1)
 keys.slot=0;keys.use++;p.bleed=s.time+8;p.hp=31
 run(1);assert.equal(p.hp,81);assert(!p.bleed)
 p.bleed=s.time+8;run(319);assert.equal(p.hp,81)
 run(2);assert(p.hp>=78&&p.hp<=80)
 s.time=s.refill;press();press();assert.equal(p.bag[0].count,1)
}
{
 const g=createWard('ladder',5),s=g.state,e=s.enemies[0],p=s.players[0]
 s.enemies.forEach(a=>a.hp=0)
 const t=[...g.maze.shafts][0]
 Object.assign(e,g.center(t),{hp:3,awake:-5,mode:'chase',lastSeen:t+25,seenUntil:5})
 Object.assign(p,g.center(t+25))
 const step=()=>g.tick(.025,[{...input,a:0,f:0,r:0,pick:0,use:0,slot:3}])
 for(let i=0;i<95;i++)step()
 assert.equal(e.z,p.z)
 for(const key of [false,true]){
  s.key=key
  Object.assign(e,{hp:0,died:s.time,mode:'dead'})
  s.time+=key?19.9:44.9;step();assert.equal(e.hp,0)
  for(let i=0;i<5;i++)step()
  assert.equal(e.hp,e.maxHp);assert.equal(e.mode,'waking')
 }
}
console.log('Doors, crouch barriers, rope travel, first aid, bleeding, pursuit and resurrection passed')

{
 const g=createWard('push',5),s=g.state,p=s.players[0]
 const keys={f:1,r:0,slot:3,a:0,pitch:0,pick:0,drop:0,use:0}
 const start={...p}
 s.enemies.forEach(e=>e.hp=0)
 const chair=g.chairs[0],corpse=s.enemies[0]
 const tool={kind:'Medical pipe',id:'test',height:0}
 s.items.push(tool)
 for(const o of [chair,corpse,tool]){
  Object.assign(p,start)
  Object.assign(o,{x:p.x,y:p.y-.225,z:p.z})
  if(o===corpse)o.died=s.time
  const initial=o.y
  keys.f=1;g.tick(.04,[keys])
  assert(o.y<initial)
  keys.f=0
  for(let i=0;i<45;i++)g.tick(.04,[keys])
  assert.equal(o.vy,undefined)
  assert(o.y>initial-1.2)
  o.y-=1
 }
}
console.log('Friction stops wheelchairs, bodies and floor tools')

// Open ducts allow normal movement up to the shaft, even before tying a rope.
{
 const g=createWard('duct',8),s=g.state,p=s.players[0],v=g.fixtures.find(o=>o.kind==='Vent')
 s.enemies.forEach(e=>e.hp=0)
 Object.assign(p,g.center(v.t))
 const k={a:Math.atan2(v.dx,-v.dy),pitch:0,f:0,r:0,slot:3,pick:1,use:0,drop:0}
 const walk=(f,n)=>{k.f=f;while(n--)g.tick(.025,[k])}
 walk(0,25);walk(1,38)
 assert((p.x-v.x)*v.dx>.5&&p.crouch>.95)
 assert.equal(g.focus(p),v)
 walk(-1,38);assert((p.x-v.x)*v.dx<-.28)
}
for(const kind of ['player','patient','chair','tool']){
 const g=createWard('push-door',8),s=g.state,d=g.fixtures.find(o=>o.kind==='Door')
 const p=s.players[0],e=s.enemies[0],tool={kind:'Medical pipe',id:'test',height:0}
 const body={player:p,patient:e,chair:g.chairs[0],tool}[kind]
 s.enemies.forEach(a=>a.stun=10)
 if(kind==='tool')s.items.push(tool)
 Object.assign(body,{x:d.x,y:d.y,z:d.z})
 s.time=1;s.latches[d.id]={open:true,at:0}
 g.pass.operate(p,d,()=>assert.fail('Door refused to close'))
 for(let i=0;i<25;i++)g.tick(.025,[{a:0,pitch:0,f:0,r:0,slot:3,pick:0,use:0,drop:0}])
 assert(!g.pass.controls(d).open)
 assert(!g.pass.blocked(body.x,body.y,floor(d),1,kind==='chair'?.135:.185),kind)
}
{
 const g=createWard('listen',5),s=g.state,p=s.players[0],e=s.enemies[0]
 const k={a:0,pitch:0,f:0,r:0,slot:0,pick:0,use:0,drop:0,crouch:true}
 s.enemies.forEach(a=>a.hp=0)
 Object.assign(e,{x:p.x,y:p.y-.8,z:p.z,a:0,hp:3,awake:-3})
 p.crouch=1
 g.tick(.025,[k]);assert.equal(e.mode,'patrol')
 k.crouch=false;p.crouch=0;e.a=0
 g.tick(.025,[k]);assert.equal(e.mode,'chase')
 e.a=0;e.y=p.y-1.65;e.stun=2;e.seenUntil=0
 p.bag[0]={kind:'Bandage',count:1};k.drop=1
 for(let i=0;i<30;i++)g.tick(.025,[k])
 assert.equal(e.lastSeen,g.tile(p));assert(e.seenUntil>s.time)
}
console.log('Walkable duct, door displacement, stealth and dropped item alerts passed')

// Run from the repository root with node tests/ward.mjs.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInThisContext} from 'node:vm'
import {createWard,floor,dist} from '../ward/game.js'
import {rules,relics} from '../ward/config.js'
runInThisContext(readFileSync('maze.js','utf8'))
for(const n of [5,8])for(let i=0;i<80;i++){
 const g=createWard('tape'+i,n),s=g.state
 const visited=new Set([g.tile(s.players[0])])
 for(const t of visited){
  for(const j of g.neighbors[t])visited.add(j)
  if(g.maze.shafts.has(t))visited.add(t+n*n)
  if(g.maze.shafts.has(t-n*n))visited.add(t-n*n)
 }
 assert.equal(visited.size,n**3)
 for(const k of [...relics.slice(0,4),'Witch','Hospital map','Radar','Main exit'])
  assert.equal(s.items.filter(o=>o.kind===k).length,1)
 assert.equal(s.enemies.filter(e=>e.boss).length,1)
 for(let z=0;z<n;z++){
  const count=s.enemies.filter(e=>!e.boss&&floor(e)===z).length
  assert(count>=2&&count<=6)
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
 Object.assign(p,{x:o.x,y:o.y+.07,z:o.z})
 input.pick++;tick()
}
input.f=-1;tick(15);assert(p.y<5-.18)
input.f=0;input.a=Math.PI;input.pick++;tick();assert(!s.end)
input.a=0
take('Hospital map');take('Radar');assert(s.map&&s.radar)
take('Revolver');take('Ammunition');take('Ammunition')
take('Witch');assert(!s.key)
for(const k of relics.slice(0,4))take(k)
s.enemies.slice(1).forEach(e=>e.hp=0)
Object.assign(p,{x:boss.x,y:boss.y+.29,z:boss.z,hp:100})
input.slot=0
while(boss.hp>0&&p.ammo){input.use++;tick(8)}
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
Object.assign(mob,{hp:3,x:h.x,y:h.y-1,z:h.z})
const control={a:0,pitch:0,f:0,r:0,pick:0,use:0,slot:3}
const advance=steps=>{for(let j=0;j<steps;j++)arena.tick(.05,[control])}
advance(34)
assert(mob.awake&&dist(mob,h)===1)
advance(7)
assert(dist(mob,h)<1)
h.pipe=true;control.slot=1;control.use++
advance(1)
const before=dist(mob,h),swung=h.swing
assert.equal(mob.stun,a.time+3.5)
assert.equal(swung,a.time+6)
control.use++;advance(60)
assert.equal(dist(mob,h),before);assert.equal(h.swing,swung)
advance(23)
assert(h.hp>=70&&h.hp<=75)
const wounded=h.hp
advance(10)
assert.equal(h.hp,wounded)
control.slot=2;h.wraps=1;control.use++;advance(1)
assert(h.hp===100&&h.wraps===0)
const left=arena.neighbors.findIndex((v,i)=>i%5<4&&!v.includes(i+1))
Object.assign(h,arena.center(left));Object.assign(mob,arena.center(left+1))
assert(!arena.visible(h,mob))
h.gun=true;h.ammo=2;control.slot=0;control.a=Math.PI/2;control.use++
advance(1)
assert(h.ammo===1&&mob.hp===3)
console.log('Wake-up, stun, healing, swipe cooldown and blocked shots passed')

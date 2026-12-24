import {hospitalPlan} from './plan.js'
import {floor,dist} from './game.js'
import {relics} from './config.js'
const $=id=>document.getElementById(id)
const clock=t=>new Date(Math.floor(t)*1000).toISOString().slice(11,19)
export function hud(game,index,duo,mark=()=>{}){
 const plan=hospitalPlan(game,duo,mark)
 const {maze,n,state:s}=game
 const bars=[1,2,3,4].map(()=>{const el=document.createElement('span');$('bar').append(el);return el})
 function hintsForMap(){
  if(!s.map)return
  const hints=[...relics,'Chest key'].map(k=>s.items.find(o=>o.kind===k)).filter(Boolean).map(o=>o.kind+' ↑ F'+(floor(o)+1))
  const witch=s.items.find(o=>o.kind==='Witch'),boss=s.enemies.find(e=>e.boss)
  for(const o of game.fixtures)if(o.kind==='First aid')hints.push('First aid · F'+(floor(o)+1))
  if(boss.hp>0&&!s.alarm&&!boss.eyeDropped)hints.push('Vance? F'+(floor(boss)+1))
  hints.push('Witch · F'+(floor(witch)+1))
  $('hint').textContent=hints.join('   /   ')
 }
 let scanFloor=-1,origin,start,previousRadius
 const echoes=new Map(),discovered=new Set()
 function radar(p,z){
  const c=$('radar').getContext('2d'),now=s.time
  if(z!==scanFloor){scanFloor=z;echoes.clear();start=undefined}
  if(start===undefined||now-start>=2.4){
   start=now;origin={...p};previousRadius=-1
  }
  const radius=Math.min(4,(now-start)*2)
  for(const id of discovered)if(!s.items.some(o=>o.id===id))discovered.delete(id)
  for(const o of s.items){
   if(o.kind==='Main exit'||o.kind==='Witch')continue
   if(o.id.startsWith('drop-'))discovered.add(o.id)
   if(floor(o)!==z)continue
   if(dist(p,o)<1)discovered.add(o.id)
   const range=dist(origin,o)
   if(previousRadius<range&&range<=radius){
    discovered.add(o.id)
    echoes.set(o.id,{...o,at:now})
   }
  }
  previousRadius=radius
  c.setTransform(1,0,0,1,62,62);c.clearRect(-62,-62,124,124)
  c.save()
  function ring(x,y,r,color,fill=false){
   c.beginPath();c.arc(x,y,r,0,Math.PI*2)
   if(fill){c.fillStyle=color;c.fill()}else{c.strokeStyle=color;c.stroke()}
  }
  ring(0,0,60,'#021b11ef',true);c.clip()
  for(const r of [20,40,59])ring(0,0,r,'#4ec18e69')
  c.fillStyle='#4ec18e40';c.fillRect(-60,0,120,1);c.fillRect(0,-60,1,120)
  c.rotate(-p.a)
  c.shadowColor='#37ff90';c.shadowBlur=6;c.lineWidth=2
  c.globalAlpha=1-radius/5
  ring((origin.x-p.x)*14,(origin.y-p.y)*14,radius*14,'#62ffa4')
  for(const [id,e] of echoes){
   if(now-e.at>2.35||!s.items.some(o=>o.id===id)){echoes.delete(id);continue}
   c.globalAlpha=1-(now-e.at)/2.35
   ring((e.x-p.x)*14,(e.y-p.y)*14,3,'#aeffb4',true)
  }
  c.restore();ring(0,0,2.5,'white',true)
 }
 return (p,slot,status)=>{
  const z=floor(p),t=s.time
  $('timer').textContent=clock(t);$('floor').textContent='F '+(z+1)+' / '+n
  $('hp').textContent=Math.ceil(p.hp)+' HP'+(p.bleed?' · BLEEDING':'');$('health').value=p.hp
  $('quest').textContent=(s.key?'MASTER KEY':s.books.length+'/5 RELICS')+(' · ROPE '+s.ropes)+' · H NOTES'+' · M MAP'
  const critical=p.hp<35?(1-p.hp/100)*(.6+.23*Math.sin(t*9)):0
  $('damage').style.opacity=Math.max(critical,(p.hit-t)*2)
  $('health').style.accentColor=critical||p.bleed?'#ed5348':'#a3e0ba'
  const count=s.key?3:s.books.filter(k=>relics.slice(0,3).includes(k)).length
  const tasks=[[count===3,'Recover books ('+count+'/3)'],[s.chestKey,'Find the chest key'],[s.unlocked,'Unlock the crystal chest'],[s.key||s.books.includes(relics[3]),'Collect the blood crystal'],
   [s.alarm,!s.enemies[0].eyeDropped?'Defeat Dr. Vance':'Collect Dr. Vance’s eye'],[s.key,'Trade with the Witch'],[false,'Escape to F1 Exit · Lockdown']]
  $('task').textContent='TASK: '+tasks.find(([done])=>!done)[1]
  $('list').textContent=tasks.map(([done,label])=>(done?'✓ ':'□ ')+label).join('\n')
  const o=game.focus(p),tile=game.tile(p)
  const ladder=maze.shafts.has(tile)?'up':maze.shafts.has(tile-n*n)?'down':''
  $('prompt').textContent=p.travel?p.travel.kind+' · '+Math.floor(100*p.travel.t)+'%':p.climb?'Climbing…':o?.edge?(o.kind==='Fallen cabinet'?'':'[E] ')+game.pass.prompt(o):o?'[E] '+(o.kind==='Main exit'?'Unlock main exit':o.kind==='Breaker'?['Open breaker cover','Pull lever · local lights on','Pull lever · local lights off'][o.mode]:o.chest&&!s.unlocked?(s.chestKey?'Unlock crystal chest':'Crystal chest · key required'):o.kind==='Witch'?'Trade with the Witch':'Pick up '+o.kind+(o.rounds?' ('+o.rounds+' rounds)':'')):ladder?'[W] Climb Ladder · or look 60° '+ladder:''
  $('message').textContent=!p.hp?'Signal lost · Partner still alive':status
  const contents=p.bag.map(o=>!o?'—':o.kind==='Revolver'?'Gun '+o.rounds:o.kind==='Bandage'?'Bandage '+o.count+'/3':o.kind)
  contents.push('Hands')
  bars.forEach((el,i)=>{el.textContent=(i+1)+' '+contents[i];el.className=slot===i?'equipped':''})
  if(s.radar){$('radar').hidden=false;radar(p,z)}
  plan(p,discovered)
  if(!$('guide').hidden)hintsForMap()
  if(duo){
   const q=s.players[1-index]
   $('partner').style.color=q.color
   $('partner').textContent=q.name+' · '+(q.hp?'F'+(floor(q)+1):'Down')
  }
  if(s.end){
   document.exitPointerLock?.()
   $('end').hidden=false;$('outcome').textContent=s.end
   $('result').textContent=clock(s.time)+' · '+(s.key?'Master Ward Key':s.books.length+' / 5 relics')
  }
 }
}

import {floor,dist} from './game.js'
import {equipment,relics,rules as R} from './config.js'
const $=id=>document.getElementById(id)
const clock=t=>new Date(Math.floor(t)*1000).toISOString().slice(11,19)
export function hud(game,index,duo){
 const seen=new Set(),edges=new Set()
 const {maze,n,state:s}=game
 const bars=equipment.map(()=>{const el=document.createElement('span');$('bar').append(el);return el})
 function map(p,z){
  const c=$('plan').getContext('2d'),u=430/n
  c.setTransform(1,0,0,1,25,25);c.clearRect(-25,-25,480,480)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   if(!s.map&&!seen.has(x+y*n+z*n*n)){
    c.fillStyle='#292d2b99';c.fillRect(x*u,y*u,u,u)
   }
  }
  c.strokeStyle='#352e29';c.lineWidth=3
  for(const id of maze.walls){
   const [x,y,v,f]=id.split(',').map(Number)
   if(f!==z||!s.map&&!edges.has(id))continue
   c.beginPath();c.moveTo(x*u,y*u);c.lineTo((x+1-v)*u,(y+v)*u);c.stroke()
  }
  c.textAlign='center';c.font='bold 23px cursive';c.fillStyle='#703625'
  for(let x=0;x<n;x++)for(let y=0;y<n;y++){
   const t=x+y*n+z*n*n
   if(!s.map&&!seen.has(t))continue
   c.fillText(maze.shafts.has(t)?'↑':maze.shafts.has(t-n*n)?'↓':'',(x+.5)*u,(y+.65)*u)
  }
  c.font='bold '+(n===5?18:14)+'px monospace'
  for(const room of maze.rooms)if(room.z===z){
   const visited=seen.has(Math.floor(room.x)+Math.floor(room.y)*n+z*n*n)
   if(s.map||visited)c.fillText(room.name,room.x*u,room.y*u,u*1.7)
  }
  if(!z)c.fillText('EXIT',maze.px*u,451)
  for(const q of [duo&&s.players[1-index],p]){
   if(!q||!q.hp||floor(q)!==z)continue
   c.save();c.translate(q.x*u,q.y*u);c.rotate(q.a)
   c.fillStyle=q.color;c.strokeStyle='#121716';c.lineWidth=5;c.beginPath()
   c.moveTo(0,-19);c.lineTo(-13,13);c.lineTo(0,8);c.lineTo(13,13);c.closePath();c.stroke();c.fill();c.restore()
  }
  if(!s.map)return
  const hints=relics.map(k=>s.items.find(o=>o.kind===k)).filter(Boolean).map(o=>o.kind+' ↑ F'+(floor(o)+1))
  const witch=s.items.find(o=>o.kind==='Witch'),boss=s.enemies.find(e=>e.boss)
  if(boss.hp>0)hints.push('Vance? F'+(floor(boss)+1))
  hints.push('Witch · F'+(floor(witch)+1))
  $('hint').textContent=hints.join('   /   ')
 }
 function radar(p,z){
  const c=$('radar').getContext('2d')
  c.setTransform(1,0,0,1,62,62);c.clearRect(-62,-62,124,124)
  const ring=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
  ring(0,0,60,'#04120acc');ring(0,0,3,'white')
  c.strokeStyle='#94efaa99';c.beginPath();c.arc(0,0,s.time*29%60,0,7);c.stroke()
  c.rotate(-p.a)
  for(const o of [...s.items,...s.enemies]){
   if(floor(o)!==z||dist(p,o)>4||o.hp===0)continue
   ring((o.x-p.x)*14,(o.y-p.y)*14,3,o.hp?'#ff634b':'#f4dc87')
  }
 }
 return (p,slot,status)=>{
  const z=floor(p),t=s.time
  $('timer').textContent=clock(t);$('floor').textContent='F '+(z+1)+' / '+n
  $('hp').textContent=Math.ceil(p.hp)+' HP';$('health').value=p.hp
  $('quest').textContent=(s.key?'MASTER KEY':s.books.length+'/5 RELICS')+' · H NOTES'+' · M MAP'+(duo?' · ENTER CHAT':'')
  const critical=p.hp<35?(1-p.hp/100)*(.6+.23*Math.sin(t*9)):0
  $('damage').style.opacity=Math.max(critical,(p.hit-t)*2)
  $('health').style.accentColor=critical?'#ed5348':'#a3e0ba'
  const count=s.key?3:s.books.filter(k=>relics.slice(0,3).includes(k)).length
  const tasks=[[count===3,'Recover books ('+count+'/3)'],[s.key||s.books.includes(relics[3]),'Collect the blood crystal'],
   [s.alarm,s.enemies[0].hp?'Defeat Dr. Vance':'Collect Dr. Vance’s eye'],[s.key,'Trade with the Witch'],[false,'Return to the F1 exit · Lockdown']]
  $('task').textContent='TASK: '+tasks.find(([done])=>!done)[1]
  $('list').textContent=tasks.map(([done,label])=>(done?'✓ ':'□ ')+label).join('\n')
  const o=game.focus(p),tile=game.tile(p)
  const ladder=maze.shafts.has(tile)?'up':maze.shafts.has(tile-n*n)?'down':''
  $('prompt').textContent=p.climb?'Climbing…':o?'[E] '+(o.kind==='Main exit'?'Unlock main exit':o.kind==='Witch'?'Trade with the Witch':'Pick up '+o.kind+(o.rounds?' ('+o.rounds+' rounds)':'')):ladder?'[W] Face ladder or look 60° '+ladder:''
  $('message').textContent=!p.hp?'Signal lost · Partner still alive':status||(p.until>t?p.notice:'')
  const contents=[p.gun?'Gun '+p.ammo:'—',p.pipe?(p.tool||'Pipe')+(p.swing>t?' '+Math.ceil(p.swing-t)+'s':''):'—','Bandage ×'+p.wraps,'Hands']
  bars.forEach((el,i)=>{el.textContent=(i+1)+' '+contents[i];el.className=slot===i?'equipped':''})
  if(s.radar){$('radar').hidden=false;radar(p,z)}
  if(!s.map)for(const q of s.players.slice(0,duo?2:1)){
   if(!q.hp||q.climb||seen.has(game.tile(q)))continue
   seen.add(game.tile(q))
   for(let k=0;k<4;k++)edges.add(maze.edge(Math.floor(q.x),Math.floor(q.y),k,floor(q)))
  }
  if(!$('paper').hidden||!$('guide').hidden)map(p,z)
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

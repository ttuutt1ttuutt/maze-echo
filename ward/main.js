import {createWard,dist} from './game.js'
import {renderer} from './scene.js'
import {hud} from './hud.js'
import {connect,newCode} from './room.js'
import {audio} from './sound.js'
const $=id=>document.getElementById(id),canvas=$('world')
let code='',n,host=true,duo=false,room,game,sound,render,display
let active=false,status='',until=0,lastInput=0,muted=false
const empty=()=>({f:0,r:0,a:0,pitch:0,slot:3,use:0,pick:0})
const local=empty(),keys=new Set()
let remote=empty()
function notify(text,ms=3000){
 $('status').textContent=text;status=text;until=performance.now()+ms
}
function enableSound(){
 if(!sound&&window.AudioContext)sound=audio()
}
function start(){
 if(active)return
 try{
  game=createWard(code,n)
  render=renderer(canvas,game,code)
  display=hud(game)
 }catch(e){
  console.error(e);notify('Unable to load the ward. Enable WebGL and reload.');return
 }
 active=true
 last=0
 $('lobby').hidden=true;$('game').hidden=false
 status='Click to lock mouse · H for field notes';until=performance.now()+4500
 requestAnimationFrame(frame)
}
function validInput(i){
 return i&&[i.a,i.pitch,i.f,i.r].every(Number.isFinite)&&Math.abs(i.pitch)<=Math.PI/2&&
 [0,1,2,3].includes(i.slot)&&Number.isSafeInteger(i.pick)&&Number.isSafeInteger(i.use)
}
function packet(d){
 if(d.type==='gone'){
  if(active){game.state.end='Connection lost';display(game.state.players[host?0:1],local.slot,'')}
  $('enter').disabled=true;return
 }
 if(host){
  if(d.type==='join'){
   $('enter').disabled=false
   notify('Partner ready · Start when ready')
   room.send({type:'ready',n})
  }
  if(d.type==='input'&&validInput(d.input)){remote=d.input;lastInput=performance.now()}
 }else{
  if(d.type==='ready')notify('Connected · Waiting for host')
  if(d.type==='state'&&[5,8].includes(d.n)){
   if(!active){n=d.n;start()}
   if(!active||n!==d.n)return
   const s=d.state
   if(!s||!Array.isArray(s.players)||s.players.length!==2||!Array.isArray(s.enemies)||!Array.isArray(s.items))return
   Object.assign(game.state,s)
  }
 }
}
async function lobby(create){
 host=create;duo=true
 code=host?newCode():$('code').value.trim().toUpperCase()
 if(!/^[A-HJ-NP-Z2-9]{10}$/.test(code))return notify('Enter the ten characters from the host.')
 n=Number($('size').value)
 enableSound()
 $('setup').hidden=true;$('waiting').hidden=false
 $('roomID').textContent=code;$('enter').hidden=$('copy').hidden=!host
 notify('Connecting to the relay…')
 try{
  room=await connect(code,host,packet,notify)
  setInterval(()=>{
   if(!room.connected()||!active)return
   if(host)room.send({type:'state',n,state:game.state})
   else room.send({type:'input',input:local})
  },100)
 }catch{notify('Relay unavailable. Reload to try solo play.')}
}
$('code').value=location.hash.slice(1,11)
$('solo').onclick=()=>{enableSound();code=newCode();n=Number($('size').value);start()}
$('host').onclick=()=>lobby(true)
$('enter').onclick=start
$('joinForm').onsubmit=e=>{e.preventDefault();lobby(false)}
$('copy').onclick=async()=>{
 const url=location.href.split('#')[0]+'#'+code
 try{await navigator.clipboard.writeText(url);notify('Room link copied')}
 catch{notify('Share the code above with your partner')}
}
const inspect=()=>!$('paper').hidden||!$('guide').hidden
function stop(){keys.clear();local.f=local.r=0;drag=null}
let drag=null
window.addEventListener('blur',stop)
document.addEventListener('visibilitychange',stop)
document.addEventListener('pointerlockchange',stop)
document.onkeydown=e=>{
 if(!active||game.state.end||e.ctrlKey||e.metaKey||e.altKey)return
 const k=e.key.toLowerCase()
 if(k.startsWith('arrow'))e.preventDefault()
 if(e.repeat)return
 if(k==='h'||k==='m'||k==='escape'){
  if(k==='m'&&!game.state.map)return notify('Find the map on floor 1')
  const panel=k==='h'?$('guide'):$('paper'),open=panel.hidden
  $('paper').hidden=$('guide').hidden=true
  if(k!=='escape'&&open){panel.hidden=false;document.exitPointerLock?.()}
  stop();return
 }
 if(k==='b'){muted=!muted;sound?.mute(muted);notify(muted?'Audio off':'Audio on')}
 if(inspect())return
 keys.add(k)
 if(k==='e')local.pick++
 if(/^[1-4]$/.test(k))local.slot=Number(k)-1
}
document.onkeyup=e=>keys.delete(e.key.toLowerCase())
const clamp=x=>Math.min(Math.PI/2,Math.max(-Math.PI/2,x))
function look(x,y){local.a+=x*.0028;local.pitch=clamp(local.pitch-y*.0028)}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(inspect()||game.state?.end)return
 if(e.button===2){local.use++;return}
 drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)
}
canvas.onpointerup=()=>drag=null
canvas.onclick=async()=>{
 if(!inspect()&&!game.state.end&&!document.pointerLockElement){
  try{await canvas.requestPointerLock()}catch{notify('Drag to look around')}
 }
}
document.onmousemove=e=>{
 if(document.pointerLockElement===canvas)look(e.movementX,e.movementY)
 else if(drag&&e.buttons&1){look(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY]}
}
canvas.onwheel=e=>{e.preventDefault();local.slot=(local.slot+Math.sign(e.deltaY)+4)%4}
let last=0,previous,step=0
function frame(now){
 // Bound catch-up after a background tab resumes. Physics substeps keep
 // each movement shorter than the collision radius even at low frame rates.
 const dt=last?Math.min(.5,(now-last)/1000):0
 last=now
 const s=game.state,index=host?0:1
 local.f=keys.has('w')-keys.has('s');local.r=keys.has('d')-keys.has('a')
 local.a+=dt*2.3*(keys.has('arrowright')-keys.has('arrowleft'))
 local.pitch=clamp(local.pitch+dt*1.85*(keys.has('arrowup')-keys.has('arrowdown')))
 if(host){
  if(now-lastInput>600)remote.f=remote.r=0
  const inputs=duo?[local,remote]:[local]
  for(let remaining=dt;remaining>0;remaining-=.04)game.tick(Math.min(.04,remaining),inputs)
 }
 const p=s.players[index]
 if(previous){
  step+=dist(p,previous)
  if(step>.48){sound?.step();step=0}
  if(p.shot>previous.shot)sound?.shot()
  if(p.heal!==previous.heal)sound?.heal()
  if(p.swing>previous.swing||p.hit>previous.hit)sound?.swipe()
  if(p.pick!==previous.pick&&local.pick===p.pick)local.slot=p.slot
 }
 const boss=s.enemies[0]
 if(boss.hp&&Math.abs(boss.z-p.z)<.6&&dist(boss,p)<4&&now>(frame.growl||0)){
  sound?.growl();frame.growl=now+3400
 }
 previous={...p}
 render(s,index,local.a,local.pitch,duo)
 display(p,local.slot,until>now?status:'')
 if(!s.end)requestAnimationFrame(frame)
 else if(room)setTimeout(()=>room.stop(),1500)
}

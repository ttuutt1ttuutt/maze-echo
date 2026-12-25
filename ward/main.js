import {rules} from './config.js'
import {createWard,dist} from './game.js'
import {basic} from './basic.js'
import {hud} from './hud.js'
import {connect,newCode} from './room.js'
import {motion} from './motion.js'
import {chat} from './chat.js'
import {audio} from './sound.js'
const $=id=>document.getElementById(id),canvas=$('world')
let code='',n,host=true,duo=false,room,game,sound,render,display
let active=false,status='',until=0,muted=false
const empty=()=>({f:0,r:0,a:0,pitch:0,slot:3,use:0,pick:0,drop:0,run:false})
const local=empty(),keys=new Set()
let zoom=185
let network,log,profile,partner
function identity(){
 const name=$('nickname').value.trim()||(host?'Player 1':'Player 2')
 profile={name,avatar:$('avatar').value,outfit:$('outfit').value,accessory:$('accessory').value,color:$('shirt').value||(host?'#4cd5bc':'#ff91bc')}
 try{
  localStorage.setItem('maze-player',$('nickname').value.trim())
  for(const id of ['avatar','outfit','accessory'])localStorage.setItem('ward-'+id,profile[id])
  localStorage.setItem('ward-shirt',$('shirt').value)
 }catch{}
}
try{
 $('nickname').value ||= localStorage.getItem('maze-player')??localStorage.getItem('ward-name')??''
 $('shirt').value ||= localStorage.getItem('ward-shirt')||''
 for(const id of ['avatar','outfit','accessory'])$(id).value=localStorage.getItem('ward-'+id)||$(id).value
 zoom=Number(localStorage.getItem('ward-zoom'))||185
}catch{}
function portrait(){
 $('portrait').style.backgroundPosition=($('avatar').selectedIndex*100/3)+'% center'
}
$('avatar').onchange=portrait
portrait()
function flag(t){local.mark=(local.mark||0)+1;local.flag=t}
function resize(){
 zoom=Math.max(128,Math.min(560,zoom))
 $('paper').style.setProperty('--size',zoom+'px')
 try{localStorage.setItem('ward-zoom',zoom)}catch{}
}

resize()
$('smaller').onclick=()=>{zoom-=20;resize()}
$('larger').onclick=()=>{zoom+=20;resize()}
$('closeMap').onclick=()=>{$('paper').classList.remove('expanded');$('level').click()}
function notify(text,ms=3000){
 $('status').textContent=text;status=text;until=performance.now()+ms
}
// Audio is optional, including on browsers that deny AudioContext creation.
function enableSound(){
 try{
  if(!sound&&window.AudioContext)sound=audio()
 }catch(error){console.warn('Starting without sound',error)}
}
let renderer,closePreview,usingBasic=false
function useBasic(error){
 if(usingBasic)return
 usingBasic=true
 console.warn('Using reduced graphics',error)
 render=basic(canvas,game)
 notify('Reduced graphics · L mouse lock · H field notes')
}
canvas.addEventListener('webglcontextlost',()=>{if(active)useBasic('Graphics context lost')})
function start(){
 if(active)return
 try{
  game=createWard(code,n)
  try{
   if(!renderer||!canvas.getContext('webgl2')&&!canvas.getContext('webgl'))useBasic('WebGL unavailable')
   else render=renderer(canvas,game,code,()=>sound?.scare(),level=>sound?.buzz(level))
  }catch(error){useBasic(error)}
  display=hud(game,host?0:1,duo,flag)
  Object.assign(game.state.players[host?0:1],profile)
  log=chat(profile,host,duo,()=>room.send({type:'chat',...log.out()}))
  if(!duo)log.line('Entered Ward 13 · E to pick up items or use switches')
  if(duo){
   network=motion(game);waitingForGuest=host
   Object.assign(game.state.players[host?1:0],partner)
   log.line(profile.name+(host?' (host)':'')+' joined the ward')
   log.line(partner.name+(host?'':' (host)')+' joined the ward')
  }
 }catch(e){
  console.error(e);notify('Could not prepare this ward. Please try again.');return
 }
 closePreview?.()
 active=true
 last=0
 $('lobby').hidden=true;$('game').hidden=false
 if(!usingBasic)status='L mouse lock · H field notes'
 until=performance.now()+4500
 requestAnimationFrame(frame)
}
let interrupted=false,waitingForGuest=false
function packet(d){
 if(!d)return
 if(d.profile&&typeof d.profile.name==='string'&&/^#[0-9a-f]{6}$/i.test(d.profile.color)){
  partner={avatar:['matron','porter','dwarf'].includes(d.profile.avatar)?d.profile.avatar:'survivor',name:d.profile.name.slice(0,20),color:d.profile.color,outfit:d.profile.outfit,accessory:d.profile.accessory}
 }
 if(log&&partner){log.confirm(d.read);log.receive(partner,d.messages)}
 if(d.type==='replace'&&host&&active){
  network.resetGuest();log.resetGuest();waitingForGuest=true
  return
 }
 if(d.type==='gone'){
  interrupted=true;stop()
  log?.line('Connection interrupted · holding the run')
  $('enter').disabled=true;return
 }
 if(d.type==='back'){
  interrupted=false
  if(host)$('enter').disabled=false
  log?.line('Connection restored')
  if(host&&!active)room.send({type:'ready',n,profile})
  sync();return
 }
 if(host){
  if(d.type==='join'&&partner){
   $('enter').disabled=false
   if(active){Object.assign(game.state.players[1],partner);sync();return}
   notify(partner.name+' joined · Start when ready')
   room.send({type:'ready',n,profile})
  }
  if(d.type==='input'&&active){waitingForGuest=false;if(network.apply(d.steps))sync()}
 }else{
  if(d.type==='ready'&&partner)notify('Connected · Waiting for '+partner.name)
  if(d.type==='state'&&partner&&[5,8,12,16].includes(d.n)){
   if(!active){
    n=d.n;start()
    const saved=d.state?.players?.[1]
    if(saved)Object.assign(local,{slot:saved.slot,a:saved.a,pitch:saved.pitch,crouch:saved.crouch>.5})
    sync()
   }
   if(!active||n!==d.n)return
   const s=d.state
   if(!s||!Array.isArray(s.players)||s.players.length!==2||!Array.isArray(s.enemies)||!Array.isArray(s.items))return
   network.reconcile(s,d.ack)
  }
 }
}
function sync(){
 if(!active||!room?.connected())return
 if(host)room.send({type:'state',n,state:network.snapshot(),ack:network.ack(),profile,...log.out()})
 else room.send({type:'input',steps:network.steps(),...log.out()})
}
async function lobby(create){
 host=create;identity()
 code=host?newCode():$('code').value.trim().toUpperCase()
 if(!/^[A-HJ-NP-Z2-9]{10}$/.test(code))return notify('Enter the ten characters from the host.')
 duo=true;n=Number($('size').value)
 enableSound()
 $('setup').hidden=true;$('waiting').hidden=false
 $('roomID').textContent=code;$('enter').hidden=$('copy').hidden=!host
 notify('Connecting to the relay…')
 try{
  room=await connect(code,host,packet,notify,profile)
  setInterval(sync,host?100:65)
 }catch{notify('Relay unavailable. Reload to try solo play.')}
}
$('code').value=location.hash.slice(1,11)
$('solo').onclick=()=>{
 if(active||$('solo').disabled)return
 host=true;duo=false;identity();enableSound()
 code=newCode();n=Number($('size').value)
 $('solo').textContent='Entering…'
 for(const id of ['solo','host','join'])$(id).disabled=true
 // Paint the loading state before building the floor geometry.
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  start()
  if(!active)ready()
 }))
}
$('host').onclick=()=>lobby(true)
$('enter').onclick=start
$('joinForm').onsubmit=e=>{e.preventDefault();if(!$('join').disabled)lobby(false)}
$('copy').onclick=async()=>{
 const url=location.href.split('#')[0]+'#'+code
 try{await navigator.clipboard.writeText(url);notify('Room link copied')}
 catch{notify('Share the code above with your partner')}
}
const expanded=()=>$('paper').classList.contains('expanded')
const inspect=()=>expanded()||!$('chat').hidden||!$('guide').hidden
function stop(){keys.clear();local.f=local.r=0;drag=null}
let drag=null
window.addEventListener('blur',stop)
document.addEventListener('visibilitychange',stop)
$('chatButton').onclick=()=>{if(active&&!game.state.end&&$('guide').hidden){stop();log.toggle()}}
document.addEventListener('pointerlockchange',stop)
document.onkeydown=e=>{
 if(!active||game.state.end||e.ctrlKey||e.metaKey||e.altKey)return
 const k=e.key.toLowerCase()
 if(log&&k==='enter'&&!e.isComposing&&$('guide').hidden){
  e.preventDefault()
  if(!e.repeat){stop();log.toggle(true)}
  return
 }
 if(!$('chat').hidden){
  if(k==='escape')log.toggle(false)
  return
 }
 if(k.startsWith('arrow'))e.preventDefault()
 if(e.repeat)return
 if(k==='l'&&!inspect()){toggleLock();return}
 if(k==='c'&&!inspect()){local.crouch=!local.crouch;return}
 if((k==='m'||k==='escape'&&expanded())&&$('guide').hidden){
  stop()
  $('paper').classList.toggle('expanded')
  if(expanded())document.exitPointerLock?.()
  else $('level').click()
  return
 }
 if(['+','=','-'].includes(k)){
  zoom+=k==='-'?-20:20;resize();return
 }
 if(k==='escape'&&document.pointerLockElement)document.exitPointerLock()
 if(k==='h'||k==='escape'){
  $('guide').hidden=k==='escape'||!$('guide').hidden
  if(!$('guide').hidden)document.exitPointerLock?.()
  stop();return
 }
 if(k==='b'){muted=!muted;sound?.mute(muted);notify(muted?'Audio off':'Audio on')}
 if(inspect())return
 keys.add(k)
 if(k==='f')flag(game.tile(game.state.players[host?0:1]))
 if(k==='e')local.pick++
 if(k==='q')local.drop++
 if(/^[1-4]$/.test(k))local.slot=Number(k)-1
}
document.onkeyup=e=>keys.delete(e.key.toLowerCase())
const clamp=x=>Math.min(Math.PI/2,Math.max(-Math.PI/2,x))
function look(x,y){local.a+=x*.0028;local.pitch=clamp(local.pitch-y*.0028)}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(inspect()||game.state?.end)return
 if(e.button===1){e.preventDefault();cycle(1);return}
 if(e.button===2||e.button===0&&document.pointerLockElement===canvas){local.use++;return}
 drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)
}
canvas.style.touchAction="none"
canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=()=>drag=null
async function toggleLock(){
 if(document.pointerLockElement===canvas)return document.exitPointerLock()
 if(!inspect()&&!game.state.end&&!document.pointerLockElement){
  try{await canvas.requestPointerLock()}catch{notify('Drag to look around')}
 }
}
document.onmousemove=e=>{
 if(document.pointerLockElement===canvas)look(e.movementX,e.movementY)
}
document.onpointermove=e=>{
 if(!document.pointerLockElement&&drag&&e.buttons&1){look(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY]}
}
function cycle(direction){
 if(!active||inspect()||game.state.end)return
 const p=game.state.players[host?0:1],available=[...p.bag,true]
 for(let j=1;j<=4;j++){
  const next=(local.slot+direction*j+4)%4
  if(available[next]){local.slot=next;return}
 }
}
canvas.onwheel=e=>{e.preventDefault();cycle(Math.sign(e.deltaY))}
// Play the guest's hand animation immediately. Damage, recoil movement and
// inventory changes are still resolved once by the host.
const feedback={use:0,shot:0,swing:0,time:0}
function previewWeapon(p,now){
 feedback.time=now/1000
 if(local.use===feedback.use)return
 feedback.use=local.use
 const item=p.bag[local.slot]
 if(!p.hp||p.climb||p.travel||!item||item.kind==='Bandage')return
 if(item.kind==='Revolver'){
  if(!item.rounds||feedback.time<feedback.shot)return
  feedback.shot=feedback.time+rules.shotDelay
  sound?.shot()
 }else{
  if(feedback.melee>feedback.time)return
  feedback.melee=feedback.time+rules.meleeDelay
  feedback.swing=feedback.time+rules.swingTime
  sound?.swipe()
 }
}
let last=0,previous,step=0,lastAction=''
function frame(now){
 // Bound catch-up after a background tab resumes. Physics substeps keep
 // each movement shorter than the collision radius even at low frame rates.
 const dt=last?Math.min(.5,(now-last)/1000):0
 last=now
 const s=game.state,index=host?0:1
 local.run=keys.has('shift')
 local.f=keys.has('w')-keys.has('s');local.r=keys.has('d')-keys.has('a')
 local.a+=dt*2.3*(keys.has('arrowright')-keys.has('arrowleft'))
 local.pitch=clamp(local.pitch+dt*1.85*(keys.has('arrowup')-keys.has('arrowdown')))
 const inputs=duo?[local,null]:[local]
 for(let left=dt;left>0;left-=.04){
  if(interrupted||waitingForGuest)break
  if(host)game.tick(Math.min(.04,left),inputs)
  else if(!s.end)network.predict(local,Math.min(.04,left))
 }
 if(duo&&dt){
  const action=[local.pick,local.drop,local.use,local.mark,local.slot].join('/')
  if(action!==lastAction){lastAction=action;sync()}
 }
 const p=s.players[index]
 if(!host)previewWeapon(p,now)
 if(previous){
  if(!p.travel)step+=dist(p,previous)
  if(p.slot!==previous.slot||p.pick!==previous.pick||p.drop!==previous.drop)sound?.click()
  if(p.climb&&Math.floor(p.climb.t*5)!==frame.rung)sound?.click()
  frame.rung=p.climb?Math.floor(p.climb.t*5):-1
  if(p.travel&&Math.floor(p.travel.t*6)!==frame.pull)sound?.step(.34)
  frame.pull=p.travel?Math.floor(p.travel.t*6):-1
  if(step>.48){sound?.step();step=0}
  if(host&&p.shot>previous.shot)sound?.shot()
  if(p.heal!==previous.heal)sound?.heal()
  if((host&&p.swing>previous.swing)||p.hit>previous.hit)sound?.swipe()
  if(p.pick!==previous.pick&&local.pick===p.pick)local.slot=p.equipped??p.slot
  for(const entry of p.history||[]){
   if(entry.i<=(previous.event||0))continue
   if(entry.error)log.line(entry.text,'#ff595e')
   else log.action('· '+entry.text)
  }
  if(log&&!p.climb&&previous.climb)log.action('reached floor '+(Math.floor(p.z)+1))
  if(log&&!p.hp&&previous.hp)log.action('went down')
 }
 // Reuse the ward's movement effects. Attenuation follows range,
 // while radial velocity independently changes playback rate.
 let nearest=4,source
 for(const e of s.enemies){
  if(!e.hp||!['chase','patrol','climbing'].includes(e.mode))continue
  const d=Math.hypot(e.x-p.x,e.y-p.y,e.z-p.z)
  if(d<nearest){nearest=d;source=e}
 }
 if(source&&now>(frame.shuffle||0)){
  const dt=(now-(frame.lastSound||now))/1000
  const closing=dt>0?((frame.range??nearest)-nearest)*rules.metres/dt:0
  const rate=343/(343-Math.max(-12,Math.min(12,closing)))
  const volume=(1-nearest/4)**.75*(Math.floor(source.z)===Math.floor(p.z)?1:.43)
  sound?.step(volume*(source.crawl?1.3:1.05),rate*(source.crawl?.61:.79))
  frame.range=nearest;frame.lastSound=now
  frame.shuffle=now+(source.crawl?740:540)/(s.key?1.5:1)
  if(now>(frame.growl||0)){sound?.growl(volume);frame.growl=now+3400}
 }
 if(!frame.dark&&s.time>=15){frame.dark=true;log.line('Power lost');sound?.cut()}
 if(!frame.beam&&s.time>=16.35){frame.beam=true;sound?.click()}
 sound?.vitals(p.hp,s.key)
 previous={...p}
 try{render(s,index,local.a,local.pitch,duo,host?null:feedback)}
 catch(error){
  if(usingBasic)throw error
  useBasic(error)
  render(s,index,local.a,local.pitch,duo,host?null:feedback)
 }
 display(p,local.slot,interrupted?"Reconnecting…":waitingForGuest?"Waiting for partner…":until>now?status:'')
 if(!s.end)requestAnimationFrame(frame)
 else if(room)setTimeout(()=>room.stop(),1500)
}

// A failed or slow download of the optional 3D engine must not strand the lobby.
function ready(){
 $('solo').textContent='Play solo'
 for(const id of ['solo','host','join'])$(id).disabled=false
}
let waitingForEngine=true
function engineReady(){
 if(!waitingForEngine)return
 waitingForEngine=false
 ready()
}
const loadTimer=setTimeout(engineReady,12000)
import('./scene.js').then(async module=>{
  await module.loaded
  renderer=module.renderer
  if(!active&&$('modelView').getContext('webgl2',{alpha:true,antialias:true})){
   try{closePreview=module.preview($('modelView'))}
   catch(error){$('cast').hidden=true;console.warn('Preview unavailable',error)}
  }
 })
 .catch(error=>console.warn('3D engine unavailable',error))
 .finally(()=>{
  clearTimeout(loadTimer)
  engineReady()
 })

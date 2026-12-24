import * as T from '../vendor/three.js'
import {timer} from './routes.js'

// Local +Z faces into the room. Keep moving parts outside the static batch.
export function interior(scene,game,{group,block,sign,lit,paint,matte,wall,instance}){
 const {fixtures,pass,state}=game
 const steel=0x66716a,trim=0x303d39,brass=0xc49156,canvas=0xc6c4b2
 const parts=[],chairs=[]
 const green=new T.PointLight(0x70ff99,.36,1.35,1.5)
 scene.add(green)
 const braid=paint(64,128,(c,w,h)=>{
  c.fillStyle='#79512d';c.fillRect(0,0,w,h)
  for(let i=-64;i<h;i+=7){
   c.fillStyle='#d2ac71'
   for(let x=0;x<w;x++)c.fillRect(x,i+x,1,4)
  }
 })
 braid.wrapT=T.RepeatWrapping;braid.repeat.y=3
 const cord=matte(0xffffff,braid)
 function rope(g,points,r=.012){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  const tube=new T.Mesh(new T.TubeGeometry(path,Math.max(12,points.length*3),r,8),cord)
  g.add(tube)
 }
 function station(g,live,part){
  block(g,trim,0,.48,.06,.47,.56,.12)
  block(g,canvas,0,.48,.125,.438,.53,.015)
  for(const s of [-1,1])block(g,steel,.202*s,.47,.14,.015,.52,.02)
  for(const [w,h] of [[.14,.045],[.045,.14]])block(g,lit(0x358e52),0,.65,.142,w,h,.012)
  block(g,0x151c1d,0,.328,.14,.341,.143,.02)
  block(g,steel,0,.26,.173,.361,.019,.102)
  const map=paint(256,68,()=>{})
  block(live,new T.MeshBasicMaterial({map}),0,.494,.143,.295,.077,.02)
  part.stock=instance(live,'Bandage',.135)
  part.stock.position.set(0,.27,.184)
  part.map=map
  green.position.copy(live.localToWorld(new T.Vector3(0,.55,.29)))
 }
 function floor(level,dynamic,z){
  for(const o of fixtures){
   if(Math.floor(o.z)!==z)continue
   const g=group(level,o.x,z,o.y),live=group(dynamic,o.x,z,o.y)
   g.rotation.y=live.rotation.y=Math.atan2(-o.dx,-o.dy)
   const part={o,live}
   parts.push(part)
   if(o.kind==='First aid'){station(g,live,part);continue}
   if(o.kind==='Fallen cabinet'){
    for(const s of [-1,1]){
     block(g,trim,.449*s,.23,0,.093,.46,.22)
     block(g,steel,.449*s,.028,0,.1,.052,.24)
    }
    const locker=group(g,0,.61)
    locker.rotation.z=.042
    block(locker,trim,0,0,0,.957,.304,.209)
    for(let i=-1;i<=1;i++){
     block(locker,0x646b5d,i*.314,0,0,.3,.277,.22)
     for(const s of [-1,1]){
      block(locker,steel,i*.314,.06,.117*s,.11,.019,.025)
      for(let j=0;j<4;j++)block(locker,0x222720,i*.314,-.02-j*.021,.112*s,.159,.009,.006)
     }
    }
    continue
   }
   const door=o.kind==='Door',vent=o.kind==='Vent'
   const low=door||vent?0:.235,high=door?.8:vent?.495:.776,w=door?.64:.62
   for(const side of [-1,1]){
    block(g,wall,side*(1+w)/4,.475,0,(1-w)/2,.95,.07)
    block(g,trim,side*w/2,(high+low)/2,0,.026,high-low,.096)
   }
   block(g,wall,0,(high+.95)/2,0,w,.95-high,.07)
   if(low)block(g,wall,0,low/2,0,w,low,.07)
   block(g,steel,0,high,0,w,.027,.102)
   const slide=part.slide=group(live,0,0,0)
   if(door){
    for(const side of [-1,1]){
     const panel=group(slide,.154*side,.397,0)
     block(panel,0x36534f,0,0,0,.304,.785,.04)
     for(const face of [-1,1]){
      block(panel,steel,0,-.305,.023*face,.29,.143,.007)
      block(panel,0x172c31,0,.154,.022*face,.128,.238,.008)
      block(panel,0x496665,0,.154,.027*face,.102,.207,.004)
      block(panel,brass,-.109*side,-.03,.031*face,.018,.118,.019)
     }
    }
    continue
   }
   if(vent){
    block(slide,trim,0,.245,0,.605,.465,.025)
    for(let j=0;j<11;j++)block(slide,steel,0,.064+.036*j,.013,.54,.014,.024).rotation.x=-.38
    block(g,sign('SERVICE  •  F'+(1+Math.floor(fixtures[o.other].z))),0,.62,.041,.445,.089,.009)
   }else{
    block(g,steel,0,low,0,w,.036,.135)
    const glass=new T.MeshStandardMaterial({color:0x899c91,transparent:true,opacity:.51,roughness:.45})
    block(slide,glass,0,.506,0,.596,.501,.012)
    for(const j of [-1,0,1])block(slide,trim,.29*j,.506,0,.012,.5,.031)
    block(slide,trim,0,.506,0,.594,.018,.03)
   }
   const knot=part.knot=group(live,.239,vent?.39:.298,.074)
   block(g,brass,.239,knot.position.y,.052,.055,.05,.061)
   for(let i=0;i<3;i++)rope(knot,Array.from({length:13},(_,j)=>[.032*Math.cos(j*Math.PI/6),.032*Math.sin(j*Math.PI/6),i*.014]),.007)
   rope(knot,[[0,0,.025],[.021,-.064,.034],[.008,-.14,.045],[-.029,-.246,.074]])
   if(!vent)rope(knot,[[0,0,0],[0,.019,-.09],[0,-.012,-.18],[.015,-.26,-.21]])
  }
 }
 // An enclosed duct outside the perimeter joins two actual crouch openings.
 const vent=fixtures.find(o=>o.kind==='Vent')
 let shaft,line
 if(vent){
  const other=fixtures[vent.other],bottom=Math.floor(Math.min(other.z,vent.z)),h=Math.abs(other.z-vent.z)+.56
  shaft=group(scene,vent.x,bottom,vent.y);shaft.rotation.y=-vent.dx*Math.PI/2
  block(shaft,trim,0,h/2,-.676,.81,h,.036)
  for(const s of [-1,1])block(shaft,steel,s*.392,h/2,-.33,.024,h,.674)
  for(const y of [0,h])block(shaft,trim,0,y,-.33,.78,.025,.67)
  for(let y=.13;y<h;y+=.36)block(shaft,0x89938b,0,y,-.642,.78,.027,.028)
  line=group(shaft)
  rope(line,[[.239,.4,0],[.21,.38,-.23],[.21,h-.19,-.23],[.239,h-.17,0]],.017)
 }
 function update(p,z,time){
  if(shaft){
   shaft.visible=p.travel?.kind==='Vent'||[vent,fixtures[vent.other]].some(o=>Math.floor(o.z)===z)
   line.visible=!!pass.controls(vent).tied
  }
  green.visible=false
  for(const a of parts){
   const o=a.o,l=pass.controls(o)
   if(Math.floor(o.z)!==z)continue
   if(a.stock){
    green.visible=true
    a.stock.visible=state.refill<=time
    const label=timer(state.refill-time)
    if(a.label===label)continue
    const c=a.map.image.getContext('2d')
    c.fillStyle='#071a14';c.fillRect(0,0,256,68)
    c.fillStyle='#85ffab';c.font='bold 63px monospace';c.textAlign='center';c.fillText(label,128,56)
    a.map.needsUpdate=true;a.label=label
   }
   if(!a.slide)continue
   const progress=l.at===undefined?0:T.MathUtils.smoothstep(time-l.at,0,.36)
   const open=l.at===undefined?0:l.open?progress:1-progress
   if(o.kind==='Door')a.slide.scale.x=1-.99*open
   else{
    a.slide.position.y=(o.kind==='Vent'?.49:.76)*open
    a.slide.scale.y=1-.99*open
    const tying=state.players.find(q=>q.travel?.kind==='Tie rope'&&q.travel.id===o.id)
    a.knot.visible=!!l.tied||!!tying
    a.knot.scale.setScalar(tying?tying.travel.t:1)
   }
  }
  for(const [mesh,o] of chairs)mesh.position.set(o.x,Math.floor(o.z),o.y)
 }
 return {floor,update,chairs}
}

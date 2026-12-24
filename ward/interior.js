import * as T from '../vendor/three.js'
import {timer,opening} from './routes.js'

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
    // The fallen locker rests on the floor and a tipped equipment trolley.
    const locker=group(g,-.035,.455)
    locker.rotation.z=.765
    const enamel=[0x88755c,0x777f71,0x536761,0x978979][z%4]
    block(locker,trim,0,0,0,1.1,.204,.212)
    for(const face of [-1,1]){
     block(locker,enamel,0,0,.108*face,1.067,.183,.009)
     block(locker,steel,-.27,.047,.124*face,.138,.016,.023)
     for(let j=0;j<3+z%4;j++)block(locker,trim,.346+j*.026,0,.114*face,.012,.116,.006)
     for(const x of [-.465,.465])block(locker,brass,x,-.086,.116*face,.051,.012,.01)
    }
    for(const side of [-1,1]){
     block(g,steel,.376,.034,side*.12,.23,.036,.032)
     for(const x of [.27,.47])block(g,steel,x,.286,side*.12,.022,.551,.026)
     block(g,trim,.37,.565,side*.12,.23,.029,.035)
    }
    for(const y of [.07,.28,.55])block(g,enamel,.37,y,0,.204,.017,.255)
    block(g,steel,-.316,.134,0,.142,.062,.19).rotation.z=.765
    continue
   }
   const door=o.kind==='Door',vent=o.kind==='Vent'
   const low=door||vent?0:.235,high=door?.8:vent?.495:.776,w=door?.64:vent?.62:.828
   for(const side of [-1,1]){
    block(g,wall,side*(1+w)/4,.475,0,(1-w)/2,.95,.07)
    block(g,trim,side*w/2,(high+low)/2,0,.026,high-low,.096)
   }
   block(g,wall,0,(high+.95)/2,0,w,.95-high,.07)
   if(low)block(g,wall,0,low/2,0,w,low,.07)
   block(g,steel,0,high,0,w,.027,.102)
   const slide=part.slide=group(live,0,0,0)
   if(door){
    part.leaves=[]
    for(const side of [-1,1]){
     const hinge=group(slide,.307*side)
     part.leaves.push({hinge,side})
     const panel=group(hinge,-.153*side,.397,0)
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
    for(const side of [-1,1]){
     block(slide,steel,side*.284,.244,.018,.018,.455,.012)
     for(let i=0;i<5;i++)block(g,brass,side*.31,.043+i*.102,.052,.011,.011,.009)
    }
    for(let j=0;j<11;j++)block(slide,steel,0,.064+.036*j,.013,.54,.014,.024).rotation.x=-.38
    block(g,sign('SERVICE  •  F'+(1+Math.floor(fixtures[o.other].z))),0,.62,.041,.445,.089,.009)
   }else{
    block(g,steel,0,low,0,w,.036,.135)
    const glass=new T.MeshStandardMaterial({color:0x899c91,transparent:true,opacity:.51,roughness:.45})
    for(const side of [-1,1]){
     const panel=group(side<0?slide:g,.198*side,.506,side*.019)
     block(panel,glass,0,0,0,.38,.501,.009)
     for(const j of [-1,0,1]){
      block(panel,trim,.193*j,0,0,.013,.502,.022)
      block(panel,trim,0,.244*j,0,.395,.014,.025)
     }
    }
    block(slide,brass,-.04,.448,.006,.015,.084,.025)
    block(g,sign('F'+(1+Math.floor(fixtures[o.other].z))+'  •  FIRE ESCAPE'),0,.863,.04,.45,.074,.01)
   }
   const knot=part.knot=group(live,.239,vent?.39:.298,.074)
   block(g,brass,.239,knot.position.y,.052,.055,.05,.061)
   for(let i=0;i<3;i++)rope(knot,Array.from({length:13},(_,j)=>[.032*Math.cos(j*Math.PI/6),.032*Math.sin(j*Math.PI/6),i*.014]),.007)
   rope(knot,[[0,0,.025],[.021,-.064,.034],[.008,-.14,.045],[-.029,-.246,.074]])
   if(!vent)rope(knot,[[0,0,0],[0,.019,-.09],[0,-.012,-.18],[.015,-.26,-.21]])
  }
 }
 // An enclosed duct outside the perimeter joins two actual crouch openings.
 const spans=[]
 for(const o of fixtures){
  if(o.lower||o.other==null)continue
  const other=fixtures[o.other],bottom=Math.floor(other.z),height=o.z-other.z
  const shaft=group(scene,o.x,bottom,o.y),line=group(shaft)
  shaft.rotation.y=-o.dx*Math.PI/2
  spans.push({shaft,line,o,other})
  if(o.kind==='Window'){
   // Exterior brick piers, cornices and a neighbouring dark ward.
   for(const side of [-1,1])block(shaft,trim,.49*side,height/2+.48,-.062,.056,height+1,.1)
   for(let y=0;y<=height;y++)block(shaft,steel,0,y+.195,-.076,.94,.052,.147)
   block(shaft,0x16272f,0,height/2,-4,7,height+7,.07)
   for(let y=-1;y<=height+1;y++)for(let i=-2;i<=2;i++){
    block(shaft,trim,i,y,-3.95,.57,.64,.048)
    for(const k of [-1,1])block(shaft,(i+y)%5?0x0b161a:lit(0x635538),i+.128*k,y,-3.91,.235,.6,.024)
   }
   rope(line,[[.239,height+.3,0],[.155,height+.28,-.17],[.12,.37,-.21],[.21,.29,0]],.015)
   continue
  }
  const h=height+.56
  block(shaft,trim,0,h/2,-1.125,.81,h,.036)
  for(const s of [-1,1])block(shaft,steel,s*.392,h/2,-.555,.024,h,1.11)
  for(const y of [0,h])block(shaft,trim,0,y,-.55,.78,.025,1.1)
  for(const y of [.53,height])block(shaft,steel,0,y,-.238,.78,.021,.476)
  block(shaft,trim,0,h/2,-.46,.78,height-.53,.027)
  for(let y=.13;y<h;y+=.36)block(shaft,0x89938b,0,y,-1.092,.78,.027,.028)
  rope(line,[[.239,.4,0],[.21,.38,-.68],[.21,h-.19,-.68],[.239,h-.17,0]],.017)
 }
 function update(p,z,time){
  for(const {shaft,line,o,other} of spans){
   shaft.visible=[o,other].some(v=>p.travel?.id===v.id||Math.floor(v.z)===z)
   line.visible=!!pass.controls(o).tied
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
   const open=opening(l,time)
   if(a.leaves)for(const {hinge,side} of a.leaves)hinge.rotation.y=side*o.swing*open*Math.PI/2
   else{
    if(o.kind==='Vent')a.slide.rotation.x=open*1.53
    else a.slide.position.x=.396*open
    const tying=state.players.find(q=>q.travel?.kind==='Tie rope'&&q.travel.id===o.id)
    a.knot.visible=!!l.tied||!!tying
    a.knot.scale.setScalar(tying?tying.travel.t:1)
   }
  }
  for(const [mesh,o] of chairs)mesh.position.set(o.x,Math.floor(o.z),o.y)
 }
 return {floor,update,chairs}
}

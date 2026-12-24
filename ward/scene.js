import {collapse} from './ragdoll.js'
import * as T from '../vendor/three.js'
import {relics,rules as R} from './config.js'
import {floor,dist,facing} from './game.js'

// World axes are east, elevation, south. A cell is three metres across.
const pi=Math.PI,box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,16,12)
function group(parent,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
}
function paint(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h
 fn(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
const lit=color=>new T.MeshBasicMaterial({color})
const matte=(color,map=null)=>new T.MeshStandardMaterial({color,map,roughness:.84})
function finish(map,color,roughness,metalness,bumpScale){
 return new T.MeshStandardMaterial({color,map,metalness,roughness,bumpMap:map,bumpScale,roughnessMap:map})
}
function patina(fabric){
 const rand=randomizer(fabric?'linen':'oxide')
 return paint(256,256,(c,w,h)=>{
  c.fillStyle=fabric?'#ece8dc':'#858982';c.fillRect(0,0,w,h)
  if(fabric)for(let i=0;i<w;i+=3){
   c.fillStyle='#30211825';c.fillRect(i,0,1,h);c.fillRect(0,i,w,1)
  }
  for(let i=0;i<6200;i++){
   c.fillStyle=fabric?'#48372423':rand()<.6?'#4f1f0b98':'#be71376a'
   const r=fabric?2:rand()**5*9+1;c.fillRect(rand()*w,rand()*h,r,r)
  }
 })
}
const weave=patina(true),oxide=patina(false)
const fabric=color=>finish(weave,color,1,0,.001)

function mesh(parent,shape,color,x,y,z,w,h,d){
 const m=new T.Mesh(shape,color.isMaterial?color:matte(color))
 m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
}
const block=(g,...a)=>mesh(g,box,...a)
const oval=(g,...a)=>mesh(g,ball,...a)
function streak(c,x,y,w,h,tint){
 const grad=c.createLinearGradient(0,y,0,y+h)
 grad.addColorStop(0,tint);grad.addColorStop(1,'transparent')
 c.fillStyle=grad;c.fillRect(x,y,w,h)
}
function surface(type,random){
 const wall=type==='wall'
 const map=paint(512,512,(c,w,h)=>{
  c.fillStyle=wall?'#b9b9a4':type==='floor'?'#747b71':'#85867b';c.fillRect(0,0,w,h)
  if(wall){
   c.fillStyle='#43615c';c.fillRect(0,258,w,254)
   c.fillStyle='#1c3838';c.fillRect(0,250,w,8);c.fillRect(0,476,w,36)
   c.fillStyle='#947354';c.fillRect(0,242,w,4)
  }
  const s=type==='ceiling'?128:64
  for(let x=0;x<w;x+=s)for(let y=wall?258:0;y<h;y+=s){
   c.fillStyle='rgba(8,19,16,'+random()*.21+')';c.fillRect(x,y,s,s)
   c.strokeStyle='#14201d80';c.lineWidth=2;c.strokeRect(x,y,s,s)
   c.strokeStyle='#e2e9d122';c.strokeRect(x+2,y+2,s-4,s-4)
  }
  for(let i=0;i<135;i++){
   const x=random()*w,y=random()*h,r=random()*88+9
   const grad=c.createRadialGradient(x,y,0,x,y,r)
   grad.addColorStop(0,random()<.3?'#62331750':'#16191767');grad.addColorStop(1,'transparent')
   c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2)
  }
  if(wall)for(let i=0;i<100;i++){
   const x=random()*512,y=random()<.6?0:random()*480
   streak(c,x,y,1+random()*7,20+random()*200,'#291f15a0')
   c.fillStyle=random()<.5?'#473c31aa':'#b9af96bb'
   for(let j=0;j<65;j++)c.fillRect(x+(random()-.5)*28,y+random()**3*50,random()*6,random()*4)
  }
  for(let i=0;i<18;i++){
   let x=random()*512,y=random()*512
   c.strokeStyle='#070b0980';c.beginPath();c.moveTo(x,y)
   for(let j=0;j<20;j++){x+=random()*10-4;y+=random()*7;c.lineTo(x,y)}
   c.stroke()
  }
  for(let i=0;i<48000;i++){
   c.fillStyle=random()<.5?'#ffffff16':'#00000025'
   c.fillRect(random()*512,random()*512,1+random()*2,1+random()*2)
  }
  for(let i=0;i<4;i++){streak(c,0,0,512,55,'#0a0b0990');c.translate(512,0);c.rotate(pi/2)}
 })
 const wet=type==='floor'
 return finish(map,0xffffff,wet?.32:1,wet?.13:0,wet?.0015:.006)
}
function sign(text,color='#c6cebb',back='#20312d'){
 return matte(0xffffff,paint(512,128,(c,w,h)=>{
  c.fillStyle=back;c.fillRect(0,0,w,h);c.strokeStyle=color;c.lineWidth=4;c.strokeRect(7,7,w-14,h-14)
  c.font='bold 65px monospace';c.fillStyle=color;c.textAlign='center';c.fillText(text,256,86,460)
  for(let i=0;i<500;i++)c.fillRect(Math.random()*w,Math.random()*h,2,1)
 }))
}
const steel=finish(oxide,0xd1ddd9,.86,.58,.002),rust=finish(oxide,0xc18156,1,.42,.003),black=0x171716,bone=0xd8c59e
function bed(g){
 block(g,rust,0,.175,0,.34,.035,.69)
 block(g,0x827560,0,.21,0,.32,.055,.66)
 oval(g,0xaca58e,0,.25,-.22,.15,.035,.09)
 for(const s of [-1,1]){
  for(const t of [-1,1]){
   block(g,steel,.15*s,.22,.32*t,.016,.36,.016)
   oval(g,black,.15*s,.044,.32*t,.032,.04,.018)
  }
  for(const y of [.29,.37])block(g,rust,0,y,.32*s,.31,.014,.014)
  for(let i=-2;i<=2;i++)block(g,steel,.05*i,.33,.32*s,.007,.08,.007)
  block(g,steel,.15*s,.11,0,.012,.014,.64)
 }
}
// Articulated patients with cloth folds, sunken sockets and exposed sutures.
function figure(g,variant,boss=false,witch=false){
 const skin=witch?0x98826b:[0x899583,0xa59980,0x999184][variant%3]
 const cloth=fabric(witch?0x543467:boss?0x795343:[0x96a69b,0xa49e7f,0x908080][variant%3])
 const eye=lit(boss?0xff712f:witch?0xa1ffdb:0xd3d7ad)
 const body=group(g),head=group(body,0,.505,0),arms=[],legs=[],knees=[]
 oval(body,cloth,0,.34,0,.096,.134,.065)
 mesh(body,new T.CylinderGeometry(.078,witch?.105:.1,.17,16),cloth,0,.3,0,1,1,.75)
 for(let j=-3;j<=3;j++)oval(body,cloth,j*.022,.3,-.055+.002*j*j,.009,.088,.009).rotation.z=j*.08
 oval(body,skin,0,.46,0,.038,.06,.036)
 oval(head,skin,0,.017,0,.061,.079,.064)
 oval(head,skin,0,-.024,-.018,.049,.047,.05)
 oval(head,skin,0,-.002,-.064,.011,.022,.014)
 oval(head,black,0,-.038,-.062,.026,.012,.008)
 for(let i=-2;i<=2;i++)oval(head,bone,i*.008,-.034,-.07,.003,.005,.002)
 for(const s of [-1,1]){
  oval(head,0x322524,s*.026,.015,-.055,.023,.017,.012)
  oval(head,eye,s*.026,.015,-.067,.008,.006,.005)
  oval(head,skin,s*.06,.006,0,.012,.022,.012)
  const arm=group(body,s*.087,.418,0)
  arms.push(arm)
  oval(arm,cloth,0,-.045,0,.035,.075,.036)
  oval(arm,skin,0,-.146,0,.022,.07,.024)
  oval(arm,skin,0,-.21,0,.024,.031,.016)
  for(let i=-2;i<=2;i++)oval(arm,skin,i*.009,-.24,-.005,.004,.027,.005)
  const leg=group(body,s*.045,.246,0);legs.push(leg)
  oval(leg,cloth,0,-.058,0,.04,.086,.045)
  const knee=group(leg,0,-.118,0)
  knees.push(knee)
  oval(knee,skin,0,0,-.005,.029,.03,.03)
  oval(knee,skin,0,-.052,0,.025,.068,.032)
  oval(knee,black,0,-.105,-.014,.033,.024,.059)
  if(!witch){
   oval(head,skin,s*.025,.032,-.055,.027,.01,.012).rotation.z=s*.23
   oval(head,skin,s*.034,-.005,-.051,.019,.014,.011)
   oval(head,0x352921,s*.007,-.016,-.073,.004,.002,.003)
   oval(body,skin,s*.039,.443,-.04,.047,.008,.013).rotation.z=s*.25
   oval(arm,skin,0,-.111,.003,.026,.029,.027)
  }
 }
 if(witch||variant%2){
  oval(head,black,0,.07,.009,.069,.043,.069)
  for(let i=0;i<19;i++){
   const a=i*.235-.55
   oval(head,black,.061*Math.cos(a),-.01,.061*Math.sin(a),.011,.084+(i%5)*.015,.016)
  }
 }
 if(!witch){
  const gown=new T.CylinderGeometry(.079,.104,.184,32,3,true)
  const pos=gown.attributes.position
  for(let i=0;i<pos.count;i++){
   const angle=Math.atan2(pos.getZ(i),pos.getX(i))
   const fold=1+.037*Math.sin(11*angle)
   pos.setXYZ(i,pos.getX(i)*fold,pos.getY(i)+(pos.getY(i)<-.08?.012*Math.sin(7*angle):0),pos.getZ(i)*fold)
  }
  gown.computeVertexNormals()
  mesh(body,gown,cloth,0,.257,0,1,1,.74)
  oval(body,0x4e3f36,0,.31,0,.1,.009,.075)
  for(let j=0;j<13;j++){
   const a=j*.61
   oval(body,0x5e382a,Math.sin(a)*.065,.24+.042*Math.cos(j),-.073+.019*Math.sin(a)**2,.004+j%3*.003,.006+(j%4)*.007,.004)
  }
  // Wrist bands, patient ID, dressings and a hanging cannula.
  block(body,bone,.05,.378,-.064,.044,.032,.004)
  for(let i=0;i<3;i++)block(body,black,.05,.371+i*.007,-.067,.029,.002,.002)
  for(const arm of arms)oval(arm,bone,0,-.183,0,.025,.009,.025)
  if(variant%3===0||boss){
   const tube=new T.CatmullRomCurve3([new T.Vector3(0,.477,-.071),new T.Vector3(.064,.421,-.106),
    new T.Vector3(.086,.25,-.096),new T.Vector3(.015,.224,-.117),new T.Vector3(-.063,.37,-.066)])
   mesh(body,new T.TubeGeometry(tube,20,.004,6,false),0x433226,0,0,0,1,1,1)
  }
  if(variant%3===1)oval(head,bone,.021,.016,-.06,.029,.024,.012)
  for(let i=0;i<7;i++){
   oval(body,0x50221e,-.047+.014*i,.393-.014*i,-.067,.007,.019,.004).rotation.z=.55
   oval(head,0x542c26,.006*i,.04+.003*i,-.06+i*.003,.002,.009,.004)
  }
  head.rotation.z=witch?0:variant%2?.22:-.23
 }
 if(boss){
  body.scale.set(1.32,1.28,1.28)
  for(let i=0;i<11;i++)oval(body,i%3?0x703c34:eye,.08+Math.sin(i)*.04,.447+Math.cos(i)*.042,-.05,.027,.034,.025)
 }
 if(witch){
  oval(body,cloth,0,.255,-.058,.1,.043,.124)
  block(body,cloth,0,.195,-.122,.178,.108,.052)
  mesh(head,new T.ConeGeometry(.108,.22,24),cloth,0,.163,0,1,1,1).rotation.z=.28
  oval(head,cloth,0,.071,0,.143,.012,.129)
  oval(body,eye,0,.392,-.076,.012,.019,.01)
 }
 return {body,arms,legs,knees,head}
}
function prop(g,k){
 const red=0x852b23
 if(k==='Witch'){
  const w=figure(g,1,false,true)
  w.body.position.y=.023
  w.legs.forEach((leg,i)=>{
   leg.rotation.x=1.44;w.knees[i].rotation.x=-1.43
   w.arms[i].rotation.x=.39
  })
  g.userData.witch=w
  return
 }
 if(k==='Chest key'){
  const brass=0xffc04b
  mesh(g,new T.TorusGeometry(.032,.008,8,20),brass,-.044,0,0,1,1,1)
  block(g,brass,.03,0,0,.105,.014,.014)
  for(const x of [.058,.08])block(g,brass,x,-.014,0,.012,.027,.014)
  return
 }
 if(k==='Main exit'){
  for(const x of [-.16,.16]){
   block(g,steel,x,.39,0,.31,.78,.045)
   block(g,black,x,.555,-.025,.21,.22,.018)
   for(let i=-2;i<=2;i++)block(g,steel,x+.04*i,.555,-.04,.007,.22,.009)
   block(g,steel,x,.35,-.045,.22,.024,.04)
  }
  block(g,sign('EXIT','#fff6df','#9b271c'),0,.852,0,.41,.11,.08)
  for(let i=-4;i<=4;i++)oval(g,rust,.033*i,.36+.004*i*i,-.075,.024,.012,.01)
  block(g,0xb58b46,0,.33,-.1,.06,.072,.035)
  return
 }
 if(k==='Hospital map'){
  for(let i=-1;i<=1;i++)block(g,bone,.056*i,0,0,.057,.14,.01).rotation.y=i*.32
  for(let i=0;i<5;i++)block(g,black,0,i*.019-.04,-.009,.047,.005,.005)
  block(g,red,.045,.02,-.018,.029,.009,.009)
 }else if(k==='Radar'){
  block(g,black,0,0,0,.11,.16,.05)
  oval(g,lit(0x54ce83),0,.02,-.03,.042,.042,.006)
  block(g,steel,.045,.105,0,.009,.09,.009)
 }else if(k==='Revolver'){
  const gunmetal=new T.MeshStandardMaterial({color:0x41494b,roughness:.38,metalness:.42})
  const tube=(x,y,r,len,finish)=>mesh(g,new T.CylinderGeometry(r,r,len,20),finish,x,y,0,1,1,1).rotation.z=pi/2
  tube(.059,.027,.015,.119,gunmetal)
  tube(.114,.027,.017,.013,steel)
  tube(.121,.027,.011,.002,black)
  tube(.056,.009,.007,.085,black)
  tube(-.033,.015,.036,.069,gunmetal)
  for(let j=0;j<6;j++){
   const angle=j*pi/3
   oval(g,black,-.069,.015+.023*Math.cos(angle),.023*Math.sin(angle),.002,.007,.007)
   oval(g,0x202323,-.032,.015+.034*Math.cos(angle),.034*Math.sin(angle),.026,.004,.004)
  }
  block(g,gunmetal,-.04,.052,0,.094,.008,.022)
  block(g,black,-.082,.061,0,.012,.012,.022)
  block(g,gunmetal,-.08,.018,0,.025,.063,.037)
  mesh(g,new T.TorusGeometry(.022,.003,6,16),gunmetal,-.04,-.034,0,1,.85,1)
  oval(g,0x462719,-.087,-.041,0,.029,.06,.024).rotation.z=-.24
  block(g,black,.094,.046,0,.012,.012,.005)
 }else if(k==='Crowbar'){
  block(g,rust,0,0,0,.4,.023,.023)
  block(g,steel,.21,.022,0,.023,.075,.023).rotation.z=.45
  block(g,steel,.187,.056,0,.055,.012,.025)
 }else if(k==='IV stand'){
  block(g,steel,0,0,0,.51,.015,.014)
  for(const x of [-.25,.25])block(g,steel,x,0,0,.014,.14,.014)
  for(const y of [-.06,.06])oval(g,black,-.26,y,0,.02,.019,.012)
 }else if(k==='Medical pipe'){
  mesh(g,new T.CylinderGeometry(.014,.014,.38,16),rust,0,0,0,1,1,1).rotation.z=pi/2
  for(const x of [-.165,-.153,-.141,.133,.15,.17])mesh(g,new T.CylinderGeometry(.019,.019,.009,16),steel,x,0,0,1,1,1).rotation.z=pi/2
  oval(g,rust,.18,0,0,.021,.023,.021)
  mesh(g,new T.CylinderGeometry(.018,.018,.06,16),rust,.18,.03,0,1,1,1)
  mesh(g,new T.CylinderGeometry(.021,.021,.014,16),steel,.18,.059,0,1,1,1)
  oval(g,black,.18,.067,0,.015,.002,.015)
 }else if(k==='Bandage'||k==='Ammunition'){
  block(g,k==='Bandage'?bone:0x4a5938,0,0,0,.17,.106,.09)
  if(k==='Bandage')for(const a of [0,pi/2])block(g,red,0,0,-.047,.07,.018,.006).rotation.z=a
  else for(let i=-2;i<=2;i++)oval(g,0xdba85e,.028*i,.05,0,.01,.037,.01)
 }else if(k===relics[4]){
  oval(g,bone,0,0,0,.061,.061,.061);oval(g,red,0,0,-.049,.035,.035,.02);oval(g,black,0,0,-.067,.014,.023,.005)
 }else if(k===relics[3]){
  mesh(g,new T.OctahedronGeometry(),lit(0xe03747),0,0,0,.065,.125,.065)
 }else{
  const leather=[0x57362d,0x432038,0x182b3c][relics.indexOf(k)]
  block(g,bone,0,0,0,.13,.16,.043)
  for(const s of [-1,1])block(g,leather,0,0,s*.025,.146,.176,.01)
  block(g,leather,-.068,0,0,.019,.174,.06)
  for(let i=0;i<=relics.indexOf(k);i++)block(g,0xe8b661,i*.024-.022,0,-.032,.008,.092,.004)
 }

}
// A separate civilian rig keeps patient materials and poses off the co-op partner.
function modelIndex(p,slot){
 return slot===3?-1:slot!==1?slot:p.tool==='Crowbar'?3:p.tool==='IV stand'?4:1
}
function survivor(scene){
 const root=group(scene),body=group(root),shirt=fabric(0x4cd5bc),skin=0xca906b,hair=0x382722
 const denim=0x293849,boots=0x251e1b
 function profile(parent,material,points,depth){
  const shape=new T.LatheGeometry(points.map(([y,r])=>new T.Vector2(r,y)),24)
  return mesh(parent,shape,material,0,0,0,1,1,depth)
 }
 profile(body,shirt,[[.252,.078],[.264,.082],[.279,.075],[.346,.079],[.39,.095],[.412,.091],[.428,.048],[.43,.03]],.64)
 oval(body,denim,0,.25,0,.079,.042,.052)
 oval(body,boots,0,.269,0,.081,.014,.054)
 block(body,steel,0,.27,-.054,.028,.016,.006)
 oval(body,skin,0,.438,0,.029,.045,.028)
 oval(body,0x222728,0,.428,0,.041,.007,.036)
 block(body,0xebe4cc,-.046,.383,-.054,.033,.017,.004)
 block(body,denim,-.046,.383,-.057,.022,.004,.002)
 const head=group(body,0,.45,0)
 profile(head,skin,[[0,.014],[.01,.026],[.025,.035],[.056,.044],[.081,.045],[.098,.038],[.108,.019],[.11,0]],1.05)
 oval(head,hair,0,.09,.004,.048,.031,.051)
 oval(head,hair,0,.065,.024,.046,.046,.029)
 oval(head,hair,-.015,.091,-.032,.032,.012,.019).rotation.z=.28
 oval(head,skin,0,.045,-.043,.006,.013,.008)
 oval(head,0x7f4b3a,0,.023,-.036,.013,.0018,.003)
 const limbs=[]
 for(const side of [-1,1]){
  oval(head,skin,.043*side,.046,0,.007,.013,.008)
  oval(head,0xeee0cf,.017*side,.057,-.042,.009,.004,.003)
  oval(head,0x261f1d,.017*side,.057,-.045,.0035,.0037,.002)
  oval(head,hair,.017*side,.066,-.042,.012,.0025,.003).rotation.z=side*.1
  oval(head,hair,.041*side,.07,0,.006,.023,.021)
  const thigh=group(body,.042*side,.246,0),shin=group(thigh,0,-.111,0)
  oval(thigh,denim,0,-.054,0,.036,.08,.041)
  oval(shin,denim,0,-.045,0,.029,.072,.031)
  oval(shin,boots,0,-.113,-.013,.031,.022,.055)
  const upper=group(body,.089*side,.395,0),fore=group(upper,0,-.098,0)
  oval(upper,skin,0,-.062,0,.023,.061,.024)
  oval(upper,shirt,0,-.021,0,.034,.055,.038)
  oval(fore,skin,0,-.044,0,.019,.063,.022)
  oval(fore,skin,0,-.107,0,.018,.028,.022)
  for(let i=0;i<4;i++)oval(fore,skin,.008*(i-1.5),-.125,-.01,.004,.014,.006)
  limbs.push({side,thigh,shin,upper,fore})
 }
 const grip=group(limbs[0].fore,0,-.112,-.004)
 const gown=group(body),coat=group(body),mask=group(head),specs=group(head),lamp=group(head)
 profile(gown,shirt,[[.135,.113],[.24,.09],[.305,.084]],.72)
 const white=fabric(0xe3e4d9)
 profile(coat,white,[[.15,.109],[.28,.088],[.39,.1],[.423,.065]],.72)
 for(const s of [-1,1]){
  block(coat,white,s*.032,.38,-.071,.028,.095,.009).rotation.z=s*-.36
  mesh(specs,new T.TorusGeometry(.015,.0026,6,20),black,s*.018,.057,-.048,1,.8,1)
  block(specs,black,s*.035,.058,-.024,.003,.004,.05)
 }
 block(specs,black,0,.059,-.049,.011,.003,.004)
 oval(mask,0x7ac9c5,0,.03,-.039,.04,.023,.015)
 oval(lamp,black,0,.079,0,.05,.012,.054)
 oval(lamp,lit(0xffefb3),0,.079,-.055,.016,.014,.008)
 const gear=['Revolver','Medical pipe','Bandage','Crowbar','IV stand'].map((k,i)=>{
  const model=group(grip)
  prop(model,k)
  const long=i===1||i>2
  model.scale.setScalar(long?.85:i===0?.72:.58)
  model.rotation.y=long?.32:i===0?Math.PI/2:0
  model.position.set(0,long?.075:.035,i===0?-.061:0)
  if(long)model.rotation.z=1.18
  return model
 })
 const muzzle=oval(gear[0],lit(0xffe19d),.14,.025,0,.046,.019,.019)
 const wrist=new T.Quaternion(),axis=new T.Vector3(1,0,0)
 let previous,phase=0
 return function pose(q,time,visible){
  shirt.color.set(q.color||0x4cd5bc)
  gown.visible=q.outfit==='Patient gown';coat.visible=q.outfit==='Lab coat'
  specs.visible=q.accessory==='Glasses';mask.visible=q.accessory==='Face mask';lamp.visible=q.accessory==='Headlamp'
  root.visible=visible
  if(!visible){previous=null;return}
  const walked=previous?dist(previous,q):0
  phase+=walked*12
  previous={x:q.x,y:q.y}
  const stride=q.climb?Math.sin(time*11):walked>.0001?Math.sin(phase):0
  const slot=[q.gun,q.pipe,q.wraps>0][q.slot]?q.slot:3
  gear.forEach((m,i)=>m.visible=i===modelIndex(q,slot))
  root.position.set(q.x,q.z-.5,q.y);root.rotation.y=-q.a
  body.position.y=Math.abs(stride)*.009+Math.sin(time*3)*.002
  head.rotation.x=q.pitch*.65
  const recoil=Math.max(0,q.shot-time-R.shotDelay+.18)
  const swing=swingPhase(q.swing-time)
  const aim=slot===0?q.pitch*.65+recoil:slot===1?swing*2:-.3
  for(const {side,thigh,shin,upper,fore} of limbs){
   thigh.rotation.x=.48*side*stride
   shin.rotation.x=-.08-Math.max(0,side*stride)*.34
   const hold=slot!==3&&(side<0||slot!==1)
   upper.rotation.z=hold?-side*.27:side*.09
   upper.rotation.x=hold?1.17+aim:q.climb?2.5+side*stride*.45:-.29*side*stride
   fore.rotation.x=hold?.4:.14
   fore.rotation.z=hold?-side*.4:0
  }
  // Keep the barrel aligned with the view even when the elbows turn inward.
  const hand=limbs[0]
  grip.quaternion.copy(hand.upper.quaternion).multiply(hand.fore.quaternion).invert()
   .multiply(wrist.setFromAxisAngle(axis,slot===0?q.pitch+recoil:slot===1?swing*2:0))
  muzzle.visible=recoil>.06
 }
}

// Batch repeated hospital fixtures by geometry and finish.
function batch(root){
 const sets=new Map()
 root.updateMatrixWorld(true)
 root.traverse(o=>{
  if(!o.isMesh)return
  const key=o.geometry.id+'/'+(o.material.map||o.material.isMeshBasicMaterial?o.material.id:o.material.color.getHex())
  if(!sets.has(key))sets.set(key,[])
  sets.get(key).push(o)
 })
 root.clear()
 for(const objects of sets.values()){
  const a=objects[0],m=new T.InstancedMesh(a.geometry,a.material,objects.length)
  objects.forEach((o,i)=>m.setMatrixAt(i,o.matrixWorld))
  m.castShadow=m.receiveShadow=true
  root.add(m)
 }
}
function broadcast(){
 const image=paint(256,160,(c,w,h)=>{
  const rand=randomizer('last broadcast')
  c.fillStyle='#050309';c.fillRect(0,0,w,h)
  const oval=(x,y,a,b,color)=>{
   c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,2*pi);c.fill()
  }
  const skin=c.createRadialGradient(128,70,8,128,70,100)
  skin.addColorStop(0,'#fff6d5');skin.addColorStop(.62,'#897c65');skin.addColorStop(1,'#110f18')
  oval(128,57,85,122,skin);oval(128,139,32,47,'#18050b')
  oval(128,140,25,41,'#050206')
  for(const x of [86,170]){
   oval(x,42,32,24,'#1a1116');oval(x,44,25,19,'#050409')
   oval(x,44,8,8,'#fff5df');oval(x,44,3,6,'#b70903')
   for(let i=0;i<10;i++)streak(c,x-18+rand()*36,58,2,rand()*80,'#2c070a')
  }
  for(let i=0;i<4000;i++){
   c.fillStyle=rand()<.5?'#ffffff26':'#00000048'
   c.fillRect(rand()*w,rand()*h,rand()*7,1)
  }
  for(let i=0;i<h;i+=3){c.fillStyle='#0004';c.fillRect(0,i,w,1)}
 })
 return new T.MeshBasicMaterial({map:image})
}
function corridor(){
 const map=paint(256,160,(c,w,h)=>{
  c.fillStyle='#010306';c.fillRect(0,0,w,h)
  c.translate(128,78)
  for(let i=0;i<9;i++){
   const scale=.74**i
   c.save();c.scale(scale,scale)
   c.fillStyle=i%2?'#182622':'#21342e';c.fillRect(-132,-84,264,168)
   c.fillStyle='#0c1416';c.fillRect(-132,8,264,80)
   c.fillStyle='#76847e';c.fillRect(-28,-76,56,5)
   c.fillStyle='#020607'
   for(const side of [-1,1])c.fillRect(side*112-8,-47,16,103)
   c.fillStyle='#05090b';c.fillRect(-96,-62,192,126)
   c.fillStyle='rgba(0,0,0,'+i*.1+')';c.fillRect(-132,-84,264,168)
   c.restore()
  }
  for(let y=-78;y<82;y+=3){c.fillStyle='#0006';c.fillRect(-128,y,256,1)}
 })
 return new T.MeshBasicMaterial({map})
}
function swingPhase(remaining){
 const t=1-Math.max(0,Math.min(1,remaining/R.swingTime))
 const smooth=v=>v*v*(3-2*v)
 if(t<.32)return -.42*smooth(t/.32)
 if(t<.65)return -.42+1.42*smooth((t-.32)/.33)
 return 1-smooth((t-.65)/.35)
}
export function renderer(canvas,game,code,scare=()=>{},buzz=()=>{}){
 const r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
 // Split red and blue slightly at the edges of the tape.
 const tape=new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace})
 const screen=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{feed:{value:tape.texture}},
  vertexShader:`varying vec2 coord;
   void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`uniform sampler2D feed;
   varying vec2 coord;
   void main(){
    vec2 d=coord-.5;
    vec2 shift=d*.006*dot(d,d);
    vec3 c=texture2D(feed,coord).rgb;
    c.r=texture2D(feed,coord+shift).r;
    c.b=texture2D(feed,coord-shift).b;
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 })))
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(74,1,.024,10)
 scene.background=new T.Color(0x101916)
 scene.fog=new T.FogExp2(0x1b2824,.255)
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
 const torch=new T.SpotLight(0xfff8dd,9,6,.50,.8,1.5)
 torch.shadow.mapSize.set(512,512);torch.shadow.camera.near=.045;torch.shadow.bias=-.00035
 torch.castShadow=true
 const bounce=new T.PointLight(0xabcab6,.45,2,1.3)
 scene.add(torch,torch.target,bounce,camera)
 const rand=randomizer(code+'#decay'),{n,maze,beds}=game
 const textures=Array.from({length:4},()=>surface('wall',rand))
 const tiles=surface('floor',rand),ceiling=surface('ceiling',rand)
 const lamp=lit(0xb6caba),alarmLamp=lit(0x362422)
 const ambient=new T.HemisphereLight(0xb4d2ec,0x625445,.48)
 const lights=Array.from({length:3},()=>new T.PointLight(0xffe7bb,1,2.4,1.7))
 scene.add(ambient,...lights)
 const fixtures=[],screens=[],boxes=[],face=broadcast(),hall=corridor()
 const chest=game.state.items.find(o=>o.chest)
 const trunk=group(scene,chest.x,floor(chest),chest.y)
 trunk.rotation.y=-chest.side*pi/2
 block(trunk,0x44251c,0,.093,0,.39,.18,.275)
 const lid=group(trunk,0,.185,-.135)
 block(lid,0x643525,0,.024,.135,.404,.052,.287)
 for(const x of [-.142,.142]){
  block(trunk,steel,x,.093,0,.029,.182,.282)
  block(lid,steel,x,.024,.135,.03,.058,.29)
 }
 block(lid,0xeeb754,0,-.01,.285,.065,.077,.015)
 block(lid,black,0,-.013,.295,.012,.032,.005)
 const boxLabel=sign('⚡ POWER','#201705','#efbf49')
 const freeBay=(x,y,z)=>{
  const t=x+y*n+z*n*n
  return !maze.shafts.has(t)&&!maze.shafts.has(t-n*n)
 }
 const torchBody=group(camera)
 const tube=mesh(torchBody,new T.CylinderGeometry(.022,.019,.145,20),black,0,0,0,1,1,1)
 tube.rotation.x=pi/2
 for(const offset of [-.06,-.05,-.04,.01,.02]){
  mesh(torchBody,new T.CylinderGeometry(offset<0?.031:.023,offset<0?.031:.023,.009,20),steel,0,0,offset,1,1,1).rotation.x=pi/2
 }
 oval(torchBody,0x966548,0,-.017,.03,.033,.026,.04)
 oval(torchBody,fabric(0x415d56),-.027,-.066,.08,.043,.068,.065)

 const shaftSign=sign('SHAFT'),layers=[]
 function buildFloor(z){
  const rand=randomizer(code+'#floor'+z)
  const level=new T.Group()
  const dynamic=group(scene)

  for(const id of maze.walls){
   const [x,y,v,f]=id.split(',').map(Number)
   if(z!==f)continue
   const side=group(level,x+(1-v)*.5,z+.5,y+v*.5)
   side.rotation.y=v?pi/2:0
   block(side,textures[Math.floor(rand()*4)],0,0,0,1,.97,.07)
   for(const s of [-1,1]){
    const sx=v?x+(s<0?-1:0):x,sy=v?y:y+(s<0?-1:0)
    if(sx<0||sy<0||sx>=n||sy>=n||!freeBay(sx,sy,z))continue
    const mounted=game.shelves.some(o=>floor(o)===z&&Math.floor(o.x)===sx&&Math.floor(o.y)===sy&&maze.edge(sx,sy,o.side,z)===id)
    if(mounted)continue
    block(side,0x403b30,0,-.135,.044*s,1,.032,.024)
    block(side,rust,0,.435,.06*s,1,.023,.025)
    if(rand()<.14){
     block(side,0x34413e,0,.19,.042*s,.43,.19,.013)
     for(let j=0;j<7;j++)block(side,black,0,.13+j*.02,.052*s,.38,.009,.01)
    }
   }
  }
  for(const room of maze.rooms.filter(o=>o.z===z)){
   // Fixtures stay within the outside wall's collision margin. Leave
   // the corners clear for the ladder shafts on both adjoining floors.
   const by=room.y===1?1.5:room.y===n-1?n-1.5:room.y
   const bay=group(level,room.right?n-.042:.042,z,by)
   bay.rotation.y=room.right?-pi/2:pi/2
   if(room.name==='RECEPTION'||room.name==='TRIAGE'){
    block(bay,0x463b30,0,.313,0,.91,.03,.25)
    block(bay,steel,0,.16,.083,.88,.31,.025)
    block(bay,black,.15,.43,.04,.27,.19,.07)
    block(bay,0x46574c,.15,.43,.081,.23,.15,.01)
    for(let k=0;k<6;k++)block(bay,bone,-.21,.33+k*.007,.032,.14,.006,.13).rotation.y=k*.12
   }else if(room.name==='THEATRE'||room.name==='ICU'||room.name.startsWith('WARD')){
    block(bay,steel,0,.597,.04,.33,.25,.072)
    block(bay,black,0,.6,.08,.29,.19,.014)
    const tv=group(dynamic,bay.position.x,z,by)
    tv.rotation.y=bay.rotation.y
    const picture=block(tv,face,0,.6,.099,.29,.19,.002)
    const pathway=rand()<.55
    picture.visible=pathway
    screens.push({picture,x:room.right?n-.15:.15,y:by,z:z+.5,pathway,since:null,armed:true,until:0,rand:randomizer(code+z+room.name)})
    for(let j=-6;j<=6;j++){
     block(bay,lamp,j*.019,.604,.09,.02,j===0?.11:Math.abs(j)===1?.036:.004,.002)
    }
    for(const side of [-1,1]){
     block(bay,bone,.244*side,.51,.048,.06,.161,.035)
     block(bay,steel,.244*side,.386,.048,.007,.09,.009)
    }
   }
   const plate=group(level,room.wall+(room.right?-.045:.045),z+.64,room.signY+.5)
   plate.rotation.y=room.right?-pi/2:pi/2
   block(plate,sign(room.name),0,0,0,.58,.133,.012)
   block(plate,alarmLamp,0,.134,0,.11,.038,.04)
  }
  for(const shelf of game.shelves.filter(o=>floor(o)===z)){
   const rack=group(level,shelf.x,z,shelf.y)
   rack.rotation.y=-shelf.side*pi/2
   if(shelf.rack){
    block(rack,steel,0,.515,0,.47,.018,.144)
    for(const x of [-.19,.19]){
     block(rack,rust,x,.49,-.054,.025,.22,.023)
     block(rack,steel,x,.475,.004,.019,.019,.139).rotation.x=-.58
    }
   }else{
    block(rack,0x412d21,0,.37,-.057,.55,.74,.017)
    for(const x of [-.26,.26])block(rack,rust,x,.37,0,.023,.74,.119)
    for(const h of [.06,.25,.44,.68,.74])block(rack,steel,0,h,0,.55,.018,.134)
    for(let j=0;j<5;j++)block(rack,j%2?0x6f5841:0x9f926c,-.18+j*.09,.32,0,.076,.127,.071)
   }
  }
  for(const o of maze.obstacles[z]){
   const table=group(level,o.x,z,o.y)
   block(table,o.cart?steel:0x624435,0,.273,0,o.w,.024,o.d)
   if(o.cart)block(table,steel,0,.11,0,o.w,.014,o.d)
   for(const x of [-.11,.11])for(const y of [-.08,.08]){
    block(table,rust,x,.14,y,.018,.255,.018)
    if(o.cart)oval(table,black,x,.027,y,.023,.027,.014)
   }
   block(table,bone,.034,.291,0,.13,.008,.095).rotation.y=.24
   for(const x of [-.088,-.049])block(table,0x708a7a,x,.32,.036,.029,.069,.027)
  }
  const panel=game.state.panels.find(p=>floor(p)===z)
  if(panel){
   const box=group(dynamic,panel.x,z+.52,panel.y)
   block(box,steel,0,0,-.02,.32,.38,.052)
   block(box,black,0,0,.01,.245,.29,.015)
   const cover=group(box,-.16,0,.048)
   block(cover,steel,.16,0,0,.32,.38,.018)
   block(cover,boxLabel,.16,.042,.012,.262,.075,.01)
   block(cover,black,.274,-.066,.022,.019,.076,.023)
   const lever=group(box,0,0,.022)
   block(lever,steel,0,0,.055,.018,.023,.112)
   block(lever,0xbb3024,0,0,.115,.145,.032,.028)
   const led=oval(box,lit(0xff963e),0,.207,.019,.02,.012,.012)
   boxes.push({z,cover,lever,led})
  }
  for(let x=0;x<n;x++)for(let y=0;y<n;y++){
   const t=x+y*n+z*n*n,g=group(level,x+.5,z,y+.5)
   const up=maze.shafts.has(t),down=maze.shafts.has(t-n*n)
   for(const [open,h,mat,base] of [[down,-.012,tiles,t-n*n],[up,.962,ceiling,t]]){
    if(!open)block(g,mat,0,h,0,1,.024,1)
    else{
     const s=maze.eastLadders.has(base)?1:-1
     block(g,mat,-s*.235,h,0,.53,.024,1)
     for(const j of [-1,1])block(g,mat,s*.265,h,j*.45,.47,.024,.1)
    }
   }
   if(up||down){
    const s=maze.eastLadders.has(up?t:t-n*n)?1:-1
    block(g,shaftSign,s*.452,.84,-.38,.18,.074,.012).rotation.y=-s*pi/2
    block(g,alarmLamp,s*.44,.81,.37,.054,.093,.05)
    for(const j of [-1,1])block(g,0xb39251,s*.437,up?.5:.1,j*.29,.036,up?1:.2,.034)
    for(let i=0;i<(up?8:2);i++)block(g,0xc5a050,s*.43,i/8+.05,0,.035,.029,.58)
   }
   if(!up&&((x+y+z)%3===0||x===Math.floor(n/2)&&y%2===n%2)){
    const lightMat=panel?.lights.includes(t)?lit(0xc4d6c8):lamp
    fixtures.push({x:x+.5,y:y+.5,z:z+.5,lightMat})
    block(g,black,0,.934,0,.31,.045,.69)
    for(const i of [-1,1])block(g,lightMat,i*.066,.904,0,.044,.023,.59)
   }
   for(let i=0;i<3;i++)if(!up&&!down&&rand()<.33){
    block(g,i?0x594e3f:0x988e72,rand()*.7-.35,.002+i*.001,rand()*.7-.35,.088,.002,.12).rotation.y=rand()*pi
   }
  }
  for(const b of beds.filter(b=>floor(b)===z)){
   const frame=group(level,b.x,z,b.y)
   frame.rotation.y=-(b.side+1)*pi/2
   bed(frame)
  }
  batch(level);level.add(dynamic);scene.add(level);layers[z]=level
 }
 // Reuse a short run of recessed guide lights on the route to the exit.
 const exitLights=Array.from({length:7},()=>{
  const guide=group(scene)
  for(const side of [-1,1])block(guide,alarmLamp,side*.039,.007,0,.023,.006,.119).rotation.y=side*.73
  return guide
 })
 const models=new Map(),patients=[],friend=survivor(scene)
 const hands=group(camera,.144,-.161,-.37)
 const held=['Revolver','Medical pipe','Bandage','Crowbar','IV stand'].map((k,i)=>{
  const g=group(hands);prop(g,k)
  const long=i===1||i>2
  g.scale.setScalar(long?.74:.69)
  g.rotation.y=i===0?1.94:i===2?pi:0
  if(long){g.rotation.z=1.26;g.position.set(.015,.062,0)}
  if(i===2)g.position.y=.025
  const hand=group(hands)
  g.userData.hand=hand
  hand.position.set(long?-.009:i===0?.018:0,i===0?-.038:-.02,i===0?.054:0)
  oval(hand,0xa57251,.012,-.003,.014,.033,.042,.029)
  for(let j=0;j<4;j++){
   oval(hand,0xbc8664,-.009,.019-j*.012,-.008,.029-j*.001,.008,.016).rotation.z=-.18
   oval(hand,0xa47153,-.032,.019-j*.012,.001,.009,.007,.017)
  }
  oval(hand,0xce9770,-.018,.011,.025,.012,.031,.015).rotation.z=.79
  return g
 })
 const sleeve=fabric(0x477672),arm=group(hands)
 oval(arm,0xa57352,0,-.052,.055,.037,.048,.066).rotation.x=.52
 oval(arm,sleeve,.023,-.105,.104,.05,.06,.091).rotation.x=.65
 let lastPos,pace=0
 let shown,lastDraw=performance.now(),quality=1,frames=0,sample=lastDraw
 function draw(state,index,a,pitch,duo){
  const p=state.players[index],z=floor(p),time=state.time
  const resolution=Math.min(1,1120/innerWidth,780/innerHeight)*quality
  const width=Math.round(innerWidth*resolution),height=Math.round(innerHeight*resolution)
  if(canvas.width!==width||canvas.height!==height){
   r.setSize(width,height,false);tape.setSize(width,height);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  }
  const moving=lastPos&&dist(lastPos,p)>.00001&&!p.climb
  if(moving)pace+=dist(lastPos,p)*12
  lastPos={x:p.x,y:p.y}
  const breathe=Math.sin(performance.now()*.0017)*.002
  const run=p.running?1.45:1
  const bob=moving?Math.sin(pace)*.017*run:0,sway=moving?Math.sin(pace*.5)*.014*run:0
  const age=time-(p.shot-R.shotDelay)
  const recoil=p.shot&&age>=0?Math.exp(-age*11)*Math.sin(age*35):0
  camera.position.set(p.x,p.z+breathe+bob,p.y)
  camera.rotation.set(pitch+bob*.25+recoil*.074,-a+recoil*.013,sway+recoil*.023,'YXZ')
  const on=time<15,draw=Math.min(1,Math.max(0,(time-15.36)/.96))
  const beam=Math.min(1,Math.max(0,(time-16.32)*9))
  torchBody.visible=draw>0
  torchBody.position.set(-.157+sway*.35,-.354+.2*draw+bob,-.293)
  torchBody.rotation.set(-.88*(1-draw)+.19,-.23,.14+sway)
  torch.position.copy(camera.position);bounce.position.copy(camera.position)
  const direction=camera.getWorldDirection(new T.Vector3())
  direction.y+=breathe*2+bob-.16*(1-beam)
  torch.target.position.copy(camera.position).add(direction)
  const flash=p.shot-time>R.shotDelay-.085
  const pulse=.12+.88*Math.pow(Math.max(0,Math.sin(time*4.2)),3)
  const flicker=Math.sin(time*(state.alarm?5.8:1.6))>.91&&Math.sin(time*53)>.08
  const power=state.key?pulse:on?(flicker?.28:1):0
  ambient.intensity=(on?.73:.037)*(state.alarm?.55:1)
  scene.fog.color.set(on?0x1b2824:0x040607)
  scene.background.copy(scene.fog.color)
  lamp.color.set(state.key?0xff4027:0xe3efdd).multiplyScalar(power)
  alarmLamp.color.set(state.key?0xff321e:0x38251e).multiplyScalar(state.key?pulse:power)
  if(!layers[z])buildFloor(z)
  const adjacent=new Set()
  for(const shaft of maze.shafts){
   const cell=game.center(shaft),base=floor(cell)
   if((base===z||base+1===z)&&dist(cell,p)<1.55){
    const other=base===z?z+1:z-1
    adjacent.add(other)
    if(!layers[other])buildFloor(other)
   }
  }
  trunk.visible=floor(chest)===z
  lid.rotation.x=state.unlocked?-1.72:0
  for(const box of boxes){
   const mode=state.panels.find(o=>floor(o)===box.z).mode
   box.cover.rotation.y=mode?-1.87:0
   box.lever.rotation.x=mode===2?-.84:.84
   box.led.material.color.set(mode===2?0x75ff92:0xff963e)
  }
  let noise=0
  for(const tv of screens){
   if(floor(tv)!==z){tv.since=null;continue}
   const d=dist(tv,p),near=d<1.32&&game.visible(p,tv)
   if(d>1.7)tv.armed=true
   if(tv.armed&&moving&&near&&facing(p,tv)>0){
    tv.armed=false
    if(tv.rand()<.09){tv.until=time+.68;scare()}
   }
   if(!near||moving)tv.since=null
   else if(tv.since===null)tv.since=time
   const hum=tv.pathway&&tv.since!==null?Math.min(1,Math.max(0,time-tv.since-4)):0
   noise=Math.max(noise,hum)
   tv.picture.material=time<tv.until?face:hall
   tv.picture.visible=tv.pathway||time<tv.until
   tv.picture.position.y=.6+hum*.009*Math.sin(time*83)
  }
  buzz(state.end?0:noise)
  let step=game.tile(p)
  for(const guide of exitLights){
   guide.visible=false
   if(!state.key||step===undefined)continue
   const cell=game.center(step)
   if(floor(cell)!==z){step=undefined;continue}
   step=game.exitStep[step]
   const next=step===undefined?{x:maze.px,y:n}:game.center(step)
   const dx=next.x-cell.x,dy=next.y-cell.y
   guide.visible=!!(dx||dy)
   guide.position.set(cell.x+dx*.33,z,cell.y+dy*.33)
   guide.rotation.y=Math.atan2(-dx,-dy)
  }
  const circuit=state.panels.some(o=>floor(o)===z&&o.mode===2)
  const near=[]
  for(const l of fixtures){
   if(floor(l)!==z)continue
   const live=circuit&&l.lightMat!==lamp
   if(l.lightMat!==lamp)l.lightMat.color.copy(live?new T.Color(0xffe5b3):lamp.color)
   if((live||on||state.key)&&dist(l,p)<4&&game.visible(p,l))near.push(l)
  }
  near.sort((a,b)=>dist(a,p)-dist(b,p))
  lights.forEach((light,i)=>{
   const point=near[i],live=point&&circuit&&point.lightMat!==lamp
   light.intensity=!point?0:live?1.55:power*(state.key?1.45:1.08)
   light.color.set(live?0xffe5b3:state.key?0xff331e:i?0xffe0ae:0xd0ebe4)
   if(point)light.position.set(point.x,z+.86,point.y)
  })
  torch.intensity=flash?24:beam*4.1
  bounce.intensity=flash?2:on?.49:.026+.06*beam
  layers.forEach((g,i)=>g.visible=i===z||adjacent.has(i))
  for(const [id,g] of models){
   g.visible=false
   if(id.startsWith('drop-')&&!state.items.some(o=>o.id===id)){
    scene.remove(g);models.delete(id)
    g.traverse(m=>{if(m.geometry&&m.geometry!==box&&m.geometry!==ball)m.geometry.dispose()})
    g.userData.ink?.dispose()
   }
  }
  for(const o of state.items){
   if(o.chest&&!state.unlocked||floor(o)!==z||dist(o,p)>6||!game.visible(p,o))continue
   if(!models.has(o.id)){
    const g=group(scene),model=group(g);prop(model,o.kind)
    if(!['Witch','Main exit'].includes(o.kind)){
     if(o.lean)model.rotation.set(-.47,0,pi/2)
     else if(!o.mount&&o.kind!==relics[3]&&o.kind!==relics[4])model.rotation.x=-pi/2
     model.updateMatrixWorld(true)
     model.position.y=-new T.Box3().setFromObject(model).min.y+.001
     const ink=new T.LineBasicMaterial({color:0xfff3bc,transparent:true,opacity:0,depthWrite:false})
     g.userData.ink=ink
     const parts=[]
     model.traverse(m=>{if(m.isMesh)parts.push(m)})
     for(const part of parts)part.add(new T.LineSegments(new T.EdgesGeometry(part.geometry,32),ink))
    }
    models.set(o.id,g)
   }
   const g=models.get(o.id)
   g.visible=true;g.position.set(o.x,z+(o.kind==='Witch'?0:o.height||0),o.y)
   if(o.lean||o.mount)g.rotation.y=-o.side*pi/2
   if(o.flight)g.rotation.y=time*8
   if(o.kind==='Witch'){
    g.rotation.y=pi-o.side*pi/2
    const target=state.players[o.look],head=g.children[0].userData.witch.head
    const delta=target&&o.until>time?Math.atan2(o.x-target.x,o.y-target.y)-g.rotation.y:0
    const turn=Math.max(-1.25,Math.min(1.25,Math.atan2(Math.sin(delta),Math.cos(delta))))
    head.rotation.y+=(turn-head.rotation.y)*.16
   }
   if(g.userData.ink){
    const d=dist(p,o),dot=((o.x-p.x)*Math.sin(a)-(o.y-p.y)*Math.cos(a))*Math.cos(pitch)-.45*Math.sin(pitch)
    const near=1-Math.min(1,Math.max(0,(d-R.reach/R.metres)*3))
    const beam=Math.max(0,(dot/Math.hypot(d,.45)-.84)/.16)*Math.max(0,1-d/4)
    g.userData.ink.opacity=Math.min(1,.32+1.15*Math.max(near,beam))
   }
  }
  state.enemies.forEach((e,i)=>{
   const show=floor(e)===z&&dist(p,e)<6&&game.visible(p,e)
   if(!show){
    if(patients[i])patients[i].bar.visible=patients[i].body.visible=false
    return
   }
   if(!patients[i]){
    const rig=patients[i]=figure(scene,i,e.boss)
    rig.bar=group(scene)
    block(rig.bar,lit(0x261715),0,0,0,.29,.022,.004)
    rig.fill=block(rig.bar,lit(0xc64135),0,0,.004,.28,.012,.002)
   }
   const f=patients[i]
   if(!e.hp){
    f.body.visible=true;f.bar.visible=false
    collapse(f,e,time,maze)
    return
   }
   const u=e.awake?Math.max(0,Math.min(1,(time-e.awake)/R.wakeTime)):0
   const rise=u*u*(3-2*u),stun=e.stun>time
   const walk=e.mode==='chase'||e.mode==='patrol'
   const swing=walk?Math.sin(time*(e.mode==='patrol'?5:8)+i):0
   const wind=e.bite?Math.max(0,1-(e.bite-time)/R.windup):0
   const snap=Math.max(0,1-(time-(e.snap??-1))/R.recovery)
   const twitch=u>0&&u<1?Math.sin(time*37)*.065:0
   const crawl=e.crawl?rise:0
   const lunge=.13*snap-.29*(1-rise)
   const jerk=u>0&&u<1&&Math.sin(time*13+i)>.32?Math.sin(time*61)*.38:0
   f.body.visible=true
   f.body.position.set(e.x+Math.sin(e.a)*lunge,z+.31*(1-rise)+.014*Math.abs(swing)+crawl*.12,e.y-Math.cos(e.a)*lunge)
   f.body.rotation.set((rise-1)*pi/2+(stun?-.48:-.15*rise)+wind*.23-snap*.33,-e.a,twitch+.085*swing,'YXZ')
   f.body.rotation.x+=(-1.08+.06*swing)*crawl
   f.head.rotation.x=.82*crawl+jerk+.52*wind-.48*snap-.26*(1-u)+twitch*2
   f.head.rotation.y=Math.sin(time*2.8+i)*.16+jerk
   f.arms.forEach((arm,j)=>{
    const lift=Math.max(0,rise-(1-u)*j*.3)
    arm.rotation.x=stun?0:lift*(.72+.37*swing*(j?1:-1)+wind*1.38+snap*.88)+twitch
    if(crawl)arm.rotation.x=1.28+.68*swing*(j?1:-1)
    const stride=swing*(j?1:-.61)
    f.legs[j].rotation.x=.17+stride*.42
    f.knees[j].rotation.x=-.12-.52*Math.max(0,-stride)
   })
   f.bar.visible=e.hp>0&&!!e.awake&&(e.hp<e.maxHp||dist(e,p)<2.5)
   f.bar.position.set(e.x,z+(e.boss?.85:.7),e.y)
   f.bar.quaternion.copy(camera.quaternion)
   f.fill.scale.x=.28*e.hp/e.maxHp
   f.fill.position.x=(f.fill.scale.x-.28)/2
   f.fill.material.color.set(e.flash>time?0xffe7ac:0xc64135)
  })
  const q=state.players[1-index]
  // Smooth packet-sized jumps only on the partner's visual model.
  const now=performance.now(),blend=1-Math.exp(-(now-lastDraw)*.02)
  lastDraw=now
  if(++frames>=12){
   const ms=(now-sample)/frames
   if(ms>45)quality=Math.max(.55,quality-.15)
   else if(ms<20)quality=Math.min(1,quality+.05)
   frames=0;sample=now
  }
  const next={...q}
  if(duo&&shown&&dist(shown,q)<.6&&game.visible(shown,q)){
   for(const key of ['x','y','z','pitch'])next[key]=shown[key]+(q[key]-shown[key])*blend
   const delta=q.a-shown.a
   next.a=shown.a+Math.atan2(Math.sin(delta),Math.cos(delta))*blend
  }
  shown=game.maze.clearAt(next.x,next.y,floor(next))?next:q
  friend(shown,time,duo&&q.hp>0&&dist(shown,p)>.22&&game.visible(p,shown))
    held.forEach((o,i)=>o.visible=i===modelIndex(p,p.slot)&&[p.gun,p.pipe,p.wraps>0][p.slot])
  held.forEach(g=>g.userData.hand.visible=g.visible)
  arm.position.set(p.slot===0?.019:-.008,p.slot===0?-.03:-.018,p.slot===0?.051:0)
  arm.visible=held.some(m=>m.visible)
  sleeve.color.set(p.color||0x477672).multiplyScalar(.45)
  const strike=p.slot===1?swingPhase(p.swing-time):0
  hands.position.set(.144-.24*strike,-.158+.7*bob+breathe-.069*strike,-.37-.068*Math.abs(strike)+recoil*.05)
  hands.rotation.set(.39*recoil-.85*strike,.89*strike,.57*strike)
  r.setRenderTarget(tape);r.render(scene,camera)
  r.setRenderTarget(null);r.render(screen,lens)
 }
 return draw
}

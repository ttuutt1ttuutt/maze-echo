import {rules as R} from './config.js'

const {sin,cos,PI,atan2,acos,hypot,exp}=Math
const mix=(a,b,t)=>a+(b-a)*t
const clamp=x=>Math.max(0,Math.min(1,x))
function ease(x){
 x=clamp(x)
 return x*x*(3-2*x)
}

// Work in bind-pose metres. The skeleton faces -Z, with no ankle joints.
export function bindPose(rig){
 const names=['Hips','Spine','Head','ArmL','ArmR','ForearmL','ForearmR','HandL','HandR','LegL','LegR','KneeL','KneeR']
 const bones=names.map(rig.bone)
 if(bones.some(b=>!b))return
 const rest=bones.map(b=>[b.position.clone(),b.quaternion.clone()])
 rig.pose={hips:bones[0],spine:bones[1],fore:bones.slice(5,7),hands:bones.slice(7,9),
  phase:0,weight:0,forward:1,side:0,turn:0,attention:0,
  reset:()=>bones.forEach((b,i)=>{
   b.position.copy(rest[i][0]);b.quaternion.copy(rest[i][1])
  })}
}

function frame(s,time){
 const elapsed=time-s.time
 s.time=time
 return elapsed>=0&&elapsed<.35?elapsed:1
}

// Accumulate travel on each visible actor, never on the network simulation.
// Reverse and strafe in local coordinates while keeping the torso aimed.
function advance(rig,p,time,stride){
 const s=rig.pose,dt=frame(s,time),dx=p.x-s.x,dz=p.y-s.z
 s.x=p.x;s.z=p.y
 const distance=hypot(dx,dz)
 const travelled=dt<1&&distance<.6?distance/rig.model.scale.x:0
 const moving=travelled>.0001
 const damp=1-exp(-dt*14)
 s.weight=mix(s.weight,+moving,damp)
 if(moving){
  s.forward=mix(s.forward,(dx*sin(p.a)-dz*cos(p.a))/distance,damp)
  s.side=mix(s.side,(dx*cos(p.a)+dz*sin(p.a))/distance,damp)
  s.phase=(s.phase+travelled*2*PI/stride)%(2*PI)
 }
 return dt
}

// Half a cycle of steady ground contact followed by a lifted return.
function step(phase){
 const u=(phase/(2*PI))%1
 return u<.5?[1-4*u,0]:[2*ease(2*u-1)-1,sin(2*PI*(u-.5))**2]
}
function walk(rig,time,stride,patient,run){
 const {hips,spine,weight:w,phase:t,forward,side,fore}=rig.pose
 const sway=sin(t)*w,twist=cos(t)*w
 const breath=sin(2.45*time)
 const height=.912-w*(.039+.033*cos(2*t)+.025*run+.026*patient*(1+sway))
 hips.position.set(-.039*sway,height,0)
 hips.rotation.set(0,-.105*twist*forward,.055*sway)
 spine.rotation.set(-.035-.12*run*w-.23*patient+.014*breath+.04*sway*patient,.235*twist*forward,-.088*sway-.055*patient)
 rig.head.rotation.set(.025+.13*patient-.02*breath+.03*w*sin(2*t-.6),-.095*twist*forward,.055*patient+.032*sway)
 for(let i=0;i<2;i++){
  const sign=i?1:-1
  const [contact,lift]=step(t+i*PI)
  const reach=contact*w*stride*.25
  const drop=height-.054-lift*w*(.125+.095*run)*(patient&&i?.48:1)
  const bend=acos(clamp(hypot(drop,reach)/.87))
  rig.legs[i].rotation.set(atan2(reach*forward,drop)+bend,0,atan2(reach*side,drop)+sign*.026)
  rig.knees[i].rotation.x=-2*bend
  const sweep=sign*w*cos(t-.19)*forward
  rig.arms[i].rotation.set((patient?.58+.14*sign:-.1)+sweep*(patient?.25:.39+.16*run),0,sign*(.09+.04*sway))
  fore[i].rotation.x=.19+.08*patient+.5*run*w+.13*Math.max(0,sweep)
  rig.pose.hands[i].rotation.set(patient?-.32+.1*sin(t+.7*i):-.08,0,0)
 }
}

export function animateSurvivor(rig,p,time,slot,strike){
 if(!rig.pose)return
 const run=+!!p.running,stride=1.36+.42*run
 advance(rig,p,time,stride)
 walk(rig,time,stride,0,run)
 const crouch=p.crouch||0
 rig.pose.hips.position.y-=.35*crouch
 rig.pose.spine.rotation.x-=.32*crouch
 rig.head.rotation.x+=.28*crouch
 for(let i=0;i<2;i++){
  rig.legs[i].rotation.x+=.72*crouch
  rig.knees[i].rotation.x-=1.44*crouch
 }
 const {spine,fore,hands,weight,phase}=rig.pose
 const pitch=p.pitch||0
 rig.head.rotation.x+=Math.max(-.68,Math.min(.68,pitch*.62))
 spine.rotation.x+=pitch*.18
 if(p.travel||p.climb){
  const t=(p.travel||p.climb).t
  const knot=p.travel?.kind==='Tie rope'
  for(let i=0;i<2;i++){
   const sign=i?1:-1,wave=sign*sin(t*PI*(knot?6:4))
   rig.arms[i].rotation.set(knot?.67+.19*wave:1.91+.47*wave,sign*(knot?.55:.18),sign*.04)
   fore[i].rotation.x=knot?.89+.27*wave:.21
   hands[i].rotation.z=knot?.55*wave:0
   if(!knot){
    rig.legs[i].rotation.x=.74-.51*wave
    rig.knees[i].rotation.x=-.88+.5*wave
   }
  }
  return
 }
 if(slot<0)return
 const gun=slot===0,age=time-p.shot+R.shotDelay
 const kick=gun&&p.shot&&age>=0?exp(-age*11)*sin(age*35):0
 const bob=.038*weight*sin(phase*2-.4)
 spine.rotation.y+=.41*strike
 spine.rotation.x-=.17*strike
 rig.head.rotation.y-=.28*strike
 rig.arms[1].rotation.set((gun?1.13:.74)+pitch*.65+bob-.79*strike+.18*kick,.53*strike,.06-.12*strike)
 fore[1].rotation.x=(gun?.35:.64)-.25*strike+.13*kick
 hands[1].rotation.x=.23*kick-.2*strike
 rig.arms[0].rotation.x-=.44*strike
 rig.arms[0].rotation.z-=.32*Math.abs(strike)
}

export function animateWitch(rig,time,turn,engaged){
 const s=rig.pose
 if(!s)return
 const dt=frame(s,time),breath=sin(time*1.92)
 s.turn=mix(s.turn,turn,1-exp(-dt*6))
 s.attention=mix(s.attention,+engaged,1-exp(-dt*3))
 const lean=s.attention
 s.spine.rotation.set(-.12+.024*breath-.09*lean,s.turn*.28,.017*sin(time*1.23))
 rig.head.rotation.set(.052-.03*sin(time*1.92-.6)+.13*lean,s.turn*.72+.04*sin(time*.83)*(1-lean),.065*lean)
 for(let i=0;i<2;i++){
  const reach=i?lean:0
  rig.arms[i].rotation.set(.36+.1*reach+.035*sin(time*1.92-i),0,i?.09:-.09)
  s.fore[i].rotation.x=.65+.6*reach
  s.hands[i].rotation.set(-.18+.24*reach,0,.07*sin(time*2+i))
 }
}

function crawl(rig,time){
 const {hips,spine,phase:t,weight:w,fore,hands}=rig.pose
 const shift=w*sin(t)
 hips.position.set(.052*shift,.447+.018*w*sin(2*t)+.009*sin(3*time),.29)
 hips.rotation.set(0,-.13*w*cos(t),.055*shift)
 spine.rotation.set(-1.28+.045*w*sin(2*t-.5),.06*shift,.21*w*cos(t))
 rig.head.rotation.set(1.015+.065*w*sin(2*t-.95),.095*shift,-.08*shift)
 for(let i=0;i<2;i++){
  const sign=i?1:-1
  const [plant,lift]=step(t+i*PI)
  const [knee,raise]=step(t+(1-i)*PI+.34)
  // Counter-rotate the shoulder against the horizontal chest.
  rig.arms[i].rotation.set(1.18+plant*.39*w-.54*lift*w,0,sign*.13)
  fore[i].rotation.x=.26+.71*lift*w
  hands[i].rotation.x=.48-.43*lift*w
  rig.legs[i].rotation.set(.46+.42*knee*w+.24*raise*w,0,sign*(.26+.15*raise*w))
  rig.knees[i].rotation.x=-2.39-.43*knee*w-.12*raise*w
 }
}

export function animatePatient(rig,e,time){
 const s=rig.pose
 if(!s)return 0
 const {hips,spine,fore}=s
 const dt=advance(rig,e,time,e.crawl?.91:1.13)
 const delta=e.a-(s.yaw??e.a)
 s.yaw=e.a-atan2(sin(delta),cos(delta))*exp(-dt*13)
 const age=e.awake?time-e.awake:0
 const rise=ease((age-.17)/(R.wakeTime-.17))
 if(e.crawl)crawl(rig,time)
 else walk(rig,time,1.13,1,0)
 if(rise<1){
  const twitch=e.awake?sin(age*68)*Math.max(0,cos(age*13))*(1-rise):0
  hips.position.y=mix(.92,hips.position.y,rise)
  hips.position.z*=rise
  spine.rotation.x=mix(-1.25+.09*twitch,spine.rotation.x,rise)
  rig.head.rotation.x=mix(-.32+.14*twitch,rig.head.rotation.x,ease(age/1.17))
  rig.head.rotation.z+=.14*twitch
  for(let i=0;i<2;i++){
   rig.legs[i].rotation.x=mix(1.46,rig.legs[i].rotation.x,rise)
   rig.knees[i].rotation.x=mix(-1.46,rig.knees[i].rotation.x,rise)
   rig.arms[i].rotation.x=mix(1.12+.1*twitch,rig.arms[i].rotation.x,ease(rise+.09*i))
  }
 }
 // Sample the simulation's actual bite timestamp, including late co-op frames.
 const progress=e.bite?time-e.bite:time-(e.snap??-10)
 const wind=ease((progress+R.windup)/(R.windup-.1))*(1-ease((progress+.12)/.14))
 const hit=ease((progress+.12)/.14)*(1-ease(progress/R.recovery))
 const flinch=ease(((e.flash||0)-time)/.14)
 spine.rotation.x+=(.24*wind-.38*hit+.18*flinch)*(e.crawl?.48:1)
 spine.rotation.y+=.21*wind-.22*hit
 rig.head.rotation.x+=.32*wind-.19*hit+.15*flinch
 for(let i=0;i<2;i++){
  if(e.crawl&&!i)continue
  rig.arms[i].rotation.x+=(i?.82:.6)*wind+1.05*hit
  rig.arms[i].rotation.z+=(i?1:-1)*(.38*wind-.09*hit)
  fore[i].rotation.x+=.55*wind-.22*hit
 }
 rig.body.rotation.y=-s.yaw
 return .115*hit-.035*wind
}

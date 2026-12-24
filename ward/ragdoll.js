import * as T from '../vendor/three.js'

// Fixed-step Verlet joints, built from the death snapshot on each client.
// Keep the final transforms after settling, including on a return visit.
export function collapse(rig,e,time,maze){
 const V=T.Vector3,y=Math.floor(e.z),up=new V(0,1,0),down=new V(0,-1,0)
 if(!rig.joints){
  const points=[],links=[],yaw=-e.a
  function joint(x,h,z,r){
   const point=new V(x,h,z).applyAxisAngle(up,yaw).add(new V(e.x,y,e.y))
   const prev=point.clone()
   const push=(.16+h)*.014
   prev.x-=Math.sin(e.impact)*push;prev.z+=Math.cos(e.impact)*push
   const j={point,prev,r}
   points.push(j)
   return j
  }
  function link(a,b,length){links.push({a:a.point,b:b.point,length})}
  const hip=joint(0,e.crawl?.14:.30,0,.058)
  const neck=joint(0,e.crawl?.23:.48,e.crawl?-.19:-.02,.065)
  const head=joint(0,e.crawl?.27:.57,e.crawl?-.31:-.07,.08)
  link(hip,neck,.193);link(neck,head,.072);link(hip,head,.262)
  const legs=[],arms=[]
  for(const side of [-1,1]){
   const knee=joint(.06*side,.124,e.crawl?.12:-.02,.04)
   const foot=joint(.084*side,.048,e.crawl?.225:.025,.04)
   const hand=joint(.16*side,e.crawl?.07:.29,-.17,.035)
   link(hip,knee,.161);link(knee,foot,.14);link(hip,foot,.282)
   link(neck,knee,.339);link(neck,foot,.462)
   link(neck,hand,.238);link(hip,hand,.174)
   legs.push({knee,foot});arms.push(hand)
  }
  link(legs[0].knee,legs[1].knee,.102);link(arms[0],arms[1],.31)
  link(legs[0].foot,legs[1].foot,.163)
  rig.joints={died:e.died,x:e.x,y:e.y,points,links,hip,neck,head,legs,arms,frame:0}
 }
 const j=rig.joints,limit=Math.min(132,Math.floor((time-e.died)*60))
 // Translate the entire settled skeleton when a player pushes the body.
 if(e.x!==j.x||e.y!==j.y){
  const delta=new V(e.x-j.x,0,e.y-j.y)
  for(const {point,prev} of j.points){point.add(delta);prev.add(delta)}
  j.x=e.x;j.y=e.y
  j.frame=Math.min(j.frame,129)
 }
 if(j.frame===132)return
 const tmp=new V()
 while(j.frame<limit){
  j.frame++
  for(const {point,prev,r} of j.points){
   tmp.subVectors(point,prev).multiplyScalar(point.y<=y+r+.001?.62:.98)
   prev.copy(point);point.add(tmp);point.y-=3.27/3600
  }
  for(let pass=0;pass<6;pass++){
   for(const {a,b,length} of j.links){
    tmp.subVectors(b,a)
    const len=tmp.length()||1
    tmp.multiplyScalar((len-length)/len*.5)
    a.add(tmp);b.sub(tmp)
   }
   for(const {point,prev,r} of j.points){
    point.y=Math.max(y+r,point.y)
    if(!maze.clearAt(point.x,point.z,y,r)){
     point.x=prev.x;point.z=prev.z
     if(!maze.clearAt(point.x,point.z,y,r)){
      point.x=prev.x=e.x;point.z=prev.z=e.y
     }
    }
   }
  }
 }
 const body=rig.body
 const spine=tmp.subVectors(j.neck.point,j.hip.point).normalize()
 body.quaternion.setFromUnitVectors(up,spine).multiply(new T.Quaternion().setFromAxisAngle(up,-e.a))
 // Keep the visible pelvis under the simulation collider after falling.
 const center=new V(e.x,j.hip.point.y,e.y)
 if(maze.clearAt(center.x,center.z,y,.06))center.lerp(j.hip.point,.22)
 body.position.copy(center).addScaledVector(spine,-(rig.model?.scale.y*.92||.245))
 const identity=new T.Quaternion()
 function aim(part,target,axis){
  if(!part)return
  const v=part.parent.worldToLocal(target.clone()).sub(part.position).normalize()
  part.quaternion.setFromUnitVectors(axis,v)
  const limit=part===rig.head?.52:rig.knees.includes(part)?1.22:rig.legs.includes(part)?.92:1.75
  const angle=part.quaternion.angleTo(identity)
  if(angle>limit)part.quaternion.slerp(identity,1-limit/angle)
 }
 aim(rig.head,j.head.point,up)
 for(let i=0;i<2;i++){
  aim(rig.legs[i],j.legs[i].knee.point,down)
  aim(rig.knees[i],j.legs[i].foot.point,down)
  aim(rig.arms[i],j.arms[i].point,down)
 }

 // As contact friction arrests the torso, constrain the limbs to the
 // floor plane. A free ball joint at the shoulder can otherwise twist a
 // forearm vertically through the chest, especially next to a wall.
 const settle=T.MathUtils.smoothstep(j.frame,32,84)
 if(settle&&rig.pose){
  const direction=e.crawl?-1:1
  const yaw=Math.atan2(direction*spine.x,direction*spine.z)
  const rest=new T.Quaternion().setFromEuler(new T.Euler(direction*Math.PI/2,yaw,0,'YXZ'))
  body.quaternion.slerp(rest,settle)
  const size=rig.model.scale.y
  const pelvis=new V(e.x,y+.175*size,e.y)
  pelvis.addScaledVector(new V(0,1,0).applyQuaternion(rest),-.92*size)
  body.position.lerp(pelvis,settle)
  const relax=(part,x,z)=>part.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(x,0,z)),settle*(rig.arms.includes(part)?.83:.91))
  const bias=Math.sin(e.impact-e.a)
  relax(rig.head,-.14*direction,.19+.29*bias)
  for(let i=0;i<2;i++){
   const side=i?1:-1
   relax(rig.legs[i],-.027*direction,side*(i?.22:.08))
   relax(rig.knees[i],-.085*direction,side*.065)
   relax(rig.arms[i],-.17*direction,side*(i?.63:1.06)+.24*bias)
   relax(rig.pose.fore[i],-.075*direction,side*.23)
  }
 }
}

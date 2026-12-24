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
   const push=(.35+h)*.016
   prev.x-=Math.sin(e.impact)*push;prev.z+=Math.cos(e.impact)*push
   const j={point,prev,r}
   points.push(j)
   return j
  }
  function link(a,b,length){links.push({a:a.point,b:b.point,length})}
  const hip=joint(0,e.crawl?.14:.245,0,.075)
  const neck=joint(0,e.crawl?.23:.48,e.crawl?-.21:-.046,.083)
  const head=joint(0,e.crawl?.27:.57,e.crawl?-.31:-.07,.08)
  link(hip,neck,.245);link(neck,head,.09);link(hip,head,.326)
  const legs=[],arms=[]
  for(const side of [-1,1]){
   const knee=joint(.06*side,.124,e.crawl?.12:-.02,.04)
   const foot=joint(.084*side,.048,e.crawl?.225:.025,.04)
   const hand=joint(.16*side,e.crawl?.07:.29,-.17,.035)
   link(hip,knee,.127);link(knee,foot,.117);link(hip,foot,.229)
   link(neck,hand,.29);link(hip,hand,.24)
   legs.push({knee,foot});arms.push(hand)
  }
  link(legs[0].knee,legs[1].knee,.13);link(arms[0],arms[1],.39)
  rig.joints={points,links,hip,neck,head,legs,arms,frame:0}
 }
 const j=rig.joints,limit=Math.min(132,Math.floor((time-e.died)*60))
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
    if(!maze.clearAt(point.x,point.z,y)){
     point.x=prev.x;point.z=prev.z
     if(!maze.clearAt(point.x,point.z,y)){point.x=e.x;point.z=e.y}
    }
   }
  }
 }
 const body=rig.body
 const spine=tmp.subVectors(j.neck.point,j.hip.point).normalize()
 body.quaternion.setFromUnitVectors(up,spine).multiply(new T.Quaternion().setFromAxisAngle(up,-e.a))
 body.position.copy(j.hip.point).addScaledVector(spine,-(rig.model?.scale.y*.92||.245))
 function aim(part,target,axis){
  if(!part)return
  const v=part.parent.worldToLocal(target.clone()).sub(part.position).normalize()
  part.quaternion.setFromUnitVectors(axis,v)
 }
 aim(rig.head,j.head.point,up)
 for(let i=0;i<2;i++){
  aim(rig.legs[i],j.legs[i].knee.point,down)
  aim(rig.knees[i],j.legs[i].foot.point,down)
  aim(rig.arms[i],j.arms[i].point,down)
 }
}

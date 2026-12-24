import * as T from '../vendor/three.js'
import {GLTFLoader,clone} from '../vendor/gltf.js'
import {rules,relics} from './config.js'

const files={
 Revolver:'revolver','Medical pipe':'medical_pipe',Crowbar:'crowbar','IV stand':'iv_stand',
 Bandage:'bandage',Ammunition:'ammunition',Radar:'radar','Chest key':'key',
 'Hospital map':'map','Main exit':'exit',Witch:'witch',
 ...Object.fromEntries(relics.map((k,i)=>[k,['book','book','book','crystal','eye'][i]]))
}
const extras='mask glasses headlamp coat gown zombie_patient survivor hand flashlight wheelchair gurney chest lid rack shelf desk monitor breaker cover lever'
const models=new Map(),surfaces={}
const url=file=>new URL('./assets/'+file+'?v=13-10',import.meta.url).href
const gltf=new GLTFLoader(),textures=new T.TextureLoader()
async function surface(name){
 const [map,normalMap,roughnessMap]=await Promise.all(['color','normal','roughness'].map(async channel=>{
  const t=await textures.loadAsync(url('textures/'+name+'_'+channel+'.jpg')).catch(()=>null)
  if(t){
   t.colorSpace=channel==='color'?T.SRGBColorSpace:T.NoColorSpace
   if(name==='detail')t.wrapS=t.wrapT=T.RepeatWrapping
   t.anisotropy=4
  }
  return t
 }))
 surfaces[name]=new T.MeshStandardMaterial({map,normalMap,roughnessMap,roughness:1,
  color:map?0xffffff:0x797975,normalScale:new T.Vector2(.55,.55)})
}
export const loaded=Promise.all([
 ...['wall','floor','ceiling','detail'].map(surface),
 ...Array.from(new Set([...Object.values(files),...extras.split(' ')]),async name=>{
  try{
   const asset=await gltf.loadAsync(url('models/'+name+'.glb'))
   asset.scene.updateMatrixWorld(true)
   if(!new T.Box3().setFromObject(asset.scene,true).isEmpty())models.set(name,asset)
  }catch{} // A missing or malformed model gets a local wireframe.
 })
]).then(()=>{
 // Only add weave/grain to the bundled vertex-painted meshes. Keep authored maps intact.
 for(const {scene} of models.values())scene.traverse(m=>{
  if(!m.isMesh||!m.geometry.attributes.color||!m.geometry.attributes.uv)return
  const mat=m.material
  if(!mat.isMeshStandardMaterial||mat.map)return
  for(const channel of ['map','normalMap','roughnessMap'])mat[channel]??=surfaces.detail[channel]
  mat.normalScale.setScalar(.32)
 })
})
export {surfaces}
export function instance(parent,kind,size,ground=true){
 const name=files[kind]||kind,asset=models.get(name),root=new T.Group()
 let object
 if(asset){
  object=clone(asset.scene)
  object.traverse(m=>{
   if(!m.isMesh)return
   m.castShadow=m.receiveShadow=true
   if(m.isSkinnedMesh)m.frustumCulled=false
  })
 }else{
  object=new T.Box3Helper(new T.Box3(new T.Vector3(-.35,0,-.25),new T.Vector3(.35,1,.25)),0xcdd8d3)
  object.updateMatrixWorld(true)
 }
 root.add(object)
 root.updateMatrixWorld(true)
 const bounds=new T.Box3().setFromObject(root,true),v=bounds.getSize(new T.Vector3())
 root.scale.setScalar(size/Math.max(v.x,v.y,v.z,.0001))
 if(ground)root.position.y=-bounds.min.y*root.scale.y
 parent.add(root)
 return root
}
export function actor(parent,name,size){
 const body=new T.Group()
 parent.add(body)
 const model=instance(body,name,size),mixer=new T.AnimationMixer(model)
 const clips=models.get(name)?.animations||[]
 model.animations=clips
 const bone=id=>model.getObjectByName(id)
 let active,previous
 function play(id,time,rate=1,duration=0){
  const clip=clips.find(c=>c.name===id)||(id==='Bite'&&clips.find(c=>c.name==='Attack'))||clips.find(c=>c.name==='Idle')
  if(!clip)return
  const action=mixer.clipAction(clip)
  if(action!==active){
   action.reset()
   if(['Bite','Attack','Wake','Death'].includes(clip.name)){
    action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true
   }
   action.play()
   active?.crossFadeTo(action,.13,false)
   active=action
  }
  active.timeScale=duration?clip.duration/duration:rate
  mixer.update(Math.min(.12,Math.max(0,time-(previous??time))))
  previous=time
 }
 const pair=key=>['L','R'].map(s=>bone(key+s))
 return {body,model,mixer,bone,play,head:bone('Head'),arms:pair('Arm'),legs:pair('Leg'),knees:pair('Knee')}
}
export function animatePatient(rig,e,time,lockdown){
 const moving=e.mode==='patrol'||e.mode==='chase'
 const attack=['windup','bite','recover'].includes(e.mode)&&!!(e.bite||time-e.snap<rules.recovery)
 const dormant=!e.awake||time-e.awake<.17
 if(dormant)rig.play('Idle',time)
 else if(e.mode==='waking')rig.play('Wake',time,1,rules.wakeTime-.17)
 else if(attack)rig.play('Bite',time,1,rules.windup+rules.recovery)
 else if(moving)rig.play('Walk',time,(e.mode==='patrol'?.65:1)*(lockdown?1.35:1))
 else rig.play('Idle',time)
 const spine=rig.bone('Spine')
 if(spine&&dormant)spine.rotation.x=-1.25+(e.awake?.09*Math.sin(time*71):0)
 if(e.crawl&&e.awake&&time-e.awake>=rules.wakeTime&&rig.head)rig.head.rotation.x=.95
}

export function audio(){
 const ac=new AudioContext(),master=ac.createGain()
 master.gain.value=.36;master.connect(ac.destination)
 const noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),samples=noise.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 function sound(freq,volume,duration=0,delay=0,noisy=false,rate=1){
  const node=noisy?ac.createBufferSource():ac.createOscillator(),gain=ac.createGain(),at=ac.currentTime+delay
  if(noisy){node.buffer=noise;node.loop=true;node.playbackRate.value=rate}
  else{node.type=duration?'sine':'sawtooth';node.frequency.value=freq}
  const filter=ac.createBiquadFilter();filter.frequency.value=noisy?freq:freq*2
  node.connect(filter).connect(gain).connect(master)
  gain.gain.setValueAtTime(volume,at)
  node.start(at)
  if(duration){gain.gain.exponentialRampToValueAtTime(.0001,at+duration);node.stop(at+duration)}
  return gain.gain
 }
 const staticNoise=sound(177,0),hiss=sound(750,0,0,0,true)
 const lockdown=sound(77,0),air=sound(680,.001,0,0,true)
 sound(59,.012)
 let heart=0,active=false,lastBuzz=0
 return {
  vitals(hp,key){
   const now=ac.currentTime
   air.value=.0016+.0007*Math.sin(now*1.7)
   if(key&&!active){active=true;lockdown.setTargetAtTime(.078,now,.45)}
   if(hp>0&&hp<35&&now>heart){
    heart=now+.72;sound(65,.17,.19);sound(53,.11,.17,.16)
   }
  },
  mute(m){master.gain.setTargetAtTime(m?0:.36,ac.currentTime,.02)},
  step(volume=1,rate=1){sound(260,.45*volume,.27/rate,0,true,rate);sound(150,.18*volume,.45/rate,.16,true,rate)},
  shot(){sound(4500,1,.3,0,true);sound(90,1,.49)},
  heal(){sound(550,.24,.3);sound(825,.2,.4,.1)},
  swipe(){sound(990,.48,.38,0,true)},
  cut(){sound(77,.62,.55);sound(600,.4,.34,0,true)},
  click(){sound(2800,.25,.09,0,true)},
  buzz(level){
   if(lastBuzz===level)return
   lastBuzz=level
   staticNoise.setTargetAtTime(.072*level,ac.currentTime,.09)
   hiss.setTargetAtTime(.16*level,ac.currentTime,.09)
  },
  scare(){sound(1400,.38,.32,0,true);sound(84,.5,.6)},
  growl(volume=1){sound(48,.43*volume,1.6);sound(210,.63*volume,1.5,.15,true)}
 }
}

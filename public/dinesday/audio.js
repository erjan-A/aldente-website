// Gesture-unlocked Web Audio. One limiter on the output, a bus for music and a bus for effects.
// Music: one looped bed for each side with the storm under it, and in the lobby a theme of its own
// over the storm (the two sides before the clash: drone, whispers, a far voice, a choir, a giant hit
// every 16 s; the intro film starts it on its name). The beds are slow film-style cues: Spice is a drone with war drums, a far
// voice and whispers, Doom is an orchestra with a choir. Each side also has spoken lines: a whisper
// for Spice, a deep voice behind a mask for Doom. A line comes with the pick of a side and, at long
// uneven gaps, with the weather during play. The bed opens (a low-pass filter) when play starts, closes on pause and
// runs a little faster as a run gets long. Effects: the DinesDay interface set with a short
// synthetic layer. The short effects use filtered noise, not recordings.
const sound=(()=>{
 const AC=window.AudioContext||window.webkitAudioContext
 let ctx,out,fxBus,bedBus,bedLP,noise,echo,said=-1,muted=false,next=0,theme=-1,layers=[],pending=null,strike=0,combo=0,comboAt=0,begin=0,asked=0
 const SMALL=['tap','pick','sw','open','good','bad','win','fail','back','close','up','down','drop','glass','bong','step','ask']
 // Scene: loops as [file, level, loop start, loop length]. Each file holds its loop, then a copy
 // of the start of the loop, so a decoder that shifts an MP3 by some milliseconds still loops clean.
 const BEDS={'-1':[['clash',.36,.25,32],['storm',.5,.2,10]],0:[['spice',.34,.25,40],['storm',.13,.2,10]],1:[['doom',.34,.25,61.94],['storm',.15,.2,10]]}
 // Spoken lines of a side: the file, then [start, length] of each line (tools/cut-beds.py prints them).
 // Spice: The rush is coming, Order up, Feed them all, The sand is hungry.
 // Doom: Doom, The clock is ticking, Order up, Serve them all, No one leaves hungry.
 const LINES={0:['whisper',[[.1,3.9],[4.3,2.43],[7.03,3.9],[11.23,5.15]]],1:['voice',[[.1,1.1],[1.5,2.7],[4.5,1.3],[6.1,2.55],[8.95,2.93]]]}
 // A run of right moves climbs a scale; a mistake or a pause of 2.5 s starts it again.
 const LADDER=[1,1.122,1.26,1.335,1.498,1.682,1.888,2]
 function open(){
  if(!AC)return
  if(!ctx){
   ctx=new AC()
   const lim=ctx.createDynamicsCompressor()
   lim.threshold.value=-10;lim.knee.value=8;lim.ratio.value=14;lim.attack.value=.003;lim.release.value=.18
   out=ctx.createGain();out.gain.value=muted?0:.9;out.connect(lim);lim.connect(ctx.destination)
   fxBus=ctx.createGain();fxBus.gain.value=.6;fxBus.connect(out)
   bedLP=ctx.createBiquadFilter();bedLP.type='lowpass';bedLP.frequency.value=18000;bedLP.Q.value=.4
   bedBus=ctx.createGain();bedBus.connect(bedLP);bedLP.connect(out)
   noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
   const data=noise.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   // A soft repeating echo for the spoken lines, as in a large hall.
   echo=ctx.createDelay(1);echo.delayTime.value=.34
   const soft=ctx.createBiquadFilter(),back=ctx.createGain()
   soft.type='lowpass';soft.frequency.value=2600;back.gain.value=.4
   echo.connect(soft);soft.connect(back);back.connect(echo);soft.connect(fxBus)
   // The screens change the mode without a call to the sound. A slow timer keeps the levels right.
   setInterval(()=>{if(!muted&&!document.hidden)mix()},400)
  }
  if(!muted){SMALL.forEach(load);loadBed()}
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
 }
 function tone(f,to,d=.12,g=.25,delay=0,type='sine'){
  if(!ctx||muted)return
  const t=ctx.currentTime+delay,o=ctx.createOscillator(),v=ctx.createGain()
  o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d)
  v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+.007);v.gain.exponentialRampToValueAtTime(.0001,t+d)
  o.connect(v).connect(fxBus);o.start(t);o.stop(t+d)
 }
 function rush(d=.17,hz=600,g=.35,delay=0){
  if(!ctx||muted)return
  const t=ctx.currentTime+delay,s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),v=ctx.createGain()
  s.buffer=noise;f.type='bandpass';f.frequency.setValueAtTime(hz,t);f.frequency.linearRampToValueAtTime(hz*3,t+d)
  v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.001,t+d)
  s.connect(f).connect(v).connect(fxBus);s.start(t,Math.random());s.stop(t+d)
 }
 const files=new Map(),ready=new Map()
 function load(id){
  if(!files.has(id))files.set(id,fetch('snd/'+id+'.mp3').then(r=>{
   if(!r.ok)throw Error(id)
   return r.arrayBuffer()
  }).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{ready.set(id,buffer);return buffer}).catch(()=>{files.delete(id);return null}))
  return files.get(id)
 }
 // Play a file, or a part of it (offset and length in seconds). A decoded file starts on time;
 // one that is still loading plays only if it arrives within half a second.
 function sample(id,gain=1,rate=1,delay=0,offset=0,length=0){
  if(!ctx||muted)return
  const asked=ctx.currentTime
  const play=buffer=>{
   if(!buffer||muted||document.hidden)return
   const late=ctx.currentTime-asked
   if(late>.5)return
   const src=ctx.createBufferSource(),v=ctx.createGain(),t=ctx.currentTime+Math.max(0,delay-late)
   src.buffer=buffer;src.playbackRate.value=rate;v.gain.value=gain
   src.connect(v).connect(fxBus)
   if(length){
    v.gain.setValueAtTime(gain,t+length-.25);v.gain.linearRampToValueAtTime(0,t+length)
    src.start(t,offset,length)
   }else src.start(t,offset)
  }
  if(ready.has(id))play(ready.get(id));else load(id).then(play)
 }
 // One spoken line of a side. With no number: any line but the last one said.
 function speak(side,i=-1,gain=.5,delay=0){
  if(!ctx||muted)return
  const [id,set]=LINES[side]
  if(i<0)do i=Math.floor(Math.random()*set.length);while(i===said)
  said=i
  const asked=ctx.currentTime,[from,length]=set[i]
  const play=buffer=>{
   if(!buffer||muted||document.hidden||ctx.currentTime-asked>.5)return
   const src=ctx.createBufferSource(),v=ctx.createGain()
   src.buffer=buffer;v.gain.value=gain;src.connect(v);v.connect(fxBus);v.connect(echo)
   src.start(ctx.currentTime+delay,from,length)
  }
  if(ready.has(id))play(ready.get(id));else load(id).then(play)
 }
 // `from`: where in its music a scene starts, in seconds. The lobby uses it after the intro film.
 function scene(side,from=0){
  if(theme!==side){
   theme=side;begin=from;asked=ctx?ctx.currentTime:0
   for(const l of layers){
    l.v.gain.setTargetAtTime(0,ctx.currentTime,.13)
    l.src.stop(ctx.currentTime+.75)
   }
   layers=[]
  }
  loadBed()
 }
 function loadBed(){
  if(!ctx||muted||layers.length||pending===theme||theme===-2)return
  const side=pending=theme,set=BEDS[side]
  Promise.all(set.map(b=>load(b[0]))).then(buffers=>{
   if(pending!==side)return
   pending=null
   if(side!==theme||layers.length||muted)return
   const t=ctx.currentTime+.03
   set.forEach(([,level,from,length],i)=>{
    const buffer=buffers[i]
    if(!buffer)return
    const src=ctx.createBufferSource(),v=ctx.createGain()
    src.buffer=buffer;src.loop=true;src.loopStart=from;src.loopEnd=from+length
    src.connect(v).connect(bedBus);v.gain.value=0
    src.start(t,i===0&&begin?begin+ctx.currentTime-asked:0)
    layers.push({v,src,level,music:i===0})
   })
   mix()
  })
 }
 function mix(){
  if(!ctx)return
  const m=typeof mode==='string'?mode:'home',live=m==='play'||m==='ready'
  const volume=m==='pause'?.28:m==='end'?.55:live?1:.8
  bedLP.frequency.setTargetAtTime(theme<0||live?18000:m==='pause'?650:m==='end'?1300:2600,ctx.currentTime,.16)
  for(const l of layers){
   l.v.gain.setTargetAtTime(l.level*volume,ctx.currentTime,.23)
   if(l.music&&!live)l.src.playbackRate.setTargetAtTime(1,ctx.currentTime,.3)
  }
 }
 document.addEventListener('visibilitychange',()=>{
  if(!ctx)return
  if(document.hidden)ctx.suspend().catch(()=>{})
  else if(!muted)ctx.resume().catch(()=>{})
 })
 function step(){
  if(ctx.currentTime-comboAt>2.5)combo=0
  comboAt=ctx.currentTime
  return LADDER[Math.min(combo++,LADDER.length-1)]
 }
 function fx(id){
  if(!ctx||muted)return
  switch(id){
   // Interface
   case 'open':sample('open',.6);break
   case 'back':sample('back',.7);sample('sw',.16,.8);break
   case 'start':sample('pick',.7);sample('up',.42,1.12,.05);break
   case 'pause':sample('down',.45);break
   case 'resume':sample('up',.45);break
   // One big hit from the bed of the chosen side, under its wind or its thunder.
   case 'spice':sample('hits',.75,1,0,.1,3.4);rush(1,380,.42);tone(110,55,.9,.24);speak(0,0,.6,.9);break
   case 'doom':sample('hits',.75,1,0,4.1,3.4);sample('thunder2',.42);tone(142,42,.85,.3);speak(1,0,.62,.8);break
   // Play
   case 'catch':{const k=step();sample('pick',.55,k);tone(880*k,1320*k,.09,.07);break}
   case 'pack':{const k=step();sample('drop',.6,k);sample('pick',.3,k*1.5,.03);rush(.12,1900,.14);break}
   case 'bell':sample('glass',.5);sample('bong',.42,1.5,.02);tone(1568,1560,.5,.07);tone(2093,2085,.36,.05,.09);break
   case 'perfect':sample('good',.5);sample('glass',.4,1.5,.08);break
   case 'serve':sample('step',.2,.88+Math.random()*.26);break
   case 'tick':sample('step',.4,.8);break
   case 'swipe':sample('sw',.22,1.3);break
   case 'flip':sample('sw',.4,1.6);rush(.26,700,.32);break
   case 'burn':combo=0;sample('bad',.75);tone(150,48,.32,.3,0,'triangle');rush(.3,300,.24);break
   case 'gust':rush(1.3,260,.5);rush(.8,900,.16,.2);tone(88,46,1,.2);break
   case 'shift':sample('sw',.4,.8);sample('sw',.4,1.1,.16);tone(480,720,.16,.1);tone(720,480,.16,.1,.17);break
   case 'alarm':sample('ask',.28,1.4);for(let i=0;i<3;i++)tone(1180,1170,.09,.13,i*.14,'triangle');break
   case 'shut':sample('close',.7,.8);tone(120,50,.25,.3,0,'triangle');break
   case 'level':sample('up',.5,1.2);[523,659,784,1047].forEach((n,i)=>tone(n,n,.16,.1,i*.07,'triangle'));break
   case 'end':combo=0;sample('fail',.7);[330,247,196,110].forEach((n,i)=>tone(n,n*.9,.4,.2,i*.15,'triangle'));mix();break
   case 'record':sample('win',.6,1,.95);sample('glass',.4,1.2,1.2);[659,784,988,1319].forEach((n,i)=>tone(n,n,.2,.1,1+i*.08,'triangle'));break
   default:sample('tap',.7)
  }
 }
 // Called from the game loop. Twice a second it sets the level, the pace of the bed and the weather.
 function music(side,urgent){
  if(!ctx||muted||ctx.currentTime<next)return
  next=ctx.currentTime+.45
  mix()
  if(mode!=='play')return
  const heat=Math.min(1,(g?.t||0)/150)
  for(const l of layers)if(l.music)l.src.playbackRate.setTargetAtTime(1+.07*heat,ctx.currentTime,.6)
  if(urgent){tone(104,49,.23,.26);tone(91,45,.14,.14,.16)}
  if(ctx.currentTime>strike){
   // A far thunder over Doom and a gust over Spice, at long uneven gaps.
   if(strike){
    if(side)sample('thunder2',.13,.8+Math.random()*.3);else rush(1.6,220,.1)
    // More often than not a line comes with the weather.
    if(Math.random()<.6)speak(side?1:0,-1,side?.4:.5,.5)
   }
   strike=ctx.currentTime+11+Math.random()*16
  }
 }
 // For tests: what plays now.
 const state=()=>ctx?{theme,lowpass:Math.round(bedLP.frequency.value),layers:layers.map(l=>+l.v.gain.value.toFixed(3)),rate:layers.map(l=>+l.src.playbackRate.value.toFixed(3))}:null
 // Fetch the files of a scene before it starts, so its music comes with no gap.
 const warm=side=>{if(ctx&&!muted){BEDS[side].forEach(b=>load(b[0]));if(LINES[side])load(LINES[side][0])}}
 return {open,fx,music,scene,warm,mix,sample,speak,state,mute(v){
  muted=v
  if(!ctx)return
  out.gain.setTargetAtTime(v?0:.9,ctx.currentTime,.015)
  if(!v){SMALL.forEach(load);loadBed()}
 }}
})()

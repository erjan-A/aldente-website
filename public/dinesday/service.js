'use strict'
newGames.bag={
 name:t('Bag Panic'),
 guide:t('Swipe left or right, or tap the bag that lists the dish. Fill a ticket to score. The clock gets shorter and each side adds its own trick. Three wrong or late items end the shift.'),
 init:bagStart,draw:drawBag,tick:bagTick
}
newGames.crew={
 name:t('Chef Dash'),
 guide:t('Slide to aim. Your cooks serve automatically. Pick a crew gate, then clear a counter before you reach it. An unfinished counter costs cooks. Later, lanes close late, orders grow and each side adds its own trick. Keep at least one cook.'),
 init:crewStart,draw:drawCrew,tick:crewTick
}

function piece(id,x,y,w,h=w,rot=0){
 const img=art['piece'+id]
 c.save();c.translate(x,y);c.rotate(rot)
 c.drawImage(img,-w/2,-h/2,w,h)
 c.restore()
}
function fillGradient(x,y,x2,y2,...colors){
 const grad=c.createLinearGradient(x,y,x2,y2)
 colors.forEach((col,i)=>grad.addColorStop(i/(colors.length-1),col))
 return grad
}
function polygon(points,fill){
 c.beginPath()
 for(const [x,y] of points)c.lineTo(x,y)
 c.closePath();c.fillStyle=fill;c.fill()
}
function bagStart(){
 Object.assign(g,{bags:[{id:0,list:[0,3],done:[]},{id:1,list:[1,2],done:[]}],items:[0,1,2,3],
  timer:1,packed:0,swapTime:0,haze:0,wait:0,serial:0,nextEvent:7,send:null,told:{}})
}
// Seconds to place one dish: three at the start. The clock keeps getting shorter, so every shift ends.
function bagTime(){return Math.max(.06,.3+2.76/(1+g.packed*.07)-Math.max(0,g.packed-60)*.0011)}
function refillBag(b){
 // Keep both tickets disjoint, including their crossed-out items. The queue
 // contains exactly the unfinished items, so a correct bag always exists.
 const other=g.bags.find(a=>a!==b)
 const n=g.score<4?2:3
 b.list=shuffle([0,1,2,3,4,5].filter(x=>!other.list.includes(x))).slice(0,n)
 b.done=[];b.pop=.32;b.since=g.t;b.veil=false
 const next=g.items.shift()
 g.items=shuffle(g.items.concat(b.list))
 if(next!=null)g.items.unshift(next)
}
function bagPick(index){
 if(mode!=='play'||g.wait>0||g.swapTime>0)return
 const b=g.bags[index],id=g.items.shift()
 const good=index!==-1&&b.list.includes(id)&&!b.done.includes(id)
 g.send={id,index,good,time:0};g.wait=.19;g.timer=1;g.serial++
 if(!good){
  // Put the missed dish back for the unfilled ticket.
  g.items.push(id);mistake(index===-1?t('Too slow!'):t('Wrong bag!'))
  return
 }
 b.done.push(id);g.packed++;sound.fx('pack')
 if(b.done.length===b.list.length){
  g.score++;g.streak++;g.best=Math.max(g.best,g.streak);score()
  g.wait=.38;g.complete=b
 }
}
function bagTick(dt){
 for(const b of g.bags)b.pop=Math.max(0,(b.pop||0)-dt)
 g.haze=Math.max(0,g.haze-dt)
 if(g.swapTime>0){
  g.swapTime=Math.max(0,g.swapTime-dt)
  if(!g.swapTime){g.bags.reverse();sound.fx('swipe')}
  return
 }
 if(g.wait>0){
  g.send.time+=dt
  g.wait=Math.max(0,g.wait-dt)
  if(g.wait===0){
   g.send=null
   if(g.complete){
    burst(97+g.bags.indexOf(g.complete)*206,H*.7,23)
    sound.fx('bell');refillBag(g.complete);g.complete=null
   }
   if(g.packed>=g.nextEvent){
    // The tricks come closer together as the shift goes on. After ten bags each side has a second step:
    // Doom switches the bags with almost no warning, the sand of Spice also covers the tickets.
    const hard=g.score>=10
    g.nextEvent+=Math.max(3,5-Math.floor(g.score/8))+Math.floor(rand(4))
    if(world){g.swapTime=hard?.62:.91;sound.fx('shift')}
    else{
     g.haze=hard?3:2.5;sound.fx('gust')
     // Only a ticket the player has had time to read is covered.
     for(const b of g.bags)b.veil=hard&&g.t-(b.since||0)>1.5
     if(hard&&!g.told.veil){g.told.veil=true;say(t('Sand hides the tickets!'),true,1.3)}
    }
   }
  }
  return
 }
 g.timer=Math.max(0,g.timer-dt/bagTime())
 if(!g.timer)bagPick(-1)
}
function drawBag(){
 const y=H*.462,bagY=H*.766,top=H*.24,accent=world?'#71ffb7':'#ffbf49'
 lives()
 // The conveyor feeds a single large sorting station.
 c.save()
 polygon([[135,top],[265,top],[319,y+50],[81,y+50]],fillGradient(85,0,315,0,'#371908','#e2a76b','#372c23','#fcd79d','#301208'))
 polygon([[143,top],[257,top],[303,y+49],[97,y+49]],'#201c1b')
 for(let i=0;i<9;i++){
  const z=(i+(reduce?0:g.t*2.5)%1)/9
  const w=57+43*z,yy=top+(y+49-top)*z
  round(200-w,yy,w*2,5+5*z,3,fillGradient(0,yy,0,yy+10,'#927f67','#564739','#302623'))
 }
 const peekY=top+12
 round(132,peekY-25,136,52,19,'#21130de8',accent)
 text(t('NEXT'),168,peekY,17,'#ffeac3',0,60)
 if(g.haze>0){
  text('?',229,peekY+1,35,accent)
  if(!reduce)for(let i=0;i<36;i++){
   c.fillStyle='#ffbd66aa';c.fillRect(198+(i*13+g.t*65)%62,peekY-19+(i*5)%39,7,2)
  }
 }else if(g.items.length>1)food(g.items[1],230,peekY,48)
 else text('···',230,peekY,24)
 const R=Math.min(65,H*.083)
 shadow(200,y+R,92,23)
 round(200-R-5,y-R-5,2*R+10,2*R+10,R+5,'#21150ef7','#f6e0bc')
 c.beginPath();c.arc(200,y,R,-Math.PI*.5,Math.PI*(2*g.timer-.5));c.strokeStyle=g.timer<.3?'#ff5942':accent;c.lineWidth=7;c.stroke()
 food(g.items[0],200,y,R*1.83)
 for(const dir of [-1,1]){
  const xx=200+dir*(R+35)
  c.beginPath();c.moveTo(xx-dir*9,y-13);c.lineTo(xx+dir*4,y);c.lineTo(xx-dir*9,y+13)
  c.strokeStyle='#fff1d1';c.lineCap='round';c.lineWidth=6;c.stroke()
 }
 c.restore()
 const swap=clamp((.54-g.swapTime)/.54)
 for(const [i,b] of g.bags.entries()){
  const u=g.swapTime>0&&!reduce?.5-.5*Math.cos(Math.PI*swap):0
  const x=97+206*(i+(1-i*2)*u)
  const yy=bagY+Math.sin(Math.PI*u)*(i?45:-45)
  const h=Math.min(205,H*.255)
  const lift=reduce?0:Math.sin((b.pop||0)*10)*12
  shadow(x,yy+h*.46,96,22)
  piece(b.id,x,yy-lift,185,h)
  if(b===g.complete){
   const k=clamp(g.send.time/.38)
   const stamp=reduce?1:Math.min(1,k*4)
   c.save();c.translate(x,yy-h*.22);c.rotate(-.08);c.scale(stamp,stamp)
   round(-58,-17,116,34,9,'#175332','#afffa0');text(t('+1 BAG'),0,1,22,'#dbffa9',0,104)
   c.restore()
  }
  const ty=yy+h*.09-lift
  round(x-79,ty-30,158,60,11,'#fff2d6','#522d16',2)
  if(g.haze>0&&b.veil){
   // Sand over the ticket: the player packs from memory.
   text('?',x,ty+2,36,'#9a6a35')
   if(!reduce)for(let j=0;j<12;j++){c.fillStyle='#e0a45ecc';c.fillRect(x-76+(j*29+g.t*120)%139,ty-26+(j*17)%50,13,2)}
  }else for(const [j,id] of b.list.entries()){
   const xx=x+(j-(b.list.length-1)/2)*49
   food(id,xx,ty,48)
   if(b.done.includes(id)){
    round(xx-22,ty-22,44,44,12,'#115c3cd9')
    c.beginPath();c.moveTo(xx-11,ty);c.lineTo(xx-3,ty+8);c.lineTo(xx+12,ty-9)
    c.strokeStyle='#caffaf';c.lineWidth=5;c.stroke()
   }
  }
 }
 if(g.send&&!reduce){
  const {time,index,id}=g.send,k=clamp(time/.19)
  const x=index<0?200:97+index*206
  c.save();c.globalAlpha=1-k*k;food(id,200+(x-200)*k,y+(bagY-y)*k-77*Math.sin(k*Math.PI),90-35*k,k*(index-.5));c.restore()
 }
 const line=mode==='ready'?t('Swipe or tap the matching bag'):g.swapTime?t('Bags switching!'):g.haze?(g.bags.some(b=>b.veil)?t('Sandstorm! Pack from memory'):t('Sandstorm!')):g.complete?t('Order packed!'):t('Match the ticket')
 badge(line,200,H-bottom-17,line.length>22?328:218,20,true)
 if(g.swapTime)badge(t('Switch!'),200,top+57,140,20)
}

// Chef Dash. A line of burger deliveries travels from the crew to the
// selected counter. Only the open lane at the crossing determines losses.
function crewStart(){
 Object.assign(g,{cooks:6,peak:6,targetX:-.5,x:-.5,round:0,progress:.35,cool:0,road:0,
  shots:[],sparks:[],lastLane:0,event:null,swapT:0,told:{}})
 crewRow()
}
function crewRow(){
 const n=g.round,gate=n%4===0,row=n%4,block=Math.floor(n/4)
 g.gate=gate;g.cool=0;g.shots=[];g.event=null;g.swapT=0
 // The approach keeps shortening. After the opening rush, orders grow
 // towards and then past what a full crew can serve, so every run ends.
 const squeeze=Math.max(0,n-16)*.011
 g.duration=Math.max(gate?1:1.06,(gate?1.44+1.32/(1+n*.08):1.52+2.3/(1+n*.085))-squeeze)
 const level=1-1/(1+n*.059),press=Math.max(0,n-20)/50
 // A fresh crew can clear the smaller order. Later, the larger one
 // sometimes requires a full formation, so the route matters.
 const capacity=g.cooks*Math.floor((g.duration-.22)*2.85+1)
 const low=Math.max(3,Math.ceil(capacity*(.35+.39*level+.3*press)))
 const high=Math.ceil(capacity*(n<4?.72:.70+.29*level+.3*press))
 const recruit=(block<4?3:2)+Math.floor(rand(4))
 const risky=block<4?1+Math.floor(rand(2)):rand()<.36?2:1
 const choices=gate?(n===0?[4,2]:shuffle([recruit,risky])):shuffle([low,high])
 g.stations=choices.map((v,i)=>({
  need:v,total:v,flash:0,cleared:false,
  factor:gate&&((n===0&&i===1)||(n>0&&v===2)),loss:gate&&v===1?Math.ceil(g.cooks*.35):0
 }))
 // Each side has its own trick: sand hides the signs in Spice, the storm
 // switches them in Doom. A trick first comes on a counter row, then on gates.
 const trick=()=>world?{type:'swap',at:block>=8?.42:Math.min(.56,.4+block*.02),again:block>=8}:{type:'haze',until:Math.min(.66,.44+block*.02)}
 if(gate){
  if(block>=5&&block%2===1)g.event=trick()
  return
 }
 // Mark a closed lane ahead of the crossing. Alternate sides so staying
 // still is never a winning strategy.
 if(row===3){
  g.blocked=n===3?crewLane():1-g.blocked
  g.stations[g.blocked].blocked=true
  const safe=g.stations[1-g.blocked]
  safe.total=safe.need=low
 }else if(row===1&&block>=2){
  // The lane the crew stands in closes on the way. The warning gets shorter.
  const at=.5,lead=Math.max(.34,.62-block*.02)
  g.event={type:'late',at,warn:Math.max(.08,at-lead/g.duration),lane:null}
 }else if(row===2&&block>=3){
  g.event=trick()
  // Part of the approach is lost to the trick. Keep the smaller order reachable.
  const small=g.stations.find(s=>s.total===low)
  if(small)small.need=small.total=Math.max(2,Math.round(low*(press<.6?.7:.86)))
 }else if(n>=5){
  // Small teams can still reach the safe counter. Partners on the other
  // side offer a larger reward if the player commits early.
  const small=g.stations.find(s=>s.total===low)
  if(small)small.need=small.total=Math.max(2,Math.round(low*(.87+.13*level)))
 }
}
// Say each new trick once per run, in the middle of the road.
function crewTell(key,msg){
 if(g.told[key])return
 g.told[key]=true;say(msg,true,1.25)
}
function crewHidden(obj){return g.event?.type==='haze'&&g.progress<g.event.until&&!obj.cleared&&!obj.blocked}
function crewAim(value){
 g.targetX=clamp(value,-.83,.83)
 // A tap near the seam still makes the chosen side visible.
 if(Math.abs(g.targetX)<.22)g.targetX=g.targetX<0?-.22:.22
}
function crewLane(){return +(g.targetX>=0)}
function crewSpeed(){
 if(!g.round||g.gate)return 1
 return world?1+Math.min(.4,.23+g.round*.003)*Math.sin(2*Math.PI*g.progress):1
}
function crewTick(dt){
 const side=crewLane()
 if(g.lastLane!==side)sound.fx('swipe')
 g.lastLane=side
 g.x+=(g.targetX-g.x)*(1-Math.exp(-dt*17))
 const delta=dt*crewSpeed()/g.duration
 g.progress+=delta;g.road+=delta
 for(const obj of g.stations)obj.flash=Math.max(0,obj.flash-dt)
 const ev=g.event
 if(ev?.type==='late'&&!ev.done){
  if(ev.lane===null&&g.progress>=ev.warn){
   ev.lane=side;g.stations[side].closing=true
   sound.fx('alarm');crewTell('late',t('Lanes close late!'))
  }
  if(ev.lane!==null&&g.progress>=ev.at){
   ev.done=true
   const shut=g.stations[ev.lane],safe=g.stations[1-ev.lane]
   shut.closing=false;shut.blocked=true;shut.cleared=false
   // What a crew can still serve from the other lane after it has moved.
   const left=g.cooks*Math.max(1,Math.floor(((1-g.progress)*g.duration-.3)*2.85))
   if(!safe.cleared)safe.need=Math.min(safe.need,Math.max(2,Math.ceil(left*Math.min(.92,.55+g.round*.006))))
   sound.fx('shut')
  }
 }
 if(ev?.type==='haze'&&!ev.said){ev.said=true;sound.fx('gust');crewTell('haze',t('Sandstorm!'))}
 if(ev?.type==='swap'){
  if(!ev.begun&&g.progress>=ev.at){ev.begun=true;g.swapT=.34;g.shots=[];sound.fx('shift');crewTell('swap',g.gate?t('Gates switch!'):t('Counters switch!'))}
  if(ev.again&&ev.begun&&!ev.twice&&!g.swapT&&g.progress>=ev.at+.2){ev.twice=true;g.swapT=.3;g.shots=[];sound.fx('shift')}
  if(g.swapT>0){
   g.swapT=Math.max(0,g.swapT-dt)
   if(!g.swapT)g.stations.reverse()
  }
 }
 for(const shot of g.shots){
  shot.age+=dt
  if(shot.age<shot.time||shot.hit)continue
  shot.hit=true
  const obj=g.stations[shot.lane]
  if(obj.cleared)continue
  obj.need=Math.max(0,obj.need-shot.qty);obj.flash=.11
  if(!obj.need){
   obj.cleared=true;g.streak++;g.best=Math.max(g.best,g.streak)
   g.score+=obj.total;score();sound.fx('bell')
   const p=counterPos(shot.lane,g.progress)
   burst(p.x,p.y,18)
  }
 }
 if(g.shots.length)g.shots=g.shots.filter(s=>!s.hit)
 if(!g.gate){
  g.cool-=dt
  if(g.cool<=0&&!g.swapT&&!g.stations[side].cleared&&!g.stations[side].blocked){
   g.cool=.345
   sound.fx('serve')
   const cols=Math.min(g.cooks,6)
   for(let j=0;j<cols;j++){
    g.shots.push({lane:side,age:0,time:.14+.14*(1-g.progress)+j*.015,spread:(j-(cols-1)/2)*14,
      qty:Math.floor(g.cooks/cols)+Number(j<g.cooks%cols),x:g.x*106+(j-(cols-1)*.5)*17})
   }
  }
 }
 if(g.progress<1)return
 const obj=g.stations[side]
 if(g.gate){
  const before=g.cooks
  g.cooks=clamp(obj.loss?before-obj.loss:obj.factor?2*before:before+obj.need,1,30)
  g.peak=Math.max(g.peak,g.cooks)
  say(g.cooks===before?t('Full crew!'):(g.cooks>before?'+':'')+count(g.cooks-before,'cook'),!!obj.loss,.72)
  sound.fx(obj.loss?'burn':'level')
  burst(200+g.x*106,H*.74,18,!!obj.loss)
 }else if(obj.need){
  // One bad crossing never takes a whole large crew.
  const loss=Math.min(g.cooks,obj.blocked?Math.max(5,Math.ceil(g.cooks*.65)):Math.min(Math.ceil(obj.need/2),Math.max(3,Math.ceil(g.cooks*.7))))
  g.cooks-=loss;g.streak=0;g.shake=.18;sound.fx('burn')
  if(g.cooks===0){end();return}
  say('−'+loss+' cooks',true,.75)
 }
 g.round++;g.progress=0;crewRow()
}
function counterPos(i,z){
 const d=z/(1.74-.74*z)
 return {x:200+(i?1:-1)*(50+49*d),y:H*(.327+.356*d),w:91+d*84}
}
function roadWidth(z){return 54+280*z}
function crewRoad(){
 c.save()
 const y=H*.285,end=H-y
 const tint=world?'#67ffd8':'#ffd780'
 const road=fillGradient(0,y,0,H,world?'#3a7e64':'#d99345',world?'#193940':'#955736',world?'#101d2d':'#3a1b14')
 polygon([[146,y],[254,y],[534,H],[-134,H]],road)
 for(const sign of [-1,1]){
  const x=k=>200+sign*k
  const g1=fillGradient(0,y,0,H,'#ffedd55c','#ffdfb022','#09070940')
  polygon([[x(12),y],[x(48),y],[x(296),H],[x(74),H]],g1)
  for(const pos of [.07,.82,.88]){
   polygon([[x(54*pos),y],[x(54*pos+1),y],[x(334*pos+5),H],[x(334*pos),H]],pos===.82?tint+'cd':'#100a0969')
  }
 }
 for(let j=0;j<24;j++){
  const t=(j+(g.road*9)%1)/24,z=t/(2.55-1.55*t),w=roadWidth(z)
  const yy=y+z*end
  c.fillStyle='#18151250';c.fillRect(200-w,yy,2*w,1+z*3)
  c.fillStyle='#fff9cd53';c.fillRect(200-w,yy+1+z*3,2*w,.65)
  if(j%2===0)c.fillRect(199-z*2,yy,2+z*5,3+z*20)
 }
 for(const dir of [-1,1]){
  const X=z=>200+dir*roadWidth(z)
  for(const [f,dy,width] of [['#201912',0,9],[tint,0,3],['#161412',-28,7],[tint,-30,2]]){
   c.strokeStyle=f;c.lineWidth=width;c.beginPath();c.moveTo(X(0),y+dy*.35);c.lineTo(X(1),H+dy*2);c.stroke()
  }
  for(let i=0;i<13;i++){
   const z=(i+(g.road*4)%1)/14,xx=X(z),yy=y+z*end,h=19+z*61
   round(xx-4,yy-h,8, h,2,'#261c18','#977960',1);round(xx-5,yy-h,10,5,2,tint)
  }
 }
 c.restore()
}
function drawCounter(obj,i,z){
 const p=counterPos(i,z),active=i===crewLane(),w=p.w,h=w*.67
 if(g.swapT>0&&!reduce){
  // The two signs cross over, one in front of the other.
  const q=counterPos(1-i,z),u=.5-.5*Math.cos(Math.PI*(1-g.swapT/.34))
  p.x+=(q.x-p.x)*u;p.y+=Math.sin(Math.PI*u)*(i?-.2:.2)*h
 }
 const hidden=crewHidden(obj)
 c.save();c.translate(p.x,p.y)
 shadow(0,3,w*.61,12)
 if(obj.blocked){
  round(-w*.48,-h,w*.96,h,9,'#41130a','#ff5135',3)
  c.drawImage(g.sky.layer,-w*.48,-h*1.48,w*.96,w*.96)
  round(-w*.49,-h*.49,w*.98,h*.49,7,'#a01b14','#ffad5e',2)
  text(t('CLOSED'),0,-h*.23,w*.19,'#fffed3',2,w*.88)
  c.restore();return
 }
 const gate=g.gate,good=gate&&!obj.loss&&!hidden
 const bright=good?'#81efff':obj.cleared?'#8bff8a':'#ffc669'
 const col=good?'#0086cb':obj.cleared?'#168049':'#c53919'
 if(gate&&!obj.loss||obj.cleared){
  round(-w*.49,-h,w*.98,h,7,col+'58',bright,2)
  for(const dir of [-1,1])round(dir*w*.46-4,-h,8,h,3,bright)
 }else{
  round(-w*.47,-h*.93,w*.94,h,10,'#36170c','#5a3028')
  round(-w*.48,-h*.8,w*.96,h*.76,9,fillGradient(0,-h,0,0,'#522414','#260e0a','#682b15'),bright)
  round(-w*.5,-h,w,h*.22,5,'#fff3d3','#6b3617')
  for(let j=0;j<5;j++)round(-w*.5+j*w/5,-h,w/10,h*.23,2,'#ff4826')
  round(-w*.44,-h*.18,w*.88,6,3,'#5c2413')
  if(!hidden)round(-w*.44,-h*.18,w*.88*obj.need/obj.total,6,3,bright)
 }
 if(obj.closing){
  const on=reduce||Math.sin(g.t*26)>0
  round(-w*.5,-h-3,w,h+6,9,on?'#ff2d1566':'#ff2d1522','#ff5135',3)
  round(-w*.4,-h*1.78,w*.8,h*.3,6,'#a01b14','#ffad5e',2)
  text(t('CLOSING'),0,-h*1.62,w*.15,'#fffed3',2,w*.72)
 }
 if(active){
  round(-w*.49,-h-2,w*.98,h+5,8,'#ffffff06','#fffbe4',3)
  polygon([[-10,10],[0,0],[10,10]],'#fff7be')
 }
 if(gate)text(t('CREW'),0,-h*.77,w*.148,'#fffde0',3,w*.86)
 else if(!obj.cleared)food(0,0,-h*1.01,w*.41)
 if(obj.cleared){
  text(t('OPEN'),0,-h*.65,w*.22,'#e5ffd5',3,w*.86)
  text('+'+obj.total,0,-h*.3,w*.18,'#ffffbc',3)
 }else{
  const msg=hidden?'?':gate?(obj.loss?'−'+obj.loss:obj.factor?'×2':'+'+obj.need):String(obj.need)
  text(msg,0,-h*.435,w*(obj.flash>0?.36:.308),obj.flash>0?'#fff795':'#fffdf0',4)
  if(hidden&&!reduce)for(let j=0;j<14;j++){
   // Sand blows across the sign while the number is hidden.
   c.fillStyle='#ffcf8a99';c.fillRect(-w*.5+(j*37+g.t*190)%w,-h+(j*23)%h,w*.11,2)
  }
 }
 c.restore()
}
function drawCrew(){
 crewRoad()
 const ready=mode==='ready',side=crewLane()
 const center=200+106*g.x
 const line=counterPos(side,g.progress)
 const y=topY-30
 round(150,y-19,100,38,19,'#1a0f09ef','#fff1cf')
 piece(2+world,176,y,20,33);text('× '+g.cooks,216,y+1,21)
 const here=g.stations[side],danger=here.blocked||here.closing
 const hint=ready?t('Slide to pick a crew gate'):danger?(side?t('Move left!'):t('Move right!')):g.swapT?(g.gate?t('Gates switch!'):t('Counters switch!')):crewHidden(here)?t('Sandstorm! Signs hidden'):g.gate?t('Recruit more cooks'):here.cleared?t('Stay on the open side'):t('Slide to serve. Reach zero!')
 badge(hint,200,H-bottom-17,ready?288:266,20,true)
 // Direction and selected counter use the same input as the simulation.
 polygon([[center-39,H*.795],[center+39,H*.795],[line.x+13,line.y],[line.x-13,line.y]],danger?'#ff310c77':'#fff39c40')
 for(const [i,obj] of g.stations.entries())drawCounter(obj,i,g.progress)
 for(const shot of g.shots){
  const dest=counterPos(shot.lane,g.progress),u=clamp(shot.age/shot.time)
  const x=200+shot.x+(dest.x+shot.spread*.57-200-shot.x)*u,yy=H*.76+(dest.y-H*.76)*u-33*Math.sin(Math.PI*u)
  c.fillStyle=world?'#80ffbcaa':'#ffe485aa'
  c.fillRect(x-1.5,yy,3,20)
  food(0,x,yy,21-6*u,u*1.6)
 }
 const cols=Math.min(6,Math.ceil(Math.sqrt(g.cooks*1.33))),rows=Math.ceil(g.cooks/cols)
 const w=Math.min(53,179/cols),step=Math.min(32,H*.131/rows)
 const time=reduce?0:g.t*15
 for(let j=0;j<g.cooks;j++){
  const row=Math.floor(j/cols),n=Math.min(cols,g.cooks-row*cols),col=j%cols
  const x=center+(col-(n-1)/2)*w*.93
  const yy=H*.858-(rows-1-row)*step
  const phase=time+col*1.4+row*.8
  shadow(x,yy+1,w*.63,w*.23)
  piece(2+world,x,yy-w*.72-Math.abs(Math.sin(phase))*4,w,w*1.5,.063*Math.cos(phase)+(g.targetX-g.x)*.12)
 }
 if(ready)badge(t('More cooks serve faster'),200,H*.57,250,19)
}


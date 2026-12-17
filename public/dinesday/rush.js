// The four games a link may name. A retired or made-up name falls to the normal flow.
const GAMES=['tray','grill','bag','crew']
// Separate world selection. A tap or a drag chooses the side. Pointer and
// keyboard users have the same destinations, including the direct links.
function initDuel(){
 const duel=$('#duel'),match=$('#match'),names=[t('Spice'),t('Doom')]
 const seal=$('#seal')
 let pos=50,drag=null,locked=false
 // The curtain, as in DinesDay. The seam stands at `pos` percent of the width: Spice is left of it,
 // Doom right of it. A slide to the right opens Spice, a slide to the left opens Doom.
 function setPos(p,snap){
  pos=clamp(p,6,94)
  match.classList.toggle('snap',!!snap)
  match.style.setProperty('--p',pos)
  match.style.setProperty('--t',Math.max(0,(pos-50)/60))
  match.style.setProperty('--u',Math.max(0,(50-pos)/60))
  const lean=pos>=62?'spice':pos<=38?'doom':''
  if(!snap&&lean!==(match.dataset.lean||'')){navigator.vibrate?.(12);sound.fx('tick')}
  match.dataset.lean=lean
 }
 function choose(i){
  if(locked)return
  locked=true;theme(i);save('world',world);path('');tally('side',{world:i?'doom':'spice'});sound.open();sound.scene(world);sound.fx(world?'doom':'spice')
  setPos(i?12:88,true);match.dataset.picked=i?'doom':'spice';seal.classList.add('used')
  navigator.vibrate?.(i?[20,30,20,30,90]:[30,50,70])
  match.classList.remove('boom');void match.offsetWidth;match.classList.add('boom')
  const go=()=>{
   duel.hidden=true;home.hidden=false;locked=false
   delete match.dataset.picked;match.classList.remove('boom');duel.classList.remove('leave');setPos(50,true)
  }
  if(reduce)return go()
  // The words leave and the chosen world takes the whole screen. The game picker stands on the
  // same picture, so one screen flows into the next.
  setTimeout(()=>{duel.classList.add('leave');sweep(i,true)},520)
  setTimeout(go,980)
 }
 function sweep(i,snap){
  match.classList.toggle('snap',!!snap)
  match.style.setProperty('--p',i?-12:112);match.style.setProperty('--t',i?0:1);match.style.setProperty('--u',i?1:0)
 }
 const settle=()=>{if(pos>=62)choose(0);else if(pos<=38)choose(1);else setPos(50,true)}
 const moveTo=e=>{const r=match.getBoundingClientRect();setPos((e.clientX-r.left)/r.width*100,false)}
 match.onpointerdown=e=>{
  if(locked||drag||!e.isPrimary)return
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,on:!!e.target.closest('#seal')}
  match.setPointerCapture(e.pointerId)
  if(drag.on){match.classList.add('dragging');seal.classList.add('used')}
 }
 match.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id||locked)return
  if(!drag.on){
   const dx=Math.abs(e.clientX-drag.x)
   if(dx<10||dx<Math.abs(e.clientY-drag.y))return
   drag.on=true;match.classList.add('dragging');seal.classList.add('used')
  }
  moveTo(e)
 }
 match.onpointercancel=()=>{drag=null;match.classList.remove('dragging');if(!locked)setPos(50,true)}
 match.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.id)return
  const was=drag.on,r=match.getBoundingClientRect(),x=drag.x-r.left-r.width*pos/100
  drag=null;match.classList.remove('dragging')
  if(locked)return
  if(was){moveTo(e);settle()}
  // A tap on a side picks that side. A tap on the knob does nothing.
  else if(Math.abs(x)>28)choose(+(x>0))
 }
 setPos(50,true)
 all('[data-world]').forEach(b=>b.onclick=e=>{if(!e.detail)choose(+b.dataset.world)})
 $('#change').onclick=()=>{
  home.hidden=true;duel.hidden=false;sound.scene(-1);sound.fx('back')
  // The seam comes back from the edge of the chosen world to the middle.
  if(!reduce){sweep(world);void match.offsetWidth;setPos(50,true)}
  const url=new URL(location.href);url.searchParams.delete('game');url.searchParams.delete('world');try{history.replaceState(null,'',url)}catch{}
 }
 const query=new URLSearchParams(location.search)
 const candidate=query.get('game')
 $('#sideName').textContent=names[world]+'  /  Premiere Arcade'
 if(GAMES.includes(candidate)){duel.hidden=true;start(candidate)}
 else if(query.has('world')){duel.hidden=true;home.hidden=false}
}

// The same lane index determines the light, bottom selector and collision test.
function laneLight(){
 const lane=g.lane,col=world?'#33ffa5':'#ffaf1e'
 const y=H*.757-53, target=track(1)
 c.save()
 const paint=c.createLinearGradient(0,H*.30,0,y)
 paint.addColorStop(0,col+'22');paint.addColorStop(.65,col+'77');paint.addColorStop(1,col+'ef')
 for(const l of [-1,0,1]){
  const a=track(0),b=track(1)
  c.beginPath()
  for(const side of [-.49,.49]){
   const left=side<0
   const p=left?a:b,q=left?b:a
   if(left)c.moveTo(200+(l+side)*p.gap,p.y)
   else {c.lineTo(200+(l+side)*p.gap,y+11);c.lineTo(200+(l+side)*p.gap,p.y)}
   c.lineTo(200+(l+side)*q.gap,q.y)
   if(left)c.lineTo(200+(l+side)*q.gap,y+11)
  }
  c.closePath();c.fillStyle=l===lane?paint:'#110e1833';c.fill()
 }
 c.beginPath()
 for(const side of [-.49,.49]){
  const a=track(0)
  c.moveTo(200+(lane+side)*a.gap,a.y);c.lineTo(200+(lane+side)*target.gap,target.y)
  c.lineTo(200+(lane+side)*target.gap,y+10)
 }
 // A wide soft line under a thin one: a glow with no canvas blur, which is slow on phones.
 c.lineWidth=9;c.strokeStyle=col+'55';c.stroke();c.lineWidth=3;c.strokeStyle=world?'#c9ffeb':'#fff8c5';c.stroke()
 c.restore()
}
function laneCursor(){
 const x=200+g.lane*108,y=H*.757-54,col=world?'#59ffa9':'#ffcb3b'
 c.save()
 round(x-47,y-4,94,11,6,col,'#230f0d',2)
 c.beginPath();c.moveTo(x-17,y);c.lineTo(x,y-19);c.lineTo(x+17,y)
 c.strokeStyle='#251009';c.lineWidth=5;c.stroke();c.fillStyle=col;c.fill()
 c.restore()
 const cy=H-bottom-18
 for(let i=-1;i<=1;i++){
  const current=i===g.lane
  round(200+108*i-51,cy-19,102,38,12,current?col:'#150f09b8',current?'#fff6da':'#ffffff88')
  text([t('LEFT'),t('CENTER'),t('RIGHT')][i+1],200+108*i,cy+1,18,current?'#1a1107':'#fff5da',0,92)
 }
 if(mode==='ready')badge(t('Slide or tap a lane'),200,H<792?H*.574:cy-47,198,20,true)
 else if(g.swap&&g.row<.55)badge(t('Lane switch!'),200,H<792?H*.235:cy-47,155)
}
function gamePoint(e){
 const b=canvas.getBoundingClientRect()
 return {x:(e.clientX-b.left)*400/b.width,y:(e.clientY-b.top)*H/b.height}
}
const newGames={
 grill:{name:t('Grill Rush'), guide:t('Tap a green patty to flip. Tap again when it says Serve. Three mistakes end the shift.'),init:initGrill,draw:drawGrill,tick:grillTick}
}
function lives(){
 const y=topY-30
 round(151,y-19,98,38,19,'#190f0ad9','#fff2c8')
 text('♥',181,y+2,23,'#ff624e');text('× '+g.lives,215,y+1,22)
}
function mistake(msg){
 g.streak=0;g.shake=.17;g.lives--;sound.fx('burn');say(msg,true,.65)
 if(g.lives<=0)end()
}
function success(x,y,clean){
 g.score++;score();g.streak++;g.best=Math.max(g.streak,g.best)
 burst(x,y,16);sound.fx(clean?'perfect':'catch')
 if(clean)g.perfect++
 if(g.streak%3===0)chefCall(world?t('Doom ×')+g.streak:t('Spice ×')+g.streak)
 else if(clean)say(t('Perfect!'),false,.48)
}
function initGrill(){
 g.lives=3
 g.pans=Array.from({length:4},(_,i)=>({side:0,heat:i===0?1:.13,wait:[0,.35,1.35,2.4][i],speed:1+i*.035,flip:0}))
}
function panXY(i){return {x:i%2?294:106,y:H*(i>=2?.811:.578)}}
function reloadPatty(p){
 p.side=0;p.heat=0;p.wait=.52+rand(.68);p.speed=.92+rand(.26);p.flip=0
}
function serve(i){
 const p=g.pans[i],{x,y}=panXY(i)
 g.flight.push({x,y,t:0,tx:200+rand(90)-45})
 success(x,y,p.heat<1.31)
 reloadPatty(p)
}
function grillTap(i){
 const p=g.pans[i]
 if(p.wait>0||p.flip>0)return
 if(p.heat<1){reloadPatty(p);mistake(t('Too soon!'));return}
 if(p.side===1){serve(i);return}
 p.side=1;p.heat=0;p.flip=.25;sound.fx('flip')
}
function grillTouch(pos){
 const i=(pos.x>200?1:0)+(pos.y>H*.69?2:0)
 if(pos.y<H*.46||pos.y>H*.94)return
 grillTap(i)
}
function grillTick(dt){
 const speed=1+1.22*(1-1/(1+.051*g.score+.004*g.t))
 const cycle=world?Math.sin(g.t*1.74):Math.sin(g.t*1.2)
 for(let i=0;i<4;i++){
  const p=g.pans[i]
  if(p.wait>0){p.wait-=dt;continue}
  if(p.flip>0){p.flip-=dt;continue}
  const old=p.heat
  const surge=g.score<3?1:world?1+cycle*.32:1+cycle*.29*(i%2?1:-1)
  p.heat+=p.heat<1?dt*p.speed*speed*surge/(p.side?1.7:2.05):dt/(.58+1.14/(1+g.score*.081))
  if(old<1&&p.heat>=1){
   sound.fx('catch')
  }
  if(p.heat>=2){
   const {x,y}=panXY(i);burst(x,y,11,true);reloadPatty(p)
   mistake(t('Burnt!'))
   if(mode!=='play')return
  }
 }
 if(g.flight.length){
  for(const p of g.flight)p.t+=dt
  g.flight=g.flight.filter(p=>p.t<.56)
 }

}
function drawGrill(){
 lives()
 const ready=mode==='ready'
 const h=H*.391
 if(ready||!g.score){
  badge(t('Tap green to flip, then serve'),200,h,306,21,true)
 }else if(g.toast<=0){
  const l=g.score>=3?(world?t('Time surge'):t('Shifting heat')):t('Grill rush')
  badge(l,200,h,188,20)
 }
 for(let i=0;i<4;i++){
  const p=g.pans[i],{x,y}=panXY(i),radius=Math.min(76,H*.095)
  const ok=p.heat>=1,now=p.heat>1.72
  const col=now?'#ff7247':ok?'#83ff69':'#ffd157'
  c.save();c.translate(x,y)
  c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.fillStyle='#100d0ab0';c.fill()
  c.lineWidth=5;c.strokeStyle='#fff2dd52';c.stroke()
  if(p.wait<=0){
   c.beginPath();c.arc(0,0,radius,-Math.PI/2,-Math.PI/2+2*Math.PI*(ok?2-p.heat:p.heat));c.lineCap='round';c.lineWidth=11;c.strokeStyle=col+'44';c.stroke();c.lineWidth=5;c.strokeStyle=col;c.stroke()
   const bounce=Math.sin(p.flip*Math.PI/.25)
   shadow(0,15,radius*.91,25)
   food(p.side?6:7,0,-6-bounce*44,radius*1.98,bounce*.29)
   const desc=ok?(p.side?t('SERVE'):t('FLIP')):p.side?t('SIDE 2'):t('SIDE 1')
   // The label's pill grows with a longer word, inside the pan.
   c.font='17px Pop, sans-serif';const pill=Math.min(radius*1.6,Math.max(86,c.measureText(desc).width+18))
   round(-pill/2,radius-28,pill,29,10,ok?col:'#231607ee',col,1.7)
   text(desc,0,radius-12,17,ok?'#1e1007':col,0,pill-12)
  }else text(ready?t('Next'):'···',0,0,19,'#e5ccad')
  c.restore()
 }
 for(const p of g.flight){
  const z=p.t/.56
  food(0,p.x+(p.tx-p.x)*z,p.y-(p.y-H*.31)*z-65*Math.sin(z*Math.PI),112*(1-.63*z),.12*z)
 }
 text(ready?t('3 mistakes end the shift'):g.streak+t(' in a row'),200,H-bottom-5,18)
}

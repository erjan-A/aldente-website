'use strict'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const home=$('#home'),stage=$('#stage'),canvas=$('#stage canvas'),c=canvas.getContext('2d'),veil=$('#veil'),panel=$('#panel'),toast=$('#toast')
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(x,max)),rand=(n=1)=>Math.random()*n,pick=a=>a[Math.floor(rand(a.length))]
function shuffle(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(rand(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
function read(k){try{return localStorage.getItem('premiere.'+k)}catch{return null}}
function save(k,v){try{localStorage.setItem('premiere.'+k,v)}catch{}}
let game='',world=0,mode='home',g,muted=read('silent')==='true',H=800,topY=70,bottom=22,last=0,seq=0,drag=null,raf=0
const art={}
// The game art loads after the first screen, so it does not slow the intro. A failed load can be tried again.
let assets=null
function loadArt(){
 return assets||=Promise.all(['run2','riftbg','foods','sides','piece0','piece1','piece2','piece3'].map(k=>{
  const img=art[k]=new Image();img.src=k+'.webp';return img.decode()
 })).catch(e=>{assets=null;throw e})
}
function soundUI(){
 sound.mute(muted);$('#film').muted=muted
 all('.sound').forEach(b=>{
  b.setAttribute('aria-label',muted?t('Enable sound'):t('Mute sound'))
  if(!b.closest('#stage')){b.textContent=muted?t('Sound off'):t('Sound on');return}
  b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path stroke="none" fill="currentColor" d="M2 9H6L12 4V20L6 15H2Z"/><path d="'+(muted?'M16 9L22 15M16 15L22 9':'M16 8Q20 12 16 16M19 5Q26 12 19 19')+'"/></svg>'
 })
}
all('.sound').forEach(b=>b.onclick=()=>{muted=!muted;save('silent',muted);soundUI();sound.open();sound.fx()})
function theme(i){
 world=i;$('#sideName').textContent=(world?t('Doom'):t('Spice'))+'  /  Premiere Arcade';document.body.classList.toggle('doom',!!i)
 all('[data-world]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.world===world))
 bests()
}
// The best score of each game on this side, on its card.
function bests(){all('.card').forEach(b=>{const v=+read('endless.'+b.dataset.game+world)||0;b.querySelector('.best').textContent=v?t('Best ')+v:''})}
function path(name){
 const u=new URL(location.href);if(!name)u.searchParams.delete('beat');u.searchParams.set('world',world?'doom':'spice')
 if(name)u.searchParams.set('game',name);else u.searchParams.delete('game')
 // A sandboxed page may refuse a new address. The game goes on without it.
 try{history.replaceState(null,'',u)}catch{}
}
all('[data-game]').forEach(b=>b.onclick=()=>{sound.open();sound.fx('start');start(b.dataset.game)})
function size(){
 if(stage.hidden)return
 const w=stage.clientWidth,h=stage.clientHeight,d=Math.min(2,devicePixelRatio||1)
 if(!w||!h)return
 if(canvas.width!==Math.round(w*d))canvas.width=Math.round(w*d)
 if(canvas.height!==Math.round(h*d))canvas.height=Math.round(h*d)
 H=400*h/w
 c.setTransform(canvas.width/400,0,0,canvas.height/H,0,0)
 topY=($('#hud').getBoundingClientRect().bottom-stage.getBoundingClientRect().top)*400/w+8
 bottom=Math.max(22,H*.044)
 if(g&&mode!=='loading')render()
}
window.addEventListener('resize',size)
// Direct links can open before WebKit applies the final viewport and stage styles.
if(window.ResizeObserver)new ResizeObserver(size).observe(stage)
function closePanel(){veil.hidden=true;$('#hud').inert=false}
function modal(html){
 drag=null;toast.hidden=true;veil.hidden=false;panel.innerHTML=html;$('#hud').inert=true
 panel.querySelector('button')?.focus({preventScroll:true})
}
const btn=(action,label,cls='primary')=>'<button class="'+cls+'" data-act="'+action+'">'+label+'</button>'
const gamesBtn=()=>btn('home',t('Choose game'),'secondary')
function menu(){
 seq++;mode='home';bests();sound.scene(world);drag=null;home.hidden=false;stage.hidden=true;path('');cancelAnimationFrame(raf);raf=0
}
function pause(){
 if(mode!=='play'&&mode!=='ready')return
 g.prePause=mode;mode='pause';sound.fx('pause');sound.mix()
 modal('<small>'+title()+'</small><h2>'+t('Paused')+'</h2><p>'+guide()+'</p>'+btn('resume',t('Resume'))+btn('restart',t('Restart'),'secondary')+gamesBtn())
}
function guide(){if(newGames[game])return newGames[game].guide;return t('Slide or tap a lane. Catch the ticket items in order, left to right. Later, lanes switch and other ticket items ride along. Three wrong items end your run.')}
function title(){return (newGames[game]?.name||t('Tray Drift'))+' · '+(world?t('Doom'):t('Spice'))}
$('#pause').onclick=pause
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('blur',pause)
panel.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const a=b.dataset.act
 sound.open();sound.fx({home:'back',resume:'resume',restart:'start'}[a])
 if(a==='home')return menu()
 if(a==='reload')return start(game)
 if(a==='restart'){if(mode==='end')tally('again',{game});return start(game)}
 if(a==='resume'){mode=g.prePause;sound.mix();closePanel();last=performance.now();loop()}
}
function score(){
 $('#score').classList.toggle('long',g.score>9999)
 $('#score').classList.toggle('challenge',g.challenge!==null)
 $('#score').innerHTML='<span class="mini '+(game==='tray'||game==='bag'?'bell':'')+'"></span>'+g.score
 const goal=g.challenge===null?'':(g.score>g.challenge?t('Beat '):t('Target '))+g.challenge
 if(goal)$('#score').innerHTML+='<small>'+goal+'</small>'
 $('#score').setAttribute('aria-label',count(g.score,game==='bag'?'bag':game==='tray'?'order':'burger')+' '+goal)
}
async function start(which){
 const id=++seq;game=which;stage.dataset.name=game;path(game);home.hidden=true;stage.hidden=false;mode='loading';sound.scene(world);size()
 modal('<h2>'+t('Heating up…')+'</h2>')
 try{await loadArt();await document.fonts.ready}catch{
  if(seq===id)modal('<h2>'+t('Art failed to load')+'</h2>'+btn('reload',t('Try again'))+gamesBtn());return
 }
 if(seq!==id)return
 size()
 const beat=new URLSearchParams(location.search).get("beat")
 g={challenge:/^[0-9]{1,7}$/.test(beat)?Number(beat):null,t:0,score:0,fx:[],toast:0,shake:0,streak:0,best:0,lives:3,
  lane:0,x:0,v:0,row:0,road:0,errors:0,catch:[],order:[],delay:0,
flight:[],burn:0,perfect:0}
 if(newGames[game])newGames[game].init();else ticket()
 score();toast.hidden=true;mode='ready';drag=null;closePanel();last=performance.now()
 canvas.setAttribute('aria-label',title()+'. '+guide())
 render()
}
function say(msg,bad=false,forSec=1){
 toast.classList.remove('chefCall')
 toast.textContent=msg;toast.hidden=false;toast.style.color=bad?'#ff9b83':'#ffe477'
 g.toast=forSec
}
function end(){
 mode='end';sound.fx('end');render()
 const key='endless.'+game+world,old=+read(key)||0,record=Math.max(old,g.score)
 if(old&&g.score>old)sound.fx('record')
 tally('end',{game,world:world?'doom':'spice',score:g.score,seconds:Math.round(g.t),record:g.score>old})
 save(key,record);showResult(record)
}
function chefCall(msg){
 say(msg,false,1.1)
 toast.classList.add('chefCall')
 const face=document.createElement('span');face.className='chef';toast.prepend(face)
}
function burst(x,y,n=16,bad=false){
 for(let i=0;i<(reduce?3:n);i++)g.fx.push({x,y,vx:rand(500)-250,vy:-rand(500)-40,t:rand(.5)+.32,col:pick(bad?['#ef381d','#aa7854','#432012']:['#fffbd0','#ffa10f',world?'#5cff98':'#ff493f','#ffdf47']),w:rand(5)+2})
}
function run(){
 if(mode==='ready'){mode='play';g.started=true;last=performance.now();loop();tally('start',{game,world:world?'doom':'spice',challenge:g.challenge!==null})}
}
function steer(lane){
 const next=clamp(lane,-1,1)
 if(g.lane!==next)sound.fx('swipe')
 g.lane=next
}
canvas.onpointerdown=e=>{
 // Grill Rush takes a second thumb while the first is still down. The other games follow one pointer.
 if((drag&&game!=='grill')||!['play','ready'].includes(mode))return
 if(game==='bag'&&mode==='ready'&&gamePoint(e).y<H*.19)return
 if(game==='grill'&&mode==='ready'){const p=gamePoint(e);if(p.x>200||p.y<H*.46||p.y>H*.69)return}
 e.preventDefault();sound.open();run()
 drag={id:e.pointerId,start:e.clientX,lane:g.lane}
 canvas.setPointerCapture(e.pointerId)
 if(game==='crew')crewAim((gamePoint(e).x-200)/170)
 else if(game==='bag'){drag.serial=g.serial;drag.blocked=g.wait>0||g.swapTime>0}
 else if(game==='grill')grillTouch(gamePoint(e))
 else {
  const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)/b.width
  steer(Math.round((x-.5)*400/108));drag.lane=g.lane
 }
}
canvas.onpointermove=e=>{
 if(game==='crew'&&drag?.id===e.pointerId&&mode==='play')crewAim((gamePoint(e).x-200)/170)
 if(game!=='tray'||drag?.id!==e.pointerId||mode!=='play')return
 steer(drag.lane+Math.round((e.clientX-drag.start)/stage.clientWidth*3.6))
}
canvas.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return
 const d=drag;drag=null
 if(mode!=='play')return
 if(game==='bag'&&!d.blocked&&d.serial===g.serial){
  const dx=e.clientX-d.start,p=gamePoint(e)
  if(Math.abs(dx)>18)bagPick(+(dx>0))
  else if(p.y>H*.59||Math.abs(p.x-200)>58)bagPick(+(p.x>200))
 }
}
canvas.onpointercancel=()=>{drag=null;pause()}
window.addEventListener('keydown',e=>{
 if(e.repeat||stage.hidden)return
 if(e.key==='Escape'){if(mode==='pause')panel.querySelector('button').click();else pause();return}
 if(!['play','ready'].includes(mode)||e.target.closest?.('button:focus-visible')&&e.code==='Space')return
 if(game==='crew'||game==='bag'){
  if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
   e.preventDefault();sound.open();run()
   const right=['ArrowRight','KeyD'].includes(e.code)
   if(game==='crew')crewAim(right?.62:-.62);else bagPick(+right)
  }
  return
 }
 if(game==='grill'&&/^[1-4]$/.test(e.key)){sound.open();run();grillTap(+e.key-1);return}
 if(game==='tray'&&['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
  e.preventDefault();sound.open();run();steer(g.lane+(['ArrowLeft','KeyA'].includes(e.code)?-1:1))
 }else if(e.code==='Space'){e.preventDefault();sound.open();run()}
})

// Tray Drift. A spring centres the tray on its lane. Food bounces and slides on landing.
function ticket(){
 g.order=g.score===0?[0,1]:shuffle([0,1,2,3,4,5]).slice(0,g.score>=3?3:2)
 g.catch=[];g.filled=0;newRow()
}
function newRow(){
 const target=g.order[g.filled]
 const other=shuffle([0,1,2,3,4,5].filter(x=>!g.order.includes(x)))
 g.options=shuffle([target,other[0],other[1]])
 // From the sixth order, a dish of the ticket that is not the next one can ride along.
 // The ticket is served in order, so that dish is a wrong catch.
 const rest=g.order.filter(x=>x!==target)
 if(g.score>=6&&rest.length&&Math.random()<Math.min(.65,.25+(g.score-6)*.02)){
  g.options=shuffle([target,pick(rest),other[0]])
  if(!g.toldOrder){g.toldOrder=true;say(t('Serve in ticket order!'),false,1.4)}
 }
 if(!g.t){g.options=[3,2,0];g.row=.68}else g.row=0
 // On advanced orders the three pickups slide one position as they crest the hill.
 g.swap=g.score>=3&&Math.random()<.25+.38*g.score/(g.score+12)
}
function pickup(){
 const ix=g.lane+1,item=g.options[g.swap?2-ix:ix]
 const right=item===g.order[g.filled]
 if(right){
  g.catch.push({item,z:50,v:-70,offset:(ix-1-g.x)*80,u:-g.v*16})
  g.filled++;sound.fx('catch');burst(200+g.x*97,H*.68,10)
  if(g.filled===g.order.length){
   g.score++;score();g.streak++;g.best=Math.max(g.best,g.streak)
   g.delay=.4+.33/(1+g.score*.11)
   if(g.streak%3===0){chefCall(g.streak+t(' in a row!'))}else say(t('Order up!'))
   burst(200,H*.65,34);sound.fx('bell')
  }
 }else{
  g.errors++;g.lives--;g.streak=0;g.shake=.2;sound.fx('burn')
  if(!g.lives){end();return}
  say(g.lives===1?t('Last chance!'):t('Wrong item'),true,.6)
  g.spill={item,x:200+g.x*98,y:H*.63,vx:g.x>0?-340:340,vy:-305,rot:0}
 }
 if(!g.delay)newRow()
}
function trayTick(dt){
 g.v+=((g.lane-g.x)*260-26*g.v)*dt;g.x+=g.v*dt
 for(const p of g.catch){
  p.v-=1520*dt;p.z+=p.v*dt
  if(p.z<0){p.z=0;p.v*=-.32}
  p.u+=(-95*p.offset-12*p.u-g.v*28)*dt;p.offset+=p.u*dt
 }
 if(g.spill){const p=g.spill;p.x+=p.vx*dt;p.vy+=1260*dt;p.y+=p.vy*dt;p.rot+=5*dt;if(p.y>H+60)g.spill=null}
 // Seconds for one row: 2.25 at the start, with no floor a player can hold for ever.
 const pace=1/(.36+1.89/(1+g.score*.17+g.t*.006))
 g.road+=dt*pace
 if(g.delay>0){
  g.delay-=dt
  if(g.delay<=0){
   g.delay=0;ticket()
  }
 }else{g.row+=dt*pace;if(g.row>=1)pickup()}

}
function tick(dt){
 g.t+=dt;g.shake=Math.max(0,g.shake-dt);g.toast-=dt
 if(g.toast<=0&&!toast.hidden)toast.hidden=true
 if(g.fx.length){
  for(const p of g.fx){p.x+=p.vx*dt;p.vy+=990*dt;p.y+=p.vy*dt;p.t-=dt}
  g.fx=g.fx.filter(p=>p.t>0)
 }
 if(newGames[game])newGames[game].tick(dt);else trayTick(dt)
 sound.music(world,game==='crew'?g.cooks<=3:g.lives===1)
}
// The loop runs only while a round is played. The ready, pause and end screens stand still,
// so they are drawn once and cost no power.
function loop(){if(!raf)raf=requestAnimationFrame(frame)}
function frame(t){
 raf=0
 if(stage.hidden||mode!=='play')return
 let dt=Math.min(.08,Math.max(0,(t-last)/1000));last=t
 while(mode==='play'&&dt>0){const step=Math.min(dt,1/100);tick(step);dt-=step}
 if(mode!=='play')return
 render();loop()
}
function round(x,y,w,h,r,fill,border,l=2){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()
 if(border){c.strokeStyle=border;c.lineWidth=l;c.stroke()}
}
// max: the widest the text may be. A longer text (the Russian of a short English label) gets a smaller size.
function text(s,x,y,size=22,color='#fff5db',outline=0,max=0){
 c.font=size+'px Pop, sans-serif';c.textAlign='center';c.textBaseline='middle'
 if(max){const wide=c.measureText(s).width;if(wide>max)c.font=size*max/wide+'px Pop, sans-serif'}
 if(outline){c.strokeStyle='#27130d';c.lineWidth=outline;c.lineJoin='round';c.strokeText(s,x,y)}
 c.fillStyle=color;c.fillText(s,x,y)
}
function badge(s,x,y,w,size=19,light=false){
 // The pill grows with its text, up to the width of the field (400).
 c.font=size+'px Pop, sans-serif';w=Math.min(388,Math.max(w,c.measureText(s).width+34))
 round(x-w/2,y-19,w,38,19,light?'#fff3d9':'#1b110be6','#ffeec8',1.6)
 text(s,x,y+1,size,light?'#28160c':'#fff5db',0,w-28)
}
function sprite(img,id,x,y,w,h=w,rot=0){
 const a=img.width/3,b=img.height/3
 c.save();c.translate(x,y);if(rot)c.rotate(rot)
 c.drawImage(img,a*(id%3)+2,b*Math.floor(id/3)+2,a-4,b-4,-w/2,-h/2,w,h);c.restore()
}
function food(id,x,y,w,rot=0){sprite(art.foods,id,x,y,w,w,rot)}
// One soft shadow is painted once and then stamped. A crew of thirty cooks draws thirty of them a frame.
let shade=null
function shadow(x,y,w,h){
 if(!shade){
  shade=document.createElement('canvas');shade.width=shade.height=64
  const k=shade.getContext('2d'),grad=k.createRadialGradient(32,32,0,32,32,32)
  grad.addColorStop(0,'#1b0805d6');grad.addColorStop(1,'#15080500');k.fillStyle=grad;k.fillRect(0,0,64,64)
 }
 c.drawImage(shade,x-w,y-h,w*2,h*2)
}
// The two skies share a horizon with the existing belt and griddle.
// The picture of a sky is built once for each side. Its place depends on the game and the screen height.
const skies=[]
function sky(){
 const tray=game==='tray'||game==='crew'||game==='bag',h=H*(tray?.30:.377)
 return {layer:skies[world]||=skyline(),H,width:tray?176:Math.min(342,h*1.22),cx:tray?(world?323:77):200,cy:h*(tray?.56:.51)}
}
function skyline(){
 const pic=art.sides,w=pic.width*.5
 const sx=w*(world?1.51:.52),sy=w*(world?.68:.74)
 // A soft elliptical mask keeps the skyline visible outside the creature or mask.
 const layer=document.createElement('canvas')
 layer.width=480;layer.height=480
 const k=layer.getContext('2d')
 k.drawImage(pic,sx-w*.468,sy-w*.468,w*.936,w*.936,0,0,480,480)
 const mask=k.createRadialGradient(240,240,125,240,240,239)
 mask.addColorStop(0,'black');mask.addColorStop(1,'transparent')
 k.globalCompositeOperation='destination-in';k.fillStyle=mask;k.fillRect(0,0,480,480)
 return layer
}
function render(){
 const bg=art[newGames[game]&&game!=='crew'?'riftbg':'run2'],w=bg.width/2
 c.save()
 if(g.shake&&!reduce)c.translate((rand(2)-1)*g.shake*19,0)
 c.drawImage(bg,world*w+4,4,w-8,bg.height-8,0,0,400,H)
 if(!g.sky||g.sky.H!==H)g.sky=sky()
 const {layer,cx,cy,width}=g.sky
 const lift=reduce?0:3*Math.sin(g.t*1.8)
 c.drawImage(layer,cx-width*.5,cy-width*.5+lift,width,width)
 if(newGames[game])newGames[game].draw();else trayDraw()
 if(!reduce && mode==='play'){
  // Wind over the dunes and falling embers in the fortress.
  for(let i=0;i<26;i++){
   const phase=(g.t*.46+i*.37)%1
   const x=(i*53+phase*(world?34:295))%400
   const y=((i*29)%Math.floor(H*.4))+(world?-64:20)*phase
   c.globalAlpha=Math.sin(phase*Math.PI)*.64
   c.fillStyle=world?'#aaff85':'#fff9c9'
   if(y>topY)c.fillRect(x,y,world?2:6,1.7)
  }
  c.globalAlpha=1
 }
 for(const p of g.fx){
  c.save();c.globalAlpha=clamp(p.t*4);c.translate(p.x,p.y);c.rotate(p.t*14)
  c.fillStyle=p.col;c.fillRect(-2,-3,p.w,p.w*1.5);c.restore()
 }
 c.restore()
}

// Perspective on the serving belt. Dashed rails travel by the same distance as the food.
function track(z){
 const depth=z/(2.05-1.05*z)
 return {y:H*(.301+.384*depth),gap:23+85*depth,w:30+97*depth}
}
function trayDraw(){
 const ready=mode==='ready'
 laneLight()
 for(const side of [-.5,.5]){
  for(let i=0;i<16;i++){
   const z=((g.road*1.2)%(.085))+i*.085
   if(z>1)continue
   const a=track(z),b=track(z+.037)
   c.beginPath();c.moveTo(200+a.gap*side,a.y);c.lineTo(200+b.gap*side,b.y)
   c.lineWidth=1+3*z;c.strokeStyle='#fff3cace';c.stroke()
  }
 }
 if(!g.delay){
  const {y,gap,w}=track(g.row)
  g.options.forEach((item,i)=>{
   const x=200+(i-1)*gap*(g.swap?Math.cos(Math.PI*clamp((g.row-.18)/.34)):1)
   shadow(x,y,w*.57,w*.14);food(item,x,y-w*.44,w)
  })
  }
 const x=200+g.x*77,y=H*.757
 c.save();c.translate(x,y);c.rotate(reduce?0:g.v*.009)
 shadow(0,55,143,35)
 const tray=(offset,paint,inset=0)=>{
  const w=109-inset,h=53-inset
  c.beginPath();c.moveTo(-w+19,-h+offset);c.lineTo(w-19,-h+offset)
  c.quadraticCurveTo(w-8,-h+offset,w-5,-h+11+offset);c.lineTo(w+10,h-16+offset)
  c.quadraticCurveTo(w+14,h+offset,w-5,h+offset);c.lineTo(-w+5,h+offset)
  c.quadraticCurveTo(-w-14,h+offset,-w-10,h-16+offset);c.lineTo(-w+5,-h+11+offset)
  c.quadraticCurveTo(-w+8,-h+offset,-w+19,-h+offset);c.closePath()
  c.fillStyle=paint;c.fill()
 }
 tray(11,'#650b08');tray(8,'#b71e12');tray(0,'#ff8270');tray(2,'#fa2719')
 const red=c.createLinearGradient(0,-44,0,43)
 red.addColorStop(0,'#9e0805');red.addColorStop(.22,'#fd2019');red.addColorStop(.94,'#ff4b37');red.addColorStop(1,'#ff9986');tray(1,red,9)
 c.save();c.clip();c.fillStyle='#fff2d3';c.fillRect(-82,-35,164,73)
 c.fillStyle='#f25a46'
 for(let i=0;i<14;i++)for(let j=0;j<8;j++)if((i+j)%2===0)c.fillRect(-82+i*11.7,-35+j*9,11.7,9)
 c.restore()
 const n=g.order.length
 g.catch.forEach((p,i)=>{
  const x=(i-(n-1)/2)*(n===2?82:60)+p.offset
  shadow(x,20,45,13);food(p.item,x,-14-p.z,n===2?94:76,-g.v*.02)
 })
 c.restore()
 if(g.spill)food(g.spill.item,g.spill.x,g.spill.y,91,g.spill.rot)
 // The ticket is pinned to the sky above the service bell.
 const w=g.order.length*46+64,left=200-w/2,ty=topY+3
 round(left,ty,w,52,12,'#fff1cd','#fffbee')
 text('#'+String(g.score+(g.delay?0:1)).padStart(2,'0'),left+30,ty+28,23,'#28180b')
 g.order.forEach((id,i)=>{
  const x=left+80+i*46
  food(id,x,ty+25,44)
  if(i<g.filled){
   c.beginPath();c.moveTo(x,ty+35);c.lineTo(x+7,ty+41);c.lineTo(x+20,ty+25)
   c.lineWidth=6;c.strokeStyle='#0b6d24';c.stroke()
  }
 })
 lives()
 laneCursor()
}
const params=new URLSearchParams(location.search)
theme(params.has('world')?+(params.get('world')==='doom'):+(read('world')==='1'))
soundUI()
initDuel()
startLobby()

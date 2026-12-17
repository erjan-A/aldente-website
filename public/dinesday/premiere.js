'use strict'
// One world is a sky, a light, its figure and the thing in front of it. See scene.css.
const SCENE='<div class="w spice"><i class="sky"><b></b></i><i class="lit"></i><i class="worm"><b></b></i><i class="burger"><b></b></i></div><div class="w doom"><i class="sky"><b></b></i><i class="lit"></i><i class="steel"><b></b><u></u></i><i class="hammer"><b></b></i></div><i class="seam"><b></b></i>'
function startLobby(){
 all('.scene').forEach(el=>el.innerHTML=SCENE)
 const intro=$('#intro'),duel=$('#duel'),film=$('#film'),slate=$('#slate')
 let seen=false,guard=0,leaving=0
 try{seen=sessionStorage.getItem('arcade.collision')==='done'}catch{}
 // The film ends on the two halves of the side picker. The picker comes in under the last frame
 // and the film fades away over it, so there is no cut.
 function finish(e){
  if(intro.hidden||leaving)return
  const ended=e?.type==='ended'
  tally('intro',{end:ended?'watched':e?.type==='stall'?'stalled':e?.type==='error'||e instanceof Error?'failed':'skipped'})
  clearInterval(guard)
  try{sessionStorage.setItem('arcade.collision','done')}catch{}
  // After the whole film the lobby theme goes on from the place where the music of the film stops.
  sound.scene(-1,ended?4.5:0);sound.warm(0);sound.warm(1)
  if(!ended){film.muted=true;sound.fx('open')}
  loadArt().catch(()=>{})
  duel.hidden=false
  const done=()=>{
   leaving=0;film.pause();film.hidden=true;film.classList.remove('on')
   intro.hidden=true;intro.classList.remove('leave');slate.hidden=false
  }
  if(reduce)return done()
  intro.style.setProperty('--out',ended?'.7s':'.35s')
  intro.classList.add('leave');leaving=setTimeout(done,ended?720:370)
 }
 function play(){
  clearTimeout(leaving);leaving=0;intro.classList.remove('leave')
  // From the start screen the film comes in over it. As a replay it comes in over the side picker.
  if(intro.hidden){slate.hidden=true;intro.hidden=false}
  sound.scene(-2);sound.open();sound.warm(-1)
  film.classList.remove('on');film.hidden=false;film.muted=muted;film.currentTime=0
  film.play().catch(finish)
  // If the film stands still for six seconds on a page in view, the side picker still comes.
  let at=-1,still=0
  clearInterval(guard)
  guard=setInterval(()=>{if(document.hidden)return;if(film.currentTime!==at){at=film.currentTime;still=0}else if(++still>=6)finish({type:'stall'})},1000)
 }
 film.onplaying=()=>{
  film.classList.add('on')
  setTimeout(()=>{if(!film.hidden&&!leaving){slate.hidden=true;duel.hidden=true}},reduce?0:320)
 }
 film.onerror=finish
 $('#skip').onclick=()=>{sound.open();finish()}
 $('#begin').onclick=play
 $('#replay').onclick=play
 $('#replay').onpointerdown=e=>e.stopPropagation()
 film.onended=finish
 film.onclick=finish
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!intro.hidden)finish()})
 if(!duel.hidden&&!reduce&&!seen){
  intro.hidden=false;duel.hidden=true
  // Fetch the film while the start screen stands, so a tap starts it at once.
  window.addEventListener('load',()=>{film.preload='auto'})
 }else window.addEventListener('load',()=>{if(!intro.hidden)return;loadArt().catch(()=>{})})
 tally('open',{entry:!intro.hidden?'intro':duel.hidden?'link':'return',game:(g=>GAMES.includes(g)?g:'none')(new URLSearchParams(location.search).get('game'))})
 if(!reduce)startDepth(duel)
}

// Project rotating octahedra in front of the two chefs. A near and a far
// particle layer move independently. No device orientation permission needed.
function startDepth(duel){
 const match=$('#match'),cv=$('#atmos'),ctx=cv.getContext('2d')
 let width,height,dx=0,dy=0,rx=0,ry=0,loop=0,lastTime=0
 const dust=Array.from({length:100},()=>[Math.random(),Math.random(),Math.random()])
 const shards=Array.from({length:14},(_,i)=>({s:i%2?1:-1,x:.23+Math.random()*.27,y:Math.random(),z:.6+Math.random()*1.8,a:i*2.1}))
 function size(){
  const dpr=Math.min(devicePixelRatio,2)
  width=match.clientWidth;height=match.clientHeight
  cv.width=width*dpr;cv.height=height*dpr
  ctx.setTransform(dpr,0,0,dpr,0,0)
 }
 function point(e){
  const box=match.getBoundingClientRect()
  dx=clamp((e.clientX-box.left)/width)*2-1;dy=clamp((e.clientY-box.top)/height)*2-1
 }
 match.addEventListener('pointermove',point)
 match.addEventListener('pointerleave',()=>{dx=dy=0})
 function crystal(x,y,R,angle,green){
  const ca=Math.cos(angle),sa=Math.sin(angle),b=.47*Math.sin(angle*.85)
  const points=[[0,-1.6,0],[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,1.65,0]].map(([u,v,z])=>{
   const a=u*ca-z*sa,d=z*ca+u*sa,k=R/(1-d*.15)
   return [x+k*(a*Math.cos(b)-v*Math.sin(b)),y+k*(a*Math.sin(b)+v*Math.cos(b)),d]
  })
  const colors=green?['#084532','#20b17e','#abffd8','#48dc89']:['#7c320e','#ef7c15','#fff19a','#ffb334']
  for(let i=1;i<=4;i++){
   const p=points[i],q=points[i%4+1]
   if(p[2]+q[2]<0)continue
   for(const end of [0,5]){
    ctx.beginPath();ctx.moveTo(...points[end].slice(0,2));ctx.lineTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.closePath()
    ctx.fillStyle=colors[(i+(end?2:0))%4];ctx.fill()
   }
  }
 }
 function draw(ms){
  if(duel.hidden||document.hidden){loop=0;return}
  loop=requestAnimationFrame(draw)
  if(ms-lastTime<30)return
  lastTime=ms
  const t=ms*.001
  rx+=(dx-rx)*.16;ry+=(dy-ry)*.16
  // The camera of the layered scene: the pointer, and a slow drift where there is none.
  match.style.setProperty('--px',(rx*.9+Math.sin(t*.47)*.32).toFixed(3))
  match.style.setProperty('--py',(ry*.9+Math.cos(t*.36)*.32).toFixed(3))
  ctx.clearRect(0,0,width,height)
  for(const [u,v,d] of dust){
   const z=1+3*d,side=u>.5?1:-1,x=u*width+rx*z*5+Math.sin(t+v*40)*z*3
   const y=height*(1-(v+t*z*.024)%1)+ry*z*4
   ctx.fillStyle=side>0?'#99ffd9':'#ffdd84';ctx.globalAlpha=.4+.38*Math.sin(v*41+t*2.3)
   ctx.fillRect(x,y,z*.64,z)
  }
  for(const k of shards){
   const z=k.z+.18*Math.sin(t+k.a),x=width*(.5+k.s*k.x)+Math.sin(t*.54+k.a)*18+rx*z*11
   const y=height*(.68-(k.y+t*.025*z)%.55)+ry*z*9
   ctx.globalAlpha=.66
   crystal(x,y,z*2.7,t+k.a,k.s>0)
  }
  ctx.globalAlpha=1
 }
 function restart(){if(!duel.hidden&&!document.hidden){size();if(!loop)loop=requestAnimationFrame(draw)}}
 new MutationObserver(restart).observe(duel,{attributes:true,attributeFilter:['hidden']})
 window.addEventListener('resize',restart)
 document.addEventListener('visibilitychange',restart);restart()
}

// Only export the final frame on demand. No account details or stored scores in the URL.
function showResult(record){
 const tray=game==='tray'
 const unit=game==='bag'?'bag':tray?'order':'burger'
 const value=count(g.score,unit)
 const name=title(),description=(game==='bag'?t('I packed {n} in {game}. Can you beat my score?'):t('I served {n} in {game}. Can you beat my score?')).replace('{n}',value).replace('{game}',name)
 // The page names its public address (a canonical link) on the site; a copy elsewhere shares its own address.
 const url=new URL($('link[rel="canonical"]')?.href||location.origin+location.pathname)
 url.search=new URLSearchParams({game,world:world?'doom':'spice',beat:g.score})
 const link=url.href,full=description+' '+link
 const x='https://x.com/intent/post?text='+encodeURIComponent(description)+'&url='+encodeURIComponent(link)
 const li='https://www.linkedin.com/sharing/share-offsite/?url='+encodeURIComponent(link)
 const target=g.challenge
 const result=target!==null?(g.score>+target?t('You beat '):g.score===+target?t('You matched '):t('Score to beat · '))+Number(target):''
 const stat=game==='crew'?t('Largest crew · ')+g.peak:game==='bag'?t('Items packed · ')+g.packed:t('Best streak · ')+g.best
 modal('<div class="chef"></div><small>'+name+'</small><h2>'+value+'</h2><p>'+stat+'<br>'+t('Personal best · ')+record+(result?'<br>'+result:'')+'</p>'+
  btn('restart',t('Play again'))+gamesBtn()+
  '<section id="sharing" aria-label="'+t('Share score')+'"><a id="toX" aria-label="'+t('Share on X')+'" target="_blank" rel="noopener noreferrer" href="'+x+'">X</a><button id="ig">Instagram</button><a id="linkedin" target="_blank" rel="noopener noreferrer" href="'+li+'">LinkedIn</a><button id="native">'+t('Share')+'</button></section><div id="shareNote" role="status"></div>'+
  // One line that leads to the company. The address says where the visit came from.
  '<a id="by" target="_blank" rel="noopener" href="https://aldenteai.com/?utm_source=premiere-arcade&utm_medium=game&utm_campaign=2026-12-dinesday"><img src="logo-white.svg" alt="Aldente AI"><span>'+t('Vision AI for restaurant chains')+'</span></a>')
 const shared=channel=>tally('share',{channel,game})
 $('#toX').onclick=()=>shared('x')
 $('#by').onclick=()=>tally('aldente',{game,score:g.score})
 const note=$('#shareNote')
 const report=s=>note.textContent=s
 const copy=async(str,msg)=>{
  try{await navigator.clipboard.writeText(str);report(msg)}
  catch{
   const box=document.createElement('textarea');box.readOnly=true;box.value=str
   report(t('Select and copy your score.'));note.append(box);box.select()
  }
 }
 $('#linkedin').onclick=()=>{shared('linkedin');copy(full,t('Score copied. Paste it into your LinkedIn post.'))}
 $('#native').onclick=async()=>{
  shared('share')
  if(navigator.share){
   try{await navigator.share({title:name,text:description,url:link});return}
   catch(e){if(e.name==='AbortError')return}
  }
  await copy(full,t('Score and challenge link copied.'))
 }
 // Prepare before the gesture because some mobile browsers require synchronous share().
 const still=document.createElement('canvas');still.width=canvas.width;still.height=canvas.height
 const pen=still.getContext('2d'),W=still.width,h=still.height
 pen.drawImage(canvas,0,0)
 pen.fillStyle='#0c0909eb';pen.fillRect(0,h*.73,W,h*.27)
 pen.textAlign='center';pen.fillStyle=world?'#76ff9a':'#ffd479';pen.font=W*.067+'px Pop, sans-serif'
 pen.fillText(name.toUpperCase(),W/2,h*.80)
 pen.fillStyle='#fff1ce';pen.font=W*.102+'px Pop, sans-serif';pen.fillText(value,W/2,h*.883)
 pen.font=W*.047+'px Allo, sans-serif';pen.fillText(t('Can you beat my score?   ·   Aldente AI'),W/2,h*.95)
 const ig=$('#ig');ig.disabled=true
 still.toBlob(blob=>{
  ig.disabled=false
  if(!blob){ig.onclick=()=>copy(full,t('Score copied. Paste it on Instagram.'));return}
  const file=new File([blob],game+'-'+g.score+'.png',{type:'image/png'})
  ig.onclick=async()=>{
   shared('instagram')
   if(navigator.canShare?.({files:[file]})){
    try{report(t('Choose Instagram in the share sheet.'));await navigator.share({files:[file]});return}
    catch(e){if(e.name==='AbortError'){report('');return}}
   }
   const a=document.createElement('a');a.download=file.name;a.href=URL.createObjectURL(file);a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),60000)
   report(t('Save the game screenshot and add it to your Instagram story.'))
  }
 },'image/png')
}


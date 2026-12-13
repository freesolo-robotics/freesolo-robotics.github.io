const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hero = $('#hero-video');
if (reducedMotion) { hero.pause(); $('#hero-pause').textContent = 'Play'; }
$('#hero-pause').addEventListener('click', () => {
  if (hero.paused) hero.play().catch(() => {}); else hero.pause();
});
function updateHeroButton() { $('#hero-pause').textContent = hero.paused ? 'Play' : 'Pause'; $('#hero-pause').setAttribute('aria-label', `${hero.paused ? 'Play' : 'Pause'} hero video`); }
hero.addEventListener('play', updateHeroButton); hero.addEventListener('pause', updateHeroButton);

const dialogs = $$('dialog');
function openDialog(id) { $(id).showModal(); document.body.style.overflow = 'hidden'; }
$$('[data-open-demo]').forEach(button => button.addEventListener('click', () => openDialog('#film-dialog')));
$('#open-pipeline').onclick = $('#resource-pipeline').onclick = () => openDialog('#pipeline-dialog');
dialogs.forEach(dialog => {
  dialog.querySelector('.close-dialog').onclick = () => dialog.close();
  dialog.addEventListener('close', () => { document.body.style.overflow = ''; dialog.querySelector('video')?.pause(); });
  dialog.addEventListener('click', event => { if (event.target === dialog) { const box = dialog.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close(); } });
});

const methodData = {
  prior: { image: 'prior.jpg', alt: 'Paired human and retargeted robot motions', title: 'Start from natural whole-body motion.', copy: 'Retargeted human motion provides a natural motion prior. Robot rollouts are organized into short motion primitives, giving the spatial policy a structured space of actions to choose from.', detail: 'Motion primitives · 0.3 s' },
  spatial: { image: 'spatial_diagram.png', alt: 'Spatial policy connected to the low-level executor and latent motion primitives', title: 'Make the target metric, and learn to stop.', copy: 'The spatial policy receives relative position, heading, and height targets. Hindsight-based warm-starting and reinforcement learning combine progress with precise terminal pose and stable stopping.', detail: 'Target: Δx, Δy, Δψ, h · Reach and stop' },
  student: { image: 'student_diagram.png', alt: 'Depth-conditioned student with far depth, near depth, proprioception, and task input', title: 'Learn with privileged information. Act from depth.', copy: 'A privileged teacher supplies successful supervision. Success-gated imitation trains a student using near and far depth, proprioception, and object-space task inputs, including states actually reached by locomotion.', detail: 'Privileged teacher · Success-gated DAgger · Depth student' },
  deployment: { image: 'deployment_diagram.png', alt: 'Shared-body deployment combining spatial and manipulation policies with near and far camera inputs', title: 'Keep the body stable while the hands interact.', copy: 'The spatial policy maintains the lower body. The manipulation policy controls arms and hands with bounded waist authority. Together, they support interaction from the reached pose without a dense whole-body reference.', detail: 'WHERE: target body pose · WHAT: object-space task' }
};
const methodTabs = $$('.method-tab');
function chooseMethod(tab) { const data = methodData[tab.dataset.method]; methodTabs.forEach(t => { const active = t === tab; t.classList.toggle('active', active); t.setAttribute('aria-selected', active); t.tabIndex = active ? 0 : -1; }); $('#method-image').src = `assets/${data.image}`; $('#method-image').alt = data.alt; $('#method-title').textContent = data.title; $('#method-copy').textContent = data.copy; $('#method-detail').textContent = data.detail; $('#method-panel').setAttribute('aria-labelledby', tab.id); }
function keyboardTabs(tabs, choose) { tabs.forEach((tab, i) => { tab.addEventListener('click', () => choose(tab)); tab.addEventListener('keydown', event => { let target; if (['ArrowRight', 'ArrowDown'].includes(event.key)) target = (i+1)%tabs.length; if (['ArrowLeft', 'ArrowUp'].includes(event.key)) target = (i+tabs.length-1)%tabs.length; if (event.key === 'Home') target = 0; if (event.key === 'End') target = tabs.length-1; if (target !== undefined) { event.preventDefault(); choose(tabs[target]); tabs[target].focus(); } }); }); }
keyboardTabs(methodTabs, chooseMethod);

const experimentData = {
 real: { src: 'objects_real.mp4', title: 'Zero-shot transfer across object shapes.', copy: 'Three objects, three initial distances. Each column shows synchronized third-person, head Kinect, and chest RealSense views.', note: 'Real · Unitree G1 · Recorded demonstrations. Distances are initial body-to-goal distances, not camera measurements.', labels: ['Cube · 0.65 m', 'Elephant · 1.00 m', 'Toy train · 1.45 m'] },
 tables: { src: 'tables_real.mp4', poster: 'tables_real.jpg', title: 'One continuous task across two real tables.', copy: 'Grasp, turn, carry, and place. The top row shows 90° relocation; the bottom row shows 180°. External Kinect and iPhone views make the full sequence visible.', note: 'Real · Unitree G1 · Synchronized camera views of recorded trials.' },
 simulation: { src: 'sim90.mp4', poster: 'sim90.jpg', title: 'Compose interaction across separated sites.', copy: 'A continuous view of approach, grasp, relocation, and placement in simulation. Spatial control and dexterous grasping share the same body.', note: 'Simulation recording. Grasp uses the learned policy; placement uses a scripted controller.' }
};
const experimentTabs = $$('.experiment-tabs button');
keyboardTabs(experimentTabs, tab => {
 const data = experimentData[tab.dataset.experiment]; experimentTabs.forEach(t => { const active = t === tab; t.classList.toggle('active', active); t.setAttribute('aria-selected', active); t.tabIndex = active ? 0 : -1; });
 const video = $('#experiment-video'); video.pause(); video.src = `assets/${data.src}`; if (data.poster) video.poster = `assets/${data.poster}`; else video.removeAttribute('poster'); video.load(); video.setAttribute('aria-label', data.title);
 $('#experiment-title').textContent = data.title; $('#experiment-copy').textContent = data.copy; $('#experiment-note').textContent = data.note; $('#experiment-panel').setAttribute('aria-labelledby', tab.id);
 $('#experiment-labels').hidden = !data.labels; if (data.labels) $('#experiment-labels').replaceChildren(...data.labels.map(label => { const span = document.createElement('span'); span.textContent = label; return span; }));
});

// Live policy client. Robot images and measured poses come only from the server.
const canvas=$('#scene'),ctx=canvas.getContext('2d');
const fields={x:$('#target-x'),y:$('#target-y'),yaw:$('#target-heading'),h:$('#target-height')};
const endpoint='wss://swim-brush-tent-beaver.trycloudflare.com/ws';
const status=$('#scene-status'),button=$('.preview-button span'),badge=$('.preview-label');
let socket=null,mode='pelvis',lastImage=null,frameRect=null,ready=false,pending=null,lastFrame=0,decoding=false;
let terminalMessage='',lastState=null,commandId=0;
function drawFrame(){
 const box=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.round(box.width*dpr);canvas.height=Math.round(box.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.fillStyle='#e1e4d8';ctx.fillRect(0,0,box.width,box.height);
 if(lastImage){const scale=Math.min(box.width/960,box.height/640);frameRect={x:(box.width-960*scale)/2,y:(box.height-640*scale)/2,w:960*scale,h:640*scale};ctx.drawImage(lastImage,frameRect.x,frameRect.y,frameRect.w,frameRect.h);}
 else{ctx.textAlign='center';ctx.fillStyle='#35483c';ctx.font='24px Georgia,serif';ctx.fillText('A real policy. Your next destination.',box.width/2,box.height/2-15);ctx.font='13px Arial,sans-serif';ctx.fillStyle='#697365';ctx.fillText('Set a target, then start a live simulation.',box.width/2,box.height/2+17);ctx.textAlign='left';}
}
new ResizeObserver(drawFrame).observe(canvas);
function readTarget(){
 $('#heading-output').textContent=`${fields.yaw.value}°`;$('#height-output').textContent=`${Number(fields.h.value).toFixed(2)} m`;
 const command={type:'target',mode,x:Number(fields.x.value),y:Number(fields.y.value),yaw:Number(fields.yaw.value),h:Number(fields.h.value)};
 if(mode==='wrists')command.hands=['left','right'].map(side=>['x','y','z'].map(axis=>Number($(`#${side}-${axis}`).value)));
 return command;
}
function send(command){if(ready&&socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(command));}
function connect(command){
 pending=command;terminalMessage='';status.textContent='Connecting to the GPU…';badge.textContent='Connecting';button.textContent='Connecting…';
 socket=new WebSocket(endpoint);socket.binaryType='blob';
 const thisSocket=socket;
 const timeout=setTimeout(()=>{if(!ready){terminalMessage='GPU service is unavailable. Please try again later.';thisSocket.close();}},15000);
 socket.onmessage=async event=>{
  if(thisSocket!==socket)return;
  if(typeof event.data!=='string'){
   if(decoding)return;decoding=true;
   try{const next=await createImageBitmap(event.data);if(thisSocket===socket){lastImage?.close();lastImage=next;lastFrame=performance.now();drawFrame();}else next.close();}finally{decoding=false;}
   return;
  }
  const msg=JSON.parse(event.data);
  if(msg.type==='ready'){clearTimeout(timeout);ready=true;badge.textContent='LIVE · GPU POLICY';button.textContent='Send target';$('#end-session').hidden=false;status.textContent='Policy connected · waiting for live frames';if(pending)send(pending);pending=null;}
  if(msg.type==='state'){
   lastState=msg;
   $('#live-position').textContent=`${(msg.xy_error*100).toFixed(1)} cm`;
   $('#live-heading').textContent=`${msg.heading_error.toFixed(1)}°`;
   $('#live-time').textContent=`${msg.sim_time.toFixed(1)} s`;
   $('#live-speed').textContent=`${msg.realtime_factor.toFixed(2)}×`;
   const remaining=msg.time_left;
   status.textContent=msg.fallen?'Simulation stopped after a fall · reset to try again':`Live simulation · ${msg.active_sessions}/3 sessions · ${remaining}s remaining`;
   if(document.activeElement!==fields.x&&document.activeElement!==fields.y&&pending?.type==='pick'&&msg.command_id===pending.id){
    fields.x.value=msg.target.x.toFixed(2);fields.y.value=msg.target.y.toFixed(2);pending=null;
   }
  }
  if(msg.type==='error')status.textContent=msg.message;
  if(msg.type==='busy'||msg.type==='expired'){terminalMessage=msg.message;status.textContent=msg.message;}
 };
 socket.onclose=()=>{if(thisSocket!==socket)return;clearTimeout(timeout);ready=false;button.textContent='Start live session';badge.textContent='SESSION OFFLINE';$('#end-session').hidden=true;status.textContent=terminalMessage||'Disconnected · start a new session to continue';};
 socket.onerror=()=>{terminalMessage='GPU service is unavailable. Please try again later.';};
}
$('#target-form').addEventListener('input',()=>{readTarget();});
$$('[data-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;$$('[data-mode]').forEach(t=>{const selected=t===b;t.classList.toggle('selected',selected);t.setAttribute('aria-pressed',selected);});$('#wrist-controls').hidden=mode!=='wrists';}));
$('#target-form').addEventListener('submit',event=>{event.preventDefault();const target=readTarget();if(ready)send(target);else if(!socket||socket.readyState>1)connect(target);});
$('#target-form').addEventListener('reset',()=>{send({type:'reset'});setTimeout(readTarget,0);});
$('#end-session').addEventListener('click',()=>{terminalMessage='Session ended · start again whenever you like';socket?.close();});
canvas.addEventListener('click',event=>{
 if(!ready||!frameRect)return;
 const r=canvas.getBoundingClientRect(),u=(event.clientX-r.left-frameRect.x)/frameRect.w,v=(event.clientY-r.top-frameRect.y)/frameRect.h;
 if(u<0||u>1||v<0||v>1)return;pending={type:'pick',id:++commandId,u,v};send(pending);
});
setInterval(()=>{if(ready&&lastFrame&&performance.now()-lastFrame>5000){status.textContent='Live stream interrupted · reconnecting may help';badge.textContent='WAITING FOR FRAMES';}else if(ready&&lastFrame)badge.textContent='LIVE · GPU POLICY';},1000);
window.addEventListener('pagehide',()=>socket?.close());
// Pause decorative video when it is outside the viewport; preserve user pauses.
let userPaused=false;$('#hero-pause').addEventListener('click',()=>{userPaused=hero.paused;});
new IntersectionObserver(entries=>entries.forEach(entry=>{if(!entry.isIntersecting)hero.pause();else if(!reducedMotion&&!userPaused)hero.play().catch(()=>{});}),{threshold:.05}).observe(hero);
readTarget();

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

// This renderer visualizes proposed interface inputs only. It does not call a robot,
// reproduce a learned policy, or report synthetic performance as an experiment.
const canvas = $('#scene'); const ctx = canvas.getContext('2d');
const fields = { x: $('#target-x'), y: $('#target-y'), yaw: $('#target-heading'), h: $('#target-height') };
const state = { mode: 'pelvis', robot: {x: -0.9, y: -0.7, yaw: 0, h: .78}, target: { x: 1.5, y: .5, yaw: 45, h: .78 }, animation: null, width: 0, height: 0, scale: 1, trail: [], hover: null };
const blue = '#48709b', green = '#3e7465';
function project(x,y,z=0) { return { x: state.width*.51 + (x-y)*state.scale*.78, y: state.height*.55 + (x+y)*state.scale*.36-z*state.scale }; }
function unproject(x,y) { const a = (x-state.width*.51)/(state.scale*.78), b = (y-state.height*.55)/(state.scale*.36); return {x:(a+b)/2,y:(b-a)/2}; }
function resize() { const rect = canvas.getBoundingClientRect(); state.width = rect.width; state.height = rect.height; state.scale = Math.min(rect.width/7.8,rect.height/4.6); const dpr = Math.min(devicePixelRatio||1,2); canvas.width = rect.width*dpr; canvas.height = rect.height*dpr; ctx.setTransform(dpr,0,0,dpr,0,0); draw(); }
new ResizeObserver(resize).observe(canvas);
function segment(a,b,color,width=1,dash=[]) { ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.lineCap='round';ctx.stroke();ctx.setLineDash([]); }
function ring(x,y,z,r,color,width=1,dashed=false) { const points=Array.from({length:65},(_,i)=>project(x+Math.cos(i/64*Math.PI*2)*r,y+Math.sin(i/64*Math.PI*2)*r,z));ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dashed?[4,5]:[]);ctx.stroke();ctx.setLineDash([]); }
function dot(p,r,color) {ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}
function textAt(text,p,color='#737d70',size=11,align='left') {ctx.fillStyle=color;ctx.font=`${size}px "Helvetica Neue",Arial,sans-serif`;ctx.textAlign=align;ctx.fillText(text,p.x,p.y);ctx.textAlign='left';}
function local(p,x,y,z) { const a=p.yaw*Math.PI/180; return [p.x+x*Math.cos(a)-y*Math.sin(a),p.y+x*Math.sin(a)+y*Math.cos(a),z]; }
function body(p,ghost=false,stride=0) {
 const L=(x,y,z)=>project(...local(p,x,y,z)); const s=state.scale; const joints=[];
 // A deliberately stylized body is used for the interface preview.
 const jointsColor = ghost ? '#48709b99' : '#35403a'; const legColor=ghost?'#48709b88':'#6b8291'; const armColor=ghost?'#3e746599':'#5a8779';
 const hipL=L(0,.115,p.h),hipR=L(0,-.115,p.h); const shoulderL=L(0,.19,p.h+.35),shoulderR=L(0,-.19,p.h+.35);
 function limb(a,b,c,color,width){segment(a,b,jointsColor,width+2);segment(a,b,color,width);segment(b,c,jointsColor,width+2);segment(b,c,color,width);dot(b,width*.43,jointsColor);}
 [-1,1].forEach(side=>{const step=stride*side;const hip=side>0?hipL:hipR;const knee=L(step*.12,.12*side,p.h*.49);const ankle=L(step*.22,.13*side,Math.max(0,step)*.055+.07);limb(hip,knee,ankle,legColor,s*.086);segment(ankle,L(step*.22+.12,.13*side,.045),ghost?'#48709b88':'#283b43',s*.11);});
 // Torso is a shaded projected quadrilateral.
 const torso=[L(-.015,.15,p.h+.03),L(-.015,.21,p.h+.37),L(-.015,-.21,p.h+.37),L(-.015,-.15,p.h+.03)];ctx.beginPath();torso.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.closePath();const gradient=ctx.createLinearGradient(hipL.x,hipL.y,shoulderR.x,shoulderR.y);gradient.addColorStop(0,ghost?'#48709b14':'#a3ada3');gradient.addColorStop(1,ghost?'#48709b25':'#edf0e4');ctx.fillStyle=gradient;ctx.fill();ctx.strokeStyle=ghost?'#48709b88':'#6e7a6d';ctx.lineWidth=1;ctx.stroke();segment(hipL,hipR,jointsColor,s*.15);
 [-1,1].forEach(side=>{const shoulder=side>0?shoulderL:shoulderR; let hand; if(state.mode==='wrists'){const sideName=side>0?'left':'right'; hand=L(Number($(`#${sideName}-x`).value)||0,Number($(`#${sideName}-y`).value)||0,p.h+(Number($(`#${sideName}-z`).value)||0));}else hand=L(-stride*side*.13,.24*side,p.h-.08);const elbow={x:(shoulder.x+hand.x)/2-6,y:(shoulder.y+hand.y)/2+7};limb(shoulder,elbow,hand,armColor,s*.063);dot(hand,s*.048,ghost?green:'#354d42');if(ghost&&state.mode==='wrists'){ctx.beginPath();ctx.arc(hand.x,hand.y,8,0,Math.PI*2);ctx.strokeStyle=green;ctx.lineWidth=1.4;ctx.stroke();}});
 segment(L(0,0,p.h+.35),L(0,0,p.h+.45),jointsColor,s*.075);const head=L(.01,0,p.h+.52);ctx.beginPath();ctx.ellipse(head.x,head.y,s*.095,s*.115,-.12,0,Math.PI*2);ctx.fillStyle=ghost?'#48709b33':'#c4ccc0';ctx.fill();ctx.strokeStyle=ghost?'#48709baa':'#69766b';ctx.lineWidth=1.2;ctx.stroke();segment(L(.07,.075,p.h+.54),L(.07,-.075,p.h+.54),ghost?'#48709b99':'#293c36',s*.055);
}
function draw() {
 if (!state.width) return;ctx.clearRect(0,0,state.width,state.height);const w=state.width,h=state.height;
 const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#f0f0e7');bg.addColorStop(1,'#e1e6db');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 for(let n=-3;n<=3;n+=.5){segment(project(n,-3),project(n,3),n===0?'#c1cabc':'#d3dacd',n===0?1.25:.7);segment(project(-3,n),project(3,n),n===0?'#c1cabc':'#d3dacd',n===0?1.25:.7);}
 const origin=project(0,0);dot(origin,2.2,'#7f8d7b');textAt('0', {x:origin.x+8,y:origin.y+16},'#81907d');textAt('+X',project(2.85,0),'#7f8d7b',11);textAt('+Y',project(0,2.85),'#7f8d7b',11);
 const t=state.target,r=state.robot;
 // Preview path is shown dashed so it is not mistaken for a measured rollout.
 segment(project(r.x,r.y,.012),project(t.x,t.y,.012),'#6983a487',1.4,[5,6]);
 ring(t.x,t.y,0,.29,blue,1.5);ring(t.x,t.y,0,.37,'#48709b55',1,true);
 const angle=t.yaw*Math.PI/180;segment(project(t.x,t.y,.01),project(t.x+.48*Math.cos(angle),t.y+.48*Math.sin(angle),.01),blue,2);
 const tip=project(t.x+.48*Math.cos(angle),t.y+.48*Math.sin(angle),.01);dot(tip,3,blue);
 segment(project(t.x,t.y),project(t.x,t.y,t.h),'#48709b65',1,[3,4]);dot(project(t.x,t.y,t.h),4,blue);
 ctx.globalAlpha=.52;body(t,true,0);ctx.globalAlpha=1;
 const shadow=project(r.x,r.y);ctx.beginPath();ctx.ellipse(shadow.x,shadow.y+4,state.scale*.28,state.scale*.11,.05,0,Math.PI*2);ctx.fillStyle='#23382e18';ctx.fill();
 body(r,false,state.animation?Math.sin(performance.now()/135)*.8:0);
 const label=project(t.x,t.y,t.h+.81);textAt('TARGET',label,blue,11,'center');textAt(`${t.x.toFixed(1)}, ${t.y.toFixed(1)} m`,{x:label.x,y:label.y+17},'#687d91',11,'center');
 if(state.hover){ring(state.hover.x,state.hover.y,.01,.12,'#48709b88',1);}
}
function readTarget(){ const x=Number(fields.x.value),y=Number(fields.y.value); if(Number.isFinite(x)&&Number.isFinite(y)&&fields.x.value!==''&&fields.y.value!=='') state.target={x:Math.max(-2.5,Math.min(2.5,x)),y:Math.max(-2.5,Math.min(2.5,y)),yaw:Number(fields.yaw.value),h:Number(fields.h.value)};$('#heading-output').textContent=`${fields.yaw.value}°`;$('#height-output').textContent=`${Number(fields.h.value).toFixed(2)} m`;draw(); }
$('#target-form').addEventListener('input',()=>{state.animation=null;readTarget();$('#scene-status').textContent='Target updated · preview when ready';});
$$('[data-mode]').forEach(button=>button.addEventListener('click',()=>{state.mode=button.dataset.mode;$$('[data-mode]').forEach(b=>{const active=b===button;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',active);});$('#wrist-controls').hidden=state.mode!=='wrists';$('#scene-status').textContent=state.mode==='wrists'?'Pelvis and wrist targets · geometry preview':'Pelvis target · geometry preview';draw();}));
function pointFromEvent(event){const rect=canvas.getBoundingClientRect();const point=unproject(event.clientX-rect.left,event.clientY-rect.top);return Math.abs(point.x)<=2.5&&Math.abs(point.y)<=2.5?point:null;}
canvas.addEventListener('pointermove',event=>{state.hover=pointFromEvent(event);draw();});canvas.addEventListener('pointerleave',()=>{state.hover=null;draw();});
canvas.addEventListener('click',event=>{const point=pointFromEvent(event);if(!point)return;state.animation=null;fields.x.value=(Math.round(point.x*10)/10).toFixed(1);fields.y.value=(Math.round(point.y*10)/10).toFixed(1);readTarget();$('#scene-status').textContent='Destination selected · preview when ready';});
let raf=0;
$('#target-form').addEventListener('submit',event=>{event.preventDefault();readTarget();cancelAnimationFrame(raf);const start={...state.robot},target={...state.target};const deltaYaw=((target.yaw-start.yaw+540)%360)-180;const duration=reducedMotion?0:Math.max(1200,Math.hypot(target.x-start.x,target.y-start.y)*900);state.animation={start:performance.now(),duration,from:start,to:target};$('#scene-status').textContent='Illustrative motion · no policy inference';function step(now){if(!state.animation)return;const progress=duration?Math.min((now-state.animation.start)/duration,1):1;const ease=progress*progress*(3-2*progress);state.robot={x:start.x+(target.x-start.x)*ease,y:start.y+(target.y-start.y)*ease,yaw:start.yaw+deltaYaw*ease,h:start.h+(target.h-start.h)*ease};if(progress<1){draw();raf=requestAnimationFrame(step);}else{state.animation=null;state.robot={...target};draw();$('#scene-status').textContent='Preview complete · target geometry only';}}raf=requestAnimationFrame(step);});
$('#target-form').addEventListener('reset',()=>{cancelAnimationFrame(raf);state.animation=null;state.robot={x:-.9,y:-.7,yaw:0,h:.78};setTimeout(()=>{readTarget();$('#scene-status').textContent='Choose a target on the floor';},0);});
// Pause decorative video when it is outside the viewport; preserve user pauses.
let userPaused=false;$('#hero-pause').addEventListener('click',()=>{userPaused=hero.paused;});
new IntersectionObserver(entries=>entries.forEach(entry=>{if(!entry.isIntersecting)hero.pause();else if(!reducedMotion&&!userPaused)hero.play().catch(()=>{});}),{threshold:.05}).observe(hero);
readTarget();

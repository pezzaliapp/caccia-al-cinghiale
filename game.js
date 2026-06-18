const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const ui = {
  level: document.getElementById('level'), hp: document.getElementById('hp'), ammo: document.getElementById('ammo'),
  kills: document.getElementById('kills'), target: document.getElementById('target'), msg: document.getElementById('message')
};

const keys = {};
let running = false;
let level = 1;
let target = 5;
let carried = 0;
let totalLoaded = 0;
let ammo = 6;
let maxAmmo = 6;
let hp = 100;
let lastShot = 0;
let reloadTimer = 0;
let runBoost = false;
let boars = [];
let bullets = [];
let particles = [];

const hunter = {x:150,y:280,r:18,dir:0,speed:2.6,inv:0};
const jeep = {x:40,y:390,w:120,h:62};

function rand(a,b){return Math.random()*(b-a)+a}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}

function beep(freq=220, duration=.06){
  try{
    const ac = new (window.AudioContext||window.webkitAudioContext)();
    const o = ac.createOscillator(); const g = ac.createGain();
    o.frequency.value=freq; o.type='square'; o.connect(g); g.connect(ac.destination); g.gain.value=.05; o.start();
    setTimeout(()=>{o.stop(); ac.close()}, duration*1000);
  }catch(e){}
}
function vib(ms){ if(navigator.vibrate) navigator.vibrate(ms); }

function spawnBoars(){
  boars = [];
  const count = 3 + level*2;
  for(let i=0;i<count;i++){
    boars.push({
      x: rand(420,900), y: rand(80,460), r: 16+level*2, hp: 25+level*12, maxHp: 25+level*12,
      speed: rand(1.0,1.5)+level*.18, angry: false, dead:false, carried:false, charge:0
    });
  }
}
function resetGame(){
  level=1; target=5; hp=100; ammo=maxAmmo=6; carried=0; totalLoaded=0; bullets=[]; particles=[];
  hunter.x=150; hunter.y=280; hunter.inv=0; spawnBoars(); updateUI(); running=true; ui.msg.style.display='none'; requestAnimationFrame(loop);
}
function nextLevel(){
  level++; target = 4 + level*3; hp = Math.min(100, hp+25); maxAmmo = Math.min(12, 6+level); ammo=maxAmmo; carried=0; totalLoaded=0;
  hunter.x=150; hunter.y=280; spawnBoars(); updateUI();
  showMessage('Livello '+level, 'Nuova zona: i cinghiali sono più rapidi e aggressivi.', 'Continua', ()=>{ui.msg.style.display='none'; running=true; requestAnimationFrame(loop);});
}
function showMessage(title, text, btn, cb){
  running=false;
  ui.msg.innerHTML = `<h1>${title}</h1><p>${text}</p><button id="startBtn">${btn}</button>`;
  ui.msg.style.display='flex';
  document.getElementById('startBtn').onclick=cb;
}
function updateUI(){ui.level.textContent=level;ui.hp.textContent=Math.max(0,Math.round(hp));ui.ammo.textContent=ammo;ui.kills.textContent=totalLoaded;ui.target.textContent=target;}

function shoot(){
  const now=performance.now(); if(now-lastShot<250 || reloadTimer>0 || ammo<=0) return;
  ammo--; lastShot=now; beep(120,.05); vib(25);
  bullets.push({x:hunter.x+Math.cos(hunter.dir)*22,y:hunter.y+Math.sin(hunter.dir)*22,vx:Math.cos(hunter.dir)*9,vy:Math.sin(hunter.dir)*9,life:70});
  updateUI();
}
function reload(){ if(reloadTimer<=0 && ammo<maxAmmo){ reloadTimer=70; beep(440,.04);} }

function update(){
  let sp = hunter.speed*(runBoost?1.65:1); let dx=0,dy=0;
  if(keys.ArrowUp||keys.up) dy-=1; if(keys.ArrowDown||keys.down) dy+=1; if(keys.ArrowLeft||keys.left) dx-=1; if(keys.ArrowRight||keys.right) dx+=1;
  if(dx||dy){ const l=Math.hypot(dx,dy); dx/=l; dy/=l; hunter.x+=dx*sp; hunter.y+=dy*sp; hunter.dir=Math.atan2(dy,dx); }
  hunter.x=clamp(hunter.x,25,935); hunter.y=clamp(hunter.y,45,500); if(hunter.inv>0) hunter.inv--;
  if(reloadTimer>0){ reloadTimer--; if(reloadTimer===0){ ammo=maxAmmo; beep(660,.05); updateUI(); } }

  bullets.forEach(b=>{b.x+=b.vx;b.y+=b.vy;b.life--}); bullets=bullets.filter(b=>b.life>0&&b.x>0&&b.x<960&&b.y>0&&b.y<540);
  boars.forEach(b=>{
    if(b.dead) return;
    const d=dist(b,hunter); if(d<220) b.angry=true;
    let tx=b.angry?hunter.x:jeep.x+300, ty=b.angry?hunter.y:rand(120,420);
    const ang=Math.atan2(ty-b.y,tx-b.x); const charge=d<110?1.8:1;
    b.x+=Math.cos(ang)*b.speed*charge; b.y+=Math.sin(ang)*b.speed*charge;
    if(d<b.r+hunter.r && hunter.inv<=0){ hp-=12+level*4; hunter.inv=55; vib(120); beep(80,.08); updateUI(); if(hp<=0){showMessage('Game Over','Il cinghiale ha avuto la meglio. Premi per riprovare.','Ricomincia',resetGame);} }
  });
  bullets.forEach((bu)=>boars.forEach(b=>{ if(!b.dead && Math.hypot(b.x-bu.x,b.y-bu.y)<b.r+5){ b.hp-=35; bu.life=0; particles.push({x:b.x,y:b.y,life:20}); if(b.hp<=0){b.dead=true; carried++; beep(320,.05);} }}));
  boars.forEach(b=>{ if(b.dead && !b.carried && Math.hypot(b.x-hunter.x,b.y-hunter.y)<38){ b.carried=true; carried=Math.max(0,carried-1); totalLoaded++; b.x=jeep.x+25+(totalLoaded%4)*22; b.y=jeep.y-12-Math.floor(totalLoaded/4)*14; beep(520,.05); updateUI(); }});
  if(totalLoaded>=target){ if(level>=5) showMessage('Vittoria!','Hai completato tutti i livelli e caricato la jeep. Modalità cacciatore esperto completata.','Gioca ancora',resetGame); else nextLevel(); }
  if(boars.filter(b=>!b.dead).length<2 && totalLoaded<target){ spawnBoars(); }
  particles.forEach(p=>p.life--); particles=particles.filter(p=>p.life>0);
}

function drawTree(x,y){ctx.fillStyle='#623b1e';ctx.fillRect(x-5,y,10,35);ctx.fillStyle='#165d25';ctx.beginPath();ctx.arc(x,y,26,0,Math.PI*2);ctx.fill();}
function draw(){
  ctx.clearRect(0,0,960,540);
  ctx.fillStyle='#5eaa3d';ctx.fillRect(0,0,960,540);
  ctx.fillStyle='#4c8f35'; for(let i=0;i<16;i++) ctx.fillRect((i*83+level*7)%960, (i*57)%540, 55, 8);
  for(let i=0;i<9;i++) drawTree(70+i*105,(i%2?70:455));
  ctx.fillStyle='#5b3a20';ctx.fillRect(0,455,960,85);
  // jeep
  ctx.fillStyle='#263b2a';ctx.fillRect(jeep.x,jeep.y,jeep.w,jeep.h);ctx.fillStyle='#111';ctx.fillRect(jeep.x+12,jeep.y+50,26,26);ctx.fillRect(jeep.x+82,jeep.y+50,26,26);ctx.fillStyle='#9bbcff';ctx.fillRect(jeep.x+55,jeep.y+10,38,24);
  boars.forEach(b=>{
    if(b.dead && b.carried){ ctx.fillStyle='#54311f';ctx.beginPath();ctx.ellipse(b.x,b.y,17,9,0,0,Math.PI*2);ctx.fill(); return; }
    if(b.dead) ctx.globalAlpha=.65;
    ctx.fillStyle=b.dead?'#6d4029':(b.angry?'#3a1d16':'#5b3324');ctx.beginPath();ctx.ellipse(b.x,b.y,b.r*1.4,b.r,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#e7d9b0';ctx.beginPath();ctx.arc(b.x+b.r,b.y-3,4,0,Math.PI*2);ctx.fill();ctx.arc(b.x+b.r,b.y+6,4,0,Math.PI*2);ctx.fill();
    if(!b.dead){ctx.fillStyle='#000';ctx.fillRect(b.x-b.r,b.y-b.r-11,b.r*2,4);ctx.fillStyle='#f44';ctx.fillRect(b.x-b.r,b.y-b.r-11,(b.hp/b.maxHp)*b.r*2,4)}
    ctx.globalAlpha=1;
  });
  // hunter
  ctx.save();ctx.translate(hunter.x,hunter.y);ctx.rotate(hunter.dir); if(hunter.inv%8<4){ctx.fillStyle='#204b9b';ctx.fillRect(-12,-15,24,30);ctx.fillStyle='#ffd0a0';ctx.beginPath();ctx.arc(0,-20,10,0,Math.PI*2);ctx.fill();ctx.fillStyle='#4b2b16';ctx.fillRect(6,-5,36,6);ctx.fillStyle='#222';ctx.fillRect(36,-7,22,3);} ctx.restore();
  bullets.forEach(b=>{ctx.fillStyle='#fff0a0';ctx.beginPath();ctx.arc(b.x,b.y,4,0,Math.PI*2);ctx.fill();});
  particles.forEach(p=>{ctx.fillStyle='rgba(255,220,80,.8)';ctx.beginPath();ctx.arc(p.x,p.y,24-p.life,0,Math.PI*2);ctx.fill();});
  if(reloadTimer>0){ctx.fillStyle='white';ctx.font='24px Arial';ctx.fillText('RICARICA...',400,60)}
}
function loop(){ if(!running) return; update(); draw(); requestAnimationFrame(loop); }

document.getElementById('startBtn').onclick=resetGame;
document.getElementById('shootBtn').onclick=shoot; document.getElementById('reloadBtn').onclick=reload;
document.getElementById('runBtn').ontouchstart=()=>runBoost=true; document.getElementById('runBtn').ontouchend=()=>runBoost=false; document.getElementById('runBtn').onmousedown=()=>runBoost=true; document.getElementById('runBtn').onmouseup=()=>runBoost=false;
document.querySelectorAll('[data-move]').forEach(btn=>{ const m=btn.dataset.move; btn.addEventListener('touchstart',e=>{e.preventDefault();keys[m]=true}); btn.addEventListener('touchend',e=>{e.preventDefault();keys[m]=false}); btn.addEventListener('mousedown',()=>keys[m]=true); btn.addEventListener('mouseup',()=>keys[m]=false); btn.addEventListener('mouseleave',()=>keys[m]=false); });
window.addEventListener('keydown',e=>{keys[e.key]=true;if(e.code==='Space')shoot(); if(e.key==='r')reload(); if(e.key==='Shift')runBoost=true;});
window.addEventListener('keyup',e=>{keys[e.key]=false;if(e.key==='Shift')runBoost=false;});
if('serviceWorker' in navigator){ window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js')); }
draw(); updateUI();

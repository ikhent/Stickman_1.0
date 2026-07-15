/**
 * Shadow vs Light – Game Engine v3
 * v3 adds:
 *   • Sword SWING state with visible sweep arc & trail (triggered by punch key when holding sword)
 *   • Bow/Arrow pickup – drops like sword, gives 3 arrow shots
 *   • Arrow projectile – P1: J key | P2: L key
 */

// ─── Config ───────────────────────────────────────────────────────────────────
const config = {
  gravity: 0.6, jumpForce: -15, baseHP: 100,
  punchDamage: 14, kickDamage: 18, showHitboxes: true,
  canvasWidth: 800, canvasHeight: 400, groundY: 350
};

// ─── Keyboard state ───────────────────────────────────────────────────────────
const keys = {
  KeyA:false, KeyD:false, KeyW:false, KeyS:false, KeyF:false, KeyG:false, KeyH:false, KeyJ:false,
  ArrowLeft:false, ArrowRight:false, ArrowUp:false, ArrowDown:false,
  KeyI:false, KeyO:false, KeyK:false, KeyL:false
};

window.addEventListener('keydown', e => {
  if (e.code in keys) {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
  }
});
window.addEventListener('keyup', e => {
  if (e.code in keys) {
    keys[e.code] = false;
    if (e.code==='KeyW'    && game.p1 && game.p1.vy < -3) game.p1.vy = -3;
    if (e.code==='ArrowUp' && game.p2 && game.p2.vy < -3) game.p2.vy = -3;
  }
});

// ─── Particle system ──────────────────────────────────────────────────────────
class Particle {
  constructor(x,y,vx,vy,color,size,life,type='spark'){
    Object.assign(this,{x,y,vx,vy,color,size,life,maxLife:life,type});
  }
  update(){
    this.x+=this.vx; this.y+=this.vy; this.life--;
    if(this.type==='dust'){this.vy-=0.05;this.vx*=0.95;}
    else this.vy+=0.2;
  }
  draw(ctx){
    const a=this.life/this.maxLife;
    ctx.save(); ctx.globalAlpha=a; ctx.fillStyle=this.color;
    if(this.type==='spark'){ctx.shadowBlur=8;ctx.shadowColor=this.color;}
    ctx.beginPath();
    ctx.arc(this.x,this.y,this.type==='dust'?this.size*(1.5-a):this.size,0,Math.PI*2);
    ctx.fill(); ctx.restore();
  }
}

class ParticleSystem {
  constructor(){this.particles=[];}
  spawnHitSparks(x,y,isBlock=false){
    const color=isBlock?'#3498db':'#e74c3c', cnt=isBlock?8:15;
    for(let i=0;i<cnt;i++){
      const a=Math.random()*Math.PI*2, s=Math.random()*6+3;
      this.particles.push(new Particle(x,y,Math.cos(a)*s,Math.sin(a)*s-(isBlock?1:2),color,Math.random()*3+2,Math.random()*20+10,'spark'));
    }
  }
  spawnDust(x,y,cnt=4){
    for(let i=0;i<cnt;i++)
      this.particles.push(new Particle(x,y,(Math.random()-.5)*3,(Math.random()-.2)*-1.5,'rgba(200,200,200,.22)',Math.random()*8+4,Math.random()*25+15,'dust'));
  }
  spawnPickup(x,y,color='#f1c40f'){
    for(let i=0;i<24;i++){
      const a=Math.random()*Math.PI*2, s=Math.random()*6+2;
      this.particles.push(new Particle(x,y,Math.cos(a)*s,Math.sin(a)*s-3,color,Math.random()*4+2,Math.random()*30+15,'spark'));
    }
  }
  // Sword swing arc trail
  spawnSlashTrail(x,y,dir){
    for(let i=0;i<8;i++){
      const vx=dir*(Math.random()*4+2), vy=(Math.random()-0.8)*3;
      this.particles.push(new Particle(x,y,vx,vy,'rgba(255,230,100,0.9)',Math.random()*3+1,Math.random()*10+5,'spark'));
    }
  }
  update(){
    for(let i=this.particles.length-1;i>=0;i--){
      this.particles[i].update();
      if(this.particles[i].life<=0) this.particles.splice(i,1);
    }
  }
  draw(ctx){this.particles.forEach(p=>p.draw(ctx));}
  clear(){this.particles=[];}
}

// ─── Hadouken projectile ──────────────────────────────────────────────────────
class Hadouken {
  constructor(x,y,dir,ownerId){
    this.x=x; this.y=y; this.vx=dir*9; this.dir=dir;
    this.ownerId=ownerId; this.radius=18; this.alive=true; this.frame=0;
  }
  update(){
    this.x+=this.vx; this.frame++;
    if(this.x<-60||this.x>config.canvasWidth+60) this.alive=false;
  }
  draw(ctx){
    if(!this.alive) return;
    const pulse=Math.sin(this.frame*.3)*4, r=this.radius+pulse;
    ctx.save();
    const g=ctx.createRadialGradient(this.x,this.y,0,this.x,this.y,r*2);
    g.addColorStop(0,'rgba(100,200,255,.9)'); g.addColorStop(.4,'rgba(30,120,255,.7)'); g.addColorStop(1,'rgba(30,50,200,0)');
    ctx.fillStyle=g; ctx.shadowBlur=25; ctx.shadowColor='#3b82f6';
    ctx.beginPath(); ctx.arc(this.x,this.y,r*2,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#e0f7ff';
    ctx.beginPath(); ctx.arc(this.x,this.y,r*.5,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='rgba(150,220,255,.6)'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.ellipse(this.x,this.y,r,r*.4,this.frame*.12,0,Math.PI*2); ctx.stroke();
    ctx.restore();
  }
}

// ─── Arrow projectile ─────────────────────────────────────────────────────────
class Arrow {
  constructor(x,y,dir,ownerId){
    this.x=x; this.y=y; this.vx=dir*13; this.vy=-1; this.dir=dir;
    this.ownerId=ownerId; this.alive=true; this.frame=0;
    this.length=28;
  }
  update(){
    this.x+=this.vx; this.y+=this.vy; this.vy+=0.08; // slight arc
    this.frame++;
    if(this.x<-80||this.x>config.canvasWidth+80||this.y>config.groundY+20) this.alive=false;
  }
  draw(ctx){
    if(!this.alive) return;
    const angle=Math.atan2(this.vy,this.vx);
    ctx.save();
    ctx.translate(this.x,this.y);
    ctx.rotate(angle);
    ctx.shadowBlur=10; ctx.shadowColor='rgba(139,90,43,.8)';
    // Shaft
    ctx.strokeStyle='#8B5E3C'; ctx.lineWidth=3; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(-this.length,0); ctx.lineTo(8,0); ctx.stroke();
    // Arrowhead
    ctx.fillStyle='#c0c0c0'; ctx.shadowColor='rgba(200,200,200,.9)';
    ctx.beginPath(); ctx.moveTo(14,0); ctx.lineTo(5,-5); ctx.lineTo(5,5); ctx.closePath(); ctx.fill();
    // Fletching
    ctx.strokeStyle='rgba(200,50,50,.9)'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(-this.length,0); ctx.lineTo(-this.length+8,-7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-this.length,0); ctx.lineTo(-this.length+8,7); ctx.stroke();
    ctx.restore();
  }
}

// ─── Falling Sword pickup ─────────────────────────────────────────────────────
class FallingSword {
  constructor(){
    this.x=100+Math.random()*(config.canvasWidth-200);
    this.y=-60; this.vy=3+Math.random()*2;
    this.angle=-Math.PI/4; this.landed=false;
    this.restY=config.groundY-22; this.glow=0;
  }
  update(){
    if(!this.landed){
      this.y+=this.vy;
      if(this.y>=this.restY){
        this.y=this.restY; this.landed=true;
        game.particles.spawnDust(this.x,config.groundY,6);
        audio.playBlock();
      }
    }
    this.glow=(Math.sin(Date.now()*.004)+1)*.5;
  }
  draw(ctx){
    ctx.save(); ctx.translate(this.x,this.y); ctx.rotate(this.angle);
    ctx.shadowBlur=20+this.glow*15; ctx.shadowColor=`rgba(255,215,0,${.4+this.glow*.6})`;
    // Blade
    const bg=ctx.createLinearGradient(-4,-35,4,35);
    bg.addColorStop(0,'#f0f0f0'); bg.addColorStop(.5,'#c8c8c8'); bg.addColorStop(1,'#909090');
    ctx.fillStyle=bg; ctx.fillRect(-3,-35,6,52);
    ctx.fillStyle='rgba(255,255,255,.8)'; ctx.fillRect(-1,-35,2,48);
    // Guard
    ctx.fillStyle='#f1c40f'; ctx.fillRect(-10,14,20,5);
    // Handle
    const hg=ctx.createLinearGradient(-3,19,3,35);
    hg.addColorStop(0,'#8B4513'); hg.addColorStop(1,'#5C2D0A');
    ctx.fillStyle=hg; ctx.fillRect(-3,19,6,16);
    // Pommel
    ctx.fillStyle='#f1c40f'; ctx.beginPath(); ctx.arc(0,36,5,0,Math.PI*2); ctx.fill();
    ctx.restore();
    if(this.landed){
      ctx.save(); ctx.font='bold 11px Montserrat,sans-serif'; ctx.textAlign='center';
      ctx.fillStyle=`rgba(255,215,0,${.7+this.glow*.3})`; ctx.shadowBlur=8; ctx.shadowColor='#f1c40f';
      ctx.fillText('⚔ GRAB SWORD!',this.x,this.y-52);
      ctx.restore();
    }
  }
}

// ─── Falling Bow/Arrow pickup ─────────────────────────────────────────────────
class FallingBow {
  constructor(){
    this.x=100+Math.random()*(config.canvasWidth-200);
    this.y=-60; this.vy=3+Math.random()*2;
    this.landed=false; this.restY=config.groundY-24; this.glow=0;
  }
  update(){
    if(!this.landed){
      this.y+=this.vy;
      if(this.y>=this.restY){
        this.y=this.restY; this.landed=true;
        game.particles.spawnDust(this.x,config.groundY,5);
        audio.playBlock();
      }
    }
    this.glow=(Math.sin(Date.now()*.005)+1)*.5;
  }
  draw(ctx){
    ctx.save(); ctx.translate(this.x,this.y);
    ctx.shadowBlur=15+this.glow*12; ctx.shadowColor=`rgba(100,200,100,${.5+this.glow*.5})`;
    // Bow arc
    ctx.strokeStyle='#8B5E3C'; ctx.lineWidth=4; ctx.lineCap='round';
    ctx.beginPath(); ctx.arc(0,0,22,-1.2,1.2); ctx.stroke();
    // Bowstring
    const top={x:Math.cos(-1.2)*22, y:Math.sin(-1.2)*22};
    const bot={x:Math.cos(1.2)*22,  y:Math.sin(1.2)*22};
    ctx.strokeStyle='rgba(220,200,160,.9)'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(top.x,top.y); ctx.lineTo(bot.x,bot.y); ctx.stroke();
    // Arrow nocked on bow
    ctx.strokeStyle='#8B5E3C'; ctx.lineWidth=2.5;
    ctx.beginPath(); ctx.moveTo(-18,0); ctx.lineTo(18,0); ctx.stroke();
    ctx.fillStyle='#c0c0c0'; ctx.beginPath();
    ctx.moveTo(22,0); ctx.lineTo(14,-4); ctx.lineTo(14,4); ctx.closePath(); ctx.fill();
    ctx.restore();
    if(this.landed){
      ctx.save(); ctx.font='bold 11px Montserrat,sans-serif'; ctx.textAlign='center';
      ctx.fillStyle=`rgba(100,220,100,${.7+this.glow*.3})`; ctx.shadowBlur=8; ctx.shadowColor='#2ecc71';
      ctx.fillText('🏹 GRAB BOW! (×3)',this.x,this.y-52);
      ctx.restore();
    }
  }
}

// ─── Fighter ──────────────────────────────────────────────────────────────────
class Fighter {
  constructor(id,x,color,direction){
    this.id=id; this.x=x; this.y=100; this.vx=0; this.vy=0;
    this.color=color; this.direction=direction;
    this.hp=config.baseHP; this.maxHp=config.baseHP;
    this.state='idle'; this.stateTimer=0; this.attackCooldown=0;
    this.isOnGround=false; this.hasHitThisAttack=false; this.hitSourceType='punch';
    // Sword
    this.hasSword=false; this.swordTimer=0;
    // Bow/arrows
    this.arrowCount=0;
    // Hadouken cooldown (4 s = 240 frames)
    this.hadoukenCooldown=0;
    // Arrow cooldown (0.8 s = 48 frames)
    this.arrowCooldown=0;
    // Sword swing trail storage
    this.swingTrailAngle=0;
  }

  // ── Joints ─────────────────────────────────────────────────────────────────
  getJoints(){
    const f=this.stateTimer, dir=this.direction;
    let pelvisX=this.x,  pelvisY=this.y-40;
    let neckX=this.x,    neckY=this.y-75;
    let headX=this.x,    headY=this.y-90;
    let shX=neckX,       shY=neckY+3;
    let hFX=this.x+dir*15, hFY=this.y-60;
    let hBX=this.x-dir*15, hBY=this.y-60;
    let kFX=this.x+dir*8, kFY=this.y-20, fFX=this.x+dir*12, fFY=this.y;
    let kBX=this.x-dir*8, kBY=this.y-20, fBX=this.x-dir*12, fBY=this.y;

    if(this.state==='idle'){
      const bob=Math.sin(f*.15)*2.5;
      headY+=bob; neckY+=bob; pelvisY+=bob*.5; shY+=bob;
      hFX=this.x+dir*10; hFY=this.y-52+bob;
      hBX=this.x-dir*10; hBY=this.y-48+bob;
      kFX=this.x+dir*6; kFY=this.y-18+bob*.2; fFX=this.x+dir*10; fFY=this.y;
      kBX=this.x-dir*8; kBY=this.y-18+bob*.2; fBX=this.x-dir*12; fBY=this.y;

    } else if(this.state==='walk'){
      const wc=f*.22, bob=Math.abs(Math.sin(wc))*-3;
      headY+=bob; neckY+=bob; pelvisY+=bob*.7; shY+=bob;
      const fa=Math.sin(wc), ba=-Math.sin(wc);
      fFX=this.x+dir*10+fa*16; fFY=this.y+Math.max(0,-Math.cos(wc)*7);
      kFX=(pelvisX+fFX)/2+dir*4; kFY=(pelvisY+fFY)/2+5;
      fBX=this.x-dir*10+ba*16; fBY=this.y+Math.max(0,Math.cos(wc)*7);
      kBX=(pelvisX+fBX)/2-dir*4; kBY=(pelvisY+fBY)/2+5;
      hFX=this.x+dir*8-fa*12; hFY=this.y-50+bob;
      hBX=this.x-dir*8-ba*12; hBY=this.y-50+bob;

    } else if(this.state==='jump'){
      pelvisY+=2; neckY+=1; headY+=1; shY+=1;
      hFX=this.x+dir*10; hFY=this.y-68;
      hBX=this.x-dir*8;  hBY=this.y-62;
      kFX=this.x+dir*14; kFY=this.y-32; fFX=this.x+dir*10; fFY=this.y-12;
      kBX=this.x-dir*10; kBY=this.y-32; fBX=this.x-dir*6;  fBY=this.y-12;

    } else if(this.state==='punch'){
      const ext=Math.sin((f/10)*Math.PI);
      neckX+=dir*4*ext; headX+=dir*5*ext; pelvisX+=dir*2*ext; shX=neckX;
      hFX=shX+dir*(12+ext*38); hFY=shY-6;
      hBX=this.x-dir*8; hBY=this.y-56;
      kFX=this.x+dir*14; kFY=this.y-15; fFX=this.x+dir*22; fFY=this.y;
      kBX=this.x-dir*12; kBY=this.y-16; fBX=this.x-dir*18; fBY=this.y;

    } else if(this.state==='swordswing'){
      // Big overhead swing arc: 0-24 frames total
      // 0-8: raise arm up (backswing)
      // 8-18: sweep downward-forward (active)
      // 18-24: recover
      const progress = f / 24;
      const swingAngle = progress * Math.PI * 1.4; // 0 → ~252 deg sweep
      // Torso leans forward on downswing
      const leanPhase = Math.sin(progress * Math.PI);
      neckX+=dir*5*leanPhase; headX+=dir*6*leanPhase; pelvisX+=dir*3*leanPhase; shX=neckX;
      // Sword hand swings in arc from above-back to low-front
      const armAngle = -Math.PI*0.9 + swingAngle * 1.1; // top-back to below-front
      const armLen = 42;
      hFX = shX + Math.cos(armAngle) * armLen * dir;
      hFY = shY + Math.sin(armAngle) * armLen + 10;
      // Back hand braces
      hBX=this.x-dir*10; hBY=this.y-52;
      // Wide stance
      kFX=this.x+dir*16; kFY=this.y-12; fFX=this.x+dir*22; fFY=this.y;
      kBX=this.x-dir*14; kBY=this.y-12; fBX=this.x-dir*20; fBY=this.y;

    } else if(this.state==='kick'){
      const ext=Math.sin((f/19)*Math.PI), lean=ext*16;
      neckX-=dir*lean*.7; headX-=dir*lean*.9; shX=neckX;
      hFX=this.x-dir*12; hFY=this.y-52;
      hBX=this.x-dir*20; hBY=this.y-48;
      fFX=pelvisX+dir*(10+ext*48); fFY=pelvisY-ext*28;
      kFX=(pelvisX+fFX)/2+dir*4*(1-ext); kFY=(pelvisY+fFY)/2-4*(1-ext);
      kBX=this.x-dir*8-dir*lean*.1; kBY=this.y-12;
      fBX=this.x-dir*12-dir*lean*.1; fBY=this.y;

    } else if(this.state==='block'){
      pelvisY+=4; neckY+=4; headY+=4; shY+=4;
      hFX=this.x+dir*16; hFY=this.y-68;
      hBX=this.x+dir*12; hBY=this.y-58;
      kFX=this.x+dir*8; kFY=this.y-14; fFX=this.x+dir*14; fFY=this.y;
      kBX=this.x-dir*8; kBY=this.y-14; fBX=this.x-dir*12; fBY=this.y;

    } else if(this.state==='hadouken'){
      const ext=Math.sin((f/20)*Math.PI);
      hFX=this.x+dir*(14+ext*30); hFY=this.y-42;
      hBX=this.x+dir*(8+ext*20);  hBY=this.y-46;
      neckX+=dir*3*ext; headX+=dir*4*ext; shX=neckX;
      kFX=this.x+dir*14; kFY=this.y-10; fFX=this.x+dir*20; fFY=this.y;
      kBX=this.x-dir*10; kBY=this.y-12; fBX=this.x-dir*16; fBY=this.y;

    } else if(this.state==='bowdraw'){
      // Draw bow stance: 0-20 frames
      const t=Math.min(1,f/12);
      // Front arm extends holding bow
      hFX=this.x+dir*(18+t*16); hFY=this.y-62+t*4;
      // Back arm pulls string
      hBX=this.x+dir*(5-t*14); hBY=this.y-62+t*2;
      neckX+=dir*2; shX=neckX;
      kFX=this.x+dir*12; kFY=this.y-14; fFX=this.x+dir*18; fFY=this.y;
      kBX=this.x-dir*10; kBY=this.y-16; fBX=this.x-dir*16; fBY=this.y;

    } else if(this.state==='hit'){
      const rc=Math.max(0,12-f);
      neckX-=dir*rc*1.5; headX-=dir*rc*2.2; pelvisX-=dir*rc*.6; headY-=rc*.3;
      hFX=this.x-dir*8; hFY=this.y-68+rc;
      hBX=this.x-dir*22; hBY=this.y-56-rc;
      kFX=this.x+dir*6; kFY=this.y-18; fFX=this.x+dir*10; fFY=this.y;
      kBX=this.x-dir*12; kBY=this.y-14; fBX=this.x-dir*16; fBY=this.y;

    } else if(this.state==='ko'){
      const t=Math.min(1,f/50);
      pelvisY=this.y-4-(1-t)*36; neckY=this.y-8-(1-t)*67; headY=this.y-8-(1-t)*82;
      pelvisX=this.x-dir*t*18; neckX=this.x-dir*t*38; headX=this.x-dir*t*48;
      shX=neckX; shY=neckY;
      hFX=neckX+dir*14; hFY=this.y-4; hBX=neckX-dir*12; hBY=this.y-4;
      fFX=pelvisX+dir*26; fFY=this.y; kFX=(pelvisX+fFX)/2; kFY=this.y-2;
      fBX=pelvisX+dir*16; fBY=this.y;  kBX=(pelvisX+fBX)/2; kBY=this.y-2;
    }

    return {
      head:{x:headX,y:headY}, neck:{x:neckX,y:neckY}, pelvis:{x:pelvisX,y:pelvisY},
      shoulder:{x:shX,y:shY}, handFront:{x:hFX,y:hFY}, handBack:{x:hBX,y:hBY},
      kneeFront:{x:kFX,y:kFY}, footFront:{x:fFX,y:fFY}, kneeBack:{x:kBX,y:kBY}, footBack:{x:fBX,y:fBY}
    };
  }

  // ── Hitbox ─────────────────────────────────────────────────────────────────
  getHitbox(){
    const j=this.getJoints(), f=this.stateTimer;
    if(this.state==='punch' && f>=2 && f<=4)
      return {x:j.handFront.x,y:j.handFront.y,radius:15,damage:config.punchDamage,knockback:5.5,type:'punch'};
    if(this.state==='swordswing' && f>=8 && f<=18){
      // Hitbox follows the sword tip (extended from hand in swing direction)
      return {x:j.handFront.x,y:j.handFront.y,radius:28,damage:config.punchDamage*2.8,knockback:9,type:'sword'};
    }
    if(this.state==='kick' && f>=6 && f<=9)
      return {x:j.footFront.x,y:j.footFront.y,radius:22,damage:config.kickDamage,knockback:11.5,type:'kick'};
    return null;
  }

  getHurtboxes(){
    if(this.state==='ko') return [];
    const j=this.getJoints();
    return [{x:j.head.x,y:j.head.y,radius:14},{x:j.neck.x,y:j.neck.y,radius:14},{x:j.pelvis.x,y:j.pelvis.y,radius:14}];
  }

  // ── Update ─────────────────────────────────────────────────────────────────
  update(opponent){
    this.stateTimer++;
    if(this.attackCooldown>0) this.attackCooldown--;
    if(this.hadoukenCooldown>0) this.hadoukenCooldown--;
    if(this.arrowCooldown>0) this.arrowCooldown--;
    // Sword timer countdown
    if(this.hasSword){ this.swordTimer--; if(this.swordTimer<=0){this.hasSword=false;this.swordTimer=0;} }

    // — KO —
    if(this.state==='ko'){
      this.vx*=.85; this.vy+=config.gravity; this.y+=this.vy;
      if(this.y>=config.groundY){this.y=config.groundY;this.vy=0;this.isOnGround=true;}
      return;
    }
    // — Hit stun —
    if(this.state==='hit'){
      const dur=this.hitSourceType==='kick'||this.hitSourceType==='sword'?24:13;
      this.vy+=config.gravity; this.x+=this.vx; this.y+=this.vy; this.vx*=.88;
      if(this.y>=config.groundY){const wa=!this.isOnGround;this.y=config.groundY;this.vy=0;this.isOnGround=true;if(wa)game.particles.spawnDust(this.x,this.y,4);}
      if(this.stateTimer>=dur){this.state='idle';this.stateTimer=0;}
      return;
    }
    // — Punch lock —
    if(this.state==='punch'){
      this.vx*=.80; this.x+=this.vx;
      if(this.stateTimer>=10){this.state='idle';this.stateTimer=0;}
      return;
    }
    // — Sword swing lock (24 frames) —
    if(this.state==='swordswing'){
      this.vx*=.82; this.x+=this.vx;
      // Spawn slash trail during active frames
      if(this.stateTimer>=8 && this.stateTimer<=18 && this.stateTimer%2===0){
        const j=this.getJoints();
        game.particles.spawnSlashTrail(j.handFront.x,j.handFront.y,this.direction);
      }
      if(this.stateTimer>=24){this.state='idle';this.stateTimer=0;}
      return;
    }
    // — Kick lock —
    if(this.state==='kick'){
      this.vx*=.75; this.x+=this.vx;
      if(this.stateTimer>=19){this.state='idle';this.stateTimer=0;}
      return;
    }
    // — Hadouken charge —
    if(this.state==='hadouken'){
      this.vx*=.8;
      if(this.stateTimer===12){
        game.hadoukens.push(new Hadouken(this.x+this.direction*30,this.y-45,this.direction,this.id));
        audio.playHadouken();
      }
      if(this.stateTimer>=22){this.state='idle';this.stateTimer=0;}
      return;
    }
    // — Bow draw & release —
    if(this.state==='bowdraw'){
      this.vx*=.8;
      if(this.stateTimer===14){
        // Fire arrow
        const j=this.getJoints();
        game.arrows.push(new Arrow(j.handFront.x,j.handFront.y,this.direction,this.id));
        this.arrowCount--;
        audio.playArrow();
      }
      if(this.stateTimer>=20){this.state='idle';this.stateTimer=0;}
      return;
    }

    // — Controls —
    const isP1=this.id===1;
    const moveLeft  = isP1?keys.KeyA:keys.ArrowLeft;
    const moveRight = isP1?keys.KeyD:keys.ArrowRight;
    const jump      = isP1?keys.KeyW:keys.ArrowUp;
    const block     = isP1?keys.KeyS:keys.ArrowDown;
    const punch     = isP1?keys.KeyF:keys.KeyI;
    const kick      = isP1?keys.KeyG:keys.KeyO;
    const hadouken  = isP1?keys.KeyH:keys.KeyK;
    const fireArrow = isP1?keys.KeyJ:keys.KeyL;

    // Auto-face
    if(opponent&&opponent.state!=='ko'&&this.isOnGround)
      this.direction=opponent.x>=this.x?1:-1;

    // — Action priority: Block > SwordSwing/Punch > Kick > Hadouken > Arrow > Move —
    if(block&&this.isOnGround){
      if(this.state!=='block'){this.state='block';this.stateTimer=0;}
      this.vx*=.8;
    } else if(punch&&this.attackCooldown<=0&&this.isOnGround){
      if(this.hasSword){
        // SWORD SWING instead of regular punch
        this.state='swordswing'; this.stateTimer=0;
        this.hasHitThisAttack=false; this.attackCooldown=30;
        this.vx=this.direction*2;
        audio.playSwordSwing();
      } else {
        this.state='punch'; this.stateTimer=0;
        this.hasHitThisAttack=false; this.attackCooldown=14;
        this.vx=this.direction*3.5;
        audio.playPunch();
      }
    } else if(kick&&this.attackCooldown<=0&&this.isOnGround){
      this.state='kick'; this.stateTimer=0;
      this.hasHitThisAttack=false; this.attackCooldown=32;
      this.vx=this.direction*2;
      audio.playKick();
    } else if(hadouken&&this.hadoukenCooldown<=0&&this.isOnGround){
      this.state='hadouken'; this.stateTimer=0;
      this.hadoukenCooldown=240;
      this.vx=0;
    } else if(fireArrow&&this.arrowCount>0&&this.arrowCooldown<=0&&this.isOnGround){
      this.state='bowdraw'; this.stateTimer=0;
      this.arrowCooldown=48; // 0.8 s between shots
      this.vx=0;
    } else {
      if(this.state==='block'){this.state='idle';this.stateTimer=0;}
      const accel=0.8, maxSpeed=5.5;
      if(moveLeft){
        this.vx=Math.max(-maxSpeed,this.vx-accel);
        if(this.isOnGround&&this.state!=='walk'){this.state='walk';this.stateTimer=0;}
      } else if(moveRight){
        this.vx=Math.min(maxSpeed,this.vx+accel);
        if(this.isOnGround&&this.state!=='walk'){this.state='walk';this.stateTimer=0;}
      } else {
        this.vx*=.82; if(Math.abs(this.vx)<.15)this.vx=0;
        if(this.isOnGround&&this.state!=='idle'){this.state='idle';this.stateTimer=0;}
      }
      if(jump&&this.isOnGround){
        this.vy=config.jumpForce; this.isOnGround=false;
        this.state='jump'; this.stateTimer=0;
        audio.playJump(); game.particles.spawnDust(this.x,this.y,5);
      }
    }

    // Physics
    this.vy+=config.gravity; this.x+=this.vx; this.y+=this.vy;
    if(this.x<30){this.x=30;this.vx=0;}
    if(this.x>config.canvasWidth-30){this.x=config.canvasWidth-30;this.vx=0;}
    if(this.y>=config.groundY){
      const wa=!this.isOnGround;
      this.y=config.groundY;this.vy=0;this.isOnGround=true;
      if(wa)game.particles.spawnDust(this.x,this.y,4);
    } else {
      this.isOnGround=false;
      if(!['punch','swordswing','kick','hit','hadouken','bowdraw'].includes(this.state))this.state='jump';
    }
  }

  takeDamage(damage,knockback,attackDir,attackType){
    if(this.state==='block'&&this.direction*attackDir<0){
      audio.playBlock();
      game.particles.spawnHitSparks(this.x+this.direction*12,this.y-50,true);
      this.vx=attackDir*3.8; return;
    }
    this.hp=Math.max(0,this.hp-damage);
    this.state='hit';this.stateTimer=0;this.hitSourceType=attackType;
    this.vx=attackDir*knockback;
    if(['kick','hadouken','sword'].includes(attackType)){this.vy=-3.8;game.shakeScreen(15,8);}
    else game.shakeScreen(8,4);
    const sparkY=attackType==='punch'?this.y-55:this.y-30;
    game.particles.spawnHitSparks(this.x,sparkY,false);
    audio.playHit();
    if(this.hp<=0){this.state='ko';this.stateTimer=0;this.vy=-5;this.vx=attackDir*3;game.handleKO(this.id);}
  }

  // ── Draw ───────────────────────────────────────────────────────────────────
  draw(ctx){
    const j=this.getJoints();
    ctx.save();
    ctx.lineWidth=5;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.strokeStyle=this.color;ctx.fillStyle=this.color;
    ctx.shadowBlur=10;
    ctx.shadowColor=this.id===1?'rgba(30,39,46,.55)':'rgba(255,255,255,.65)';

    // Head
    ctx.beginPath();ctx.arc(j.head.x,j.head.y,11,0,Math.PI*2);ctx.fill();ctx.stroke();
    // Spine
    ctx.beginPath();ctx.moveTo(j.neck.x,j.neck.y);ctx.lineTo(j.pelvis.x,j.pelvis.y);ctx.stroke();
    // Back leg
    ctx.beginPath();ctx.moveTo(j.pelvis.x,j.pelvis.y);ctx.lineTo(j.kneeBack.x,j.kneeBack.y);ctx.lineTo(j.footBack.x,j.footBack.y);ctx.stroke();
    // Front leg
    ctx.beginPath();ctx.moveTo(j.pelvis.x,j.pelvis.y);ctx.lineTo(j.kneeFront.x,j.kneeFront.y);ctx.lineTo(j.footFront.x,j.footFront.y);ctx.stroke();
    // Back arm
    const ebX=(j.shoulder.x+j.handBack.x)/2-this.direction*3,ebY=(j.shoulder.y+j.handBack.y)/2+3;
    ctx.beginPath();ctx.moveTo(j.shoulder.x,j.shoulder.y);ctx.lineTo(ebX,ebY);ctx.lineTo(j.handBack.x,j.handBack.y);ctx.stroke();
    // Front arm
    const efX=(j.shoulder.x+j.handFront.x)/2+this.direction*3,efY=(j.shoulder.y+j.handFront.y)/2+3;
    ctx.beginPath();ctx.moveTo(j.shoulder.x,j.shoulder.y);ctx.lineTo(efX,efY);ctx.lineTo(j.handFront.x,j.handFront.y);ctx.stroke();
    ctx.restore();

    // ── Sword in hand (idle/walk/jump) OR swing visual ────────────────────
    if(this.hasSword){
      if(this.state==='swordswing'){
        // Draw sword along the swing arc with glowing trail
        const progress=this.stateTimer/24;
        const armAngle=-Math.PI*.9+progress*Math.PI*1.25;
        const sx=j.shoulder.x+Math.cos(armAngle)*42*this.direction;
        const sy=j.shoulder.y+Math.sin(armAngle)*42+10;
        ctx.save();
        ctx.translate(sx,sy);
        const swingRot=armAngle*this.direction+Math.PI/2;
        ctx.rotate(swingRot);
        ctx.shadowBlur=30; ctx.shadowColor='rgba(255,220,80,0.95)';
        // Blade with motion blur color tint
        const activePhase=this.stateTimer>=8&&this.stateTimer<=18;
        const bladeGrad=ctx.createLinearGradient(0,-40,0,12);
        bladeGrad.addColorStop(0,activePhase?'#fffbe0':'#e8e8e8');
        bladeGrad.addColorStop(.5,activePhase?'#ffe080':'#c8c8c8');
        bladeGrad.addColorStop(1,'#909090');
        ctx.fillStyle=bladeGrad; ctx.fillRect(-2.5,-42,5,50);
        ctx.fillStyle='rgba(255,255,255,.85)'; ctx.fillRect(-.5,-42,2,46);
        // Guard
        ctx.fillStyle='#f1c40f'; ctx.fillRect(-9,8,18,4);
        // Grip
        ctx.fillStyle='#8B4513'; ctx.fillRect(-2.5,12,5,12);
        ctx.restore();
        // Arc glow effect behind swing
        if(activePhase){
          ctx.save(); ctx.globalAlpha=.25; ctx.strokeStyle='#ffe080';
          ctx.lineWidth=16; ctx.lineCap='round';
          ctx.shadowBlur=20; ctx.shadowColor='#f1c40f';
          ctx.beginPath();
          const startAngle=-Math.PI*.9+((this.stateTimer-5)/24)*Math.PI*1.25;
          const endAngle=-Math.PI*.9+(this.stateTimer/24)*Math.PI*1.25;
          const arcR=42;
          ctx.arc(j.shoulder.x,j.shoulder.y+10,arcR,startAngle*this.direction,endAngle*this.direction,this.direction<0);
          ctx.stroke(); ctx.restore();
        }
      } else {
        // At-rest: show sword in hand pointing forward
        ctx.save();
        const hx=j.handFront.x, hy=j.handFront.y;
        ctx.translate(hx,hy); ctx.rotate(-Math.PI/4*this.direction);
        ctx.shadowBlur=16; ctx.shadowColor='#f1c40f';
        const bg=ctx.createLinearGradient(-2,-38,2,10);
        bg.addColorStop(0,'#f8f8f8'); bg.addColorStop(.5,'#c8c8c8'); bg.addColorStop(1,'#909090');
        ctx.fillStyle=bg; ctx.fillRect(-2.5,-38,5,46);
        ctx.fillStyle='rgba(255,255,255,.7)'; ctx.fillRect(-.5,-38,2,42);
        ctx.fillStyle='#f1c40f'; ctx.fillRect(-8,8,16,4);
        ctx.fillStyle='#8B4513'; ctx.fillRect(-2.5,12,5,10);
        ctx.restore();
      }

      // Sword timer bar (gold → orange → red)
      const rem=this.swordTimer/1200;
      ctx.save();
      ctx.fillStyle='rgba(0,0,0,.5)'; ctx.fillRect(this.x-26,this.y-112,52,6);
      const bc=rem>.5?'#f1c40f':rem>.25?'#e67e22':'#e74c3c';
      ctx.fillStyle=bc; ctx.shadowBlur=6; ctx.shadowColor=bc;
      ctx.fillRect(this.x-26,this.y-112,52*rem,6);
      ctx.strokeStyle='rgba(255,255,255,.2)';ctx.lineWidth=1;ctx.strokeRect(this.x-26,this.y-112,52,6);
      ctx.restore();
    }

    // ── Bow in hand (when holding arrows) ────────────────────────────────
    if(this.arrowCount>0 && !this.hasSword){
      ctx.save();
      const bx=j.handFront.x, by=j.handFront.y;
      ctx.translate(bx,by); ctx.rotate(-0.2*this.direction);
      ctx.shadowBlur=10; ctx.shadowColor='rgba(100,200,100,.7)';
      ctx.strokeStyle='#8B5E3C'; ctx.lineWidth=3; ctx.lineCap='round';
      ctx.beginPath(); ctx.arc(0,0,16,-1.1,1.1); ctx.stroke();
      const t1={x:Math.cos(-1.1)*16,y:Math.sin(-1.1)*16};
      const t2={x:Math.cos(1.1)*16, y:Math.sin(1.1)*16};
      ctx.strokeStyle='rgba(220,200,160,.9)';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(t1.x,t1.y);ctx.lineTo(t2.x,t2.y);ctx.stroke();
      ctx.restore();
      // Arrow count badge
      ctx.save();
      ctx.font='bold 12px Montserrat,sans-serif';ctx.textAlign='center';
      ctx.fillStyle='#2ecc71';ctx.shadowBlur=6;ctx.shadowColor='#2ecc71';
      ctx.fillText(`🏹 ×${this.arrowCount}`,this.x,this.y-112);
      ctx.restore();
    }

    // ── Hadouken charge glow ──────────────────────────────────────────────
    if(this.state==='hadouken'){
      const t=Math.min(1,this.stateTimer/12);
      ctx.save(); ctx.globalAlpha=t*.85;
      ctx.shadowBlur=22;ctx.shadowColor='#3b82f6';ctx.fillStyle='rgba(100,180,255,.9)';
      ctx.beginPath();ctx.arc(j.handFront.x,j.handFront.y,8+t*7,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.arc(j.handBack.x,j.handBack.y,5+t*4,0,Math.PI*2);ctx.fill();
      ctx.restore();
    }

    // ── Active hitbox debug ───────────────────────────────────────────────
    if(config.showHitboxes){
      const hb=this.getHitbox();
      if(hb){
        ctx.save();ctx.globalAlpha=.28;ctx.fillStyle=this.state==='swordswing'?'#f1c40f':'#ff3838';
        ctx.beginPath();ctx.arc(hb.x,hb.y,hb.radius,0,Math.PI*2);ctx.fill();
        ctx.globalAlpha=.65;ctx.strokeStyle=this.state==='swordswing'?'#f1c40f':'#ff3838';
        ctx.lineWidth=1.5;ctx.stroke();ctx.restore();
      }
    }
  }
}

// ─── Main Game Object ─────────────────────────────────────────────────────────
const game = {
  canvas:null, ctx:null,
  p1:null, p2:null,
  particles:null,
  hadoukens:[], arrows:[],
  fallingSwords:[], fallingBows:[],
  swordSpawnTimer:0, bowSpawnTimer:0,

  p1Wins:0,p2Wins:0,currentRound:1,
  roundTimer:99,timerInterval:null,
  isRoundActive:false,isRoundEnding:false,
  timeScale:1.0,slowMoTimer:0,
  shakeTime:0,shakeIntensity:0,
  p1Combo:0,p2Combo:0,
  p1PopTimeout:null,p2PopTimeout:null,

  init(){
    this.canvas=document.getElementById('game-canvas');
    this.ctx=this.canvas.getContext('2d');
    this.particles=new ParticleSystem();
    this.bindDOMEvents();
    this.syncSettingsFromUI();
    this.showView('main-menu');
  },

  bindDOMEvents(){
    document.getElementById('btn-start').addEventListener('click',()=>{
      audio.init();
      this.p1Wins=0;this.p2Wins=0;this.currentRound=1;
      this.startNewRound();this.showView('game-view');this.startTimer();
    });
    document.getElementById('btn-settings').addEventListener('click',()=>this.showView('settings-menu'));
    document.getElementById('btn-controls').addEventListener('click',()=>this.showView('controls-menu'));
    document.getElementById('btn-settings-back').addEventListener('click',()=>this.showView('main-menu'));
    document.getElementById('btn-controls-back').addEventListener('click',()=>this.showView('main-menu'));
    document.getElementById('btn-pause-menu').addEventListener('click',()=>{
      this.stopTimer();this.isRoundActive=false;this.showView('main-menu');
    });
    document.getElementById('btn-rematch').addEventListener('click',()=>{
      document.getElementById('ko-screen').classList.remove('active');
      this.p1Wins=0;this.p2Wins=0;this.currentRound=1;
      this.startNewRound();this.startTimer();
    });
    document.getElementById('btn-to-menu').addEventListener('click',()=>{
      document.getElementById('ko-screen').classList.remove('active');
      this.showView('main-menu');
    });
    this.setupSlider('slider-gravity','val-gravity',v=>{config.gravity=parseFloat(v);});
    this.setupSlider('slider-jump','val-jump',v=>{config.jumpForce=parseInt(v);});
    this.setupSlider('slider-hp','val-hp',v=>{config.baseHP=parseInt(v);});
    this.setupSlider('slider-punch','val-punch',v=>{config.punchDamage=parseInt(v);});
    this.setupSlider('slider-kick','val-kick',v=>{config.kickDamage=parseInt(v);});
    document.getElementById('toggle-hitbox').addEventListener('change',e=>{config.showHitboxes=e.target.checked;});
  },

  setupSlider(id,valId,cb){
    const sl=document.getElementById(id),lb=document.getElementById(valId);
    sl.addEventListener('input',()=>{lb.textContent=sl.value;cb(sl.value);});
  },

  syncSettingsFromUI(){
    config.gravity=parseFloat(document.getElementById('slider-gravity').value);
    config.jumpForce=parseInt(document.getElementById('slider-jump').value);
    config.baseHP=parseInt(document.getElementById('slider-hp').value);
    config.punchDamage=parseInt(document.getElementById('slider-punch').value);
    config.kickDamage=parseInt(document.getElementById('slider-kick').value);
    config.showHitboxes=document.getElementById('toggle-hitbox').checked;
  },

  showView(id){
    document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
    document.getElementById(id).classList.add('active');
  },

  startNewRound(){
    this.isRoundActive=true;this.isRoundEnding=false;
    this.timeScale=1.0;this.slowMoTimer=0;this.roundTimer=99;
    this.p1Combo=0;this.p2Combo=0;
    this.particles.clear();this.hadoukens=[];this.arrows=[];
    this.fallingSwords=[];this.fallingBows=[];
    this.swordSpawnTimer=300+Math.floor(Math.random()*180); // 5–8 s
    this.bowSpawnTimer =420+Math.floor(Math.random()*180); // 7–10 s

    document.getElementById('round-title').textContent=`ROUND ${this.currentRound}`;
    document.getElementById('game-timer').textContent=this.roundTimer;

    this.p1=new Fighter(1,200,'#1e272e',1);
    this.p2=new Fighter(2,600,'#ffffff',-1);
    this.p1.maxHp=this.p1.hp=config.baseHP;
    this.p2.maxHp=this.p2.hp=config.baseHP;
    this.updateHUD();this.updateRoundsUI();
  },

  startTimer(){
    this.stopTimer();
    this.timerInterval=setInterval(()=>{
      if(this.isRoundActive&&!this.isRoundEnding&&this.roundTimer>0){
        this.roundTimer--;
        document.getElementById('game-timer').textContent=this.roundTimer;
        if(this.roundTimer===0)this.handleTimeout();
      }
    },1000);
  },

  stopTimer(){if(this.timerInterval){clearInterval(this.timerInterval);this.timerInterval=null;}},
  shakeScreen(t,i){this.shakeTime=t;this.shakeIntensity=i;},

  // ── Sword drop management ─────────────────────────────────────────────────
  updateSwords(){
    if(this.swordSpawnTimer>0){
      this.swordSpawnTimer--;
    } else if(this.fallingSwords.length===0&&!this.p1.hasSword&&!this.p2.hasSword){
      this.fallingSwords.push(new FallingSword());
      this.swordSpawnTimer=360+Math.floor(Math.random()*240);
    }
    for(let i=this.fallingSwords.length-1;i>=0;i--){
      const sw=this.fallingSwords[i];
      sw.update();
      if(sw.landed){
        for(const f of [this.p1,this.p2]){
          if(!f.hasSword&&Math.abs(f.x-sw.x)<32&&f.state!=='ko'){
            f.hasSword=true; f.swordTimer=20*60;
            this.fallingSwords.splice(i,1);
            this.particles.spawnPickup(sw.x,sw.y,'#f1c40f');
            audio.playWin(); break;
          }
        }
      }
    }
  },

  // ── Bow drop management ───────────────────────────────────────────────────
  updateBows(){
    if(this.bowSpawnTimer>0){
      this.bowSpawnTimer--;
    } else if(this.fallingBows.length===0&&this.p1.arrowCount===0&&this.p2.arrowCount===0){
      this.fallingBows.push(new FallingBow());
      this.bowSpawnTimer=480+Math.floor(Math.random()*240);
    }
    for(let i=this.fallingBows.length-1;i>=0;i--){
      const bw=this.fallingBows[i];
      bw.update();
      if(bw.landed){
        for(const f of [this.p1,this.p2]){
          if(f.arrowCount===0&&Math.abs(f.x-bw.x)<32&&f.state!=='ko'){
            f.arrowCount=3;
            this.fallingBows.splice(i,1);
            this.particles.spawnPickup(bw.x,bw.y,'#2ecc71');
            audio.playBlock(); break;
          }
        }
      }
    }
  },

  // ── Hadouken & Arrow projectiles ──────────────────────────────────────────
  updateProjectiles(){
    const checkProj=(list,radius,damage,knockback,type)=>{
      for(let i=list.length-1;i>=0;i--){
        const p=list[i];
        p.update();
        if(!p.alive){list.splice(i,1);continue;}
        const target=p.ownerId===1?this.p2:this.p1;
        const ty=target.y-45;
        const dx=p.x-target.x, dy=p.y-ty;
        if(Math.sqrt(dx*dx+dy*dy)<radius+16&&target.state!=='ko'){
          if(target.state==='block'&&target.direction*p.dir<0){
            this.particles.spawnHitSparks(p.x,p.y,true);
            audio.playBlock(); target.vx=p.dir*2;
          } else {
            target.takeDamage(damage,knockback,p.dir,type);
            this.particles.spawnHitSparks(p.x,p.y,false);
            this.shakeScreen(10,6);
          }
          p.alive=false; list.splice(i,1);
        }
      }
    };
    checkProj(this.hadoukens,18,22,8,'hadouken');
    checkProj(this.arrows,   10,18,7,'arrow');
  },

  // ── Melee hitbox checks ───────────────────────────────────────────────────
  processHitboxes(){
    const check=(atk,def)=>{
      const hb=atk.getHitbox();
      if(!hb||atk.hasHitThisAttack)return;
      for(const box of def.getHurtboxes()){
        const dx=hb.x-box.x,dy=hb.y-box.y;
        if(Math.sqrt(dx*dx+dy*dy)<hb.radius+box.radius){
          def.takeDamage(hb.damage,hb.knockback,atk.direction,hb.type);
          atk.hasHitThisAttack=true;
          const pid=atk.id;
          if(pid===1){this.p1Combo++;this.triggerComboPopup(1,this.p1Combo);}
          else{this.p2Combo++;this.triggerComboPopup(2,this.p2Combo);}
          break;
        }
      }
    };
    check(this.p1,this.p2);check(this.p2,this.p1);
  },

  triggerComboPopup(pid,count){
    if(count<2)return;
    const el=document.getElementById(pid===1?'combo-p1':'combo-p2');
    el.textContent=`${count} HIT COMBO!`;el.classList.add('active');
    const key=pid===1?'p1PopTimeout':'p2PopTimeout';
    clearTimeout(this[key]);
    this[key]=setTimeout(()=>el.classList.remove('active'),1200);
  },

  handleKO(defeatedId){
    if(this.isRoundEnding)return;
    this.isRoundEnding=true;this.stopTimer();
    this.timeScale=.2;this.slowMoTimer=60;
    audio.playKO();
    const wid=defeatedId===1?2:1;
    if(wid===1)this.p1Wins++;else this.p2Wins++;
    setTimeout(()=>this.endRoundSeq(wid),1800);
  },

  handleTimeout(){
    if(this.isRoundEnding)return;
    this.isRoundEnding=true;this.stopTimer();
    let wid=0;
    if(this.p1.hp>this.p2.hp){wid=1;this.p1Wins++;}
    else if(this.p2.hp>this.p1.hp){wid=2;this.p2Wins++;}
    else{this.p1Wins++;this.p2Wins++;}
    this.endRoundSeq(wid);
  },

  endRoundSeq(wid){
    this.updateRoundsUI();
    if(this.p1Wins>=2||this.p2Wins>=2){
      this.isRoundActive=false;this.stopTimer();
      const title=document.getElementById('ko-title');
      const label=document.getElementById('winner-text');
      if(this.p1Wins>=2&&this.p2Wins>=2){title.textContent='DRAW!';label.textContent='DOUBLE K.O.!';}
      else{title.textContent='K.O.!';label.textContent=`${this.p1Wins>=2?'SHADOW':'LIGHT'} WINS THE MATCH`;}
      setTimeout(()=>{document.getElementById('ko-screen').classList.add('active');audio.playWin();},500);
    } else {
      this.currentRound++;this.startNewRound();this.startTimer();
    }
  },

  updateHUD(){
    if(!this.p1||!this.p2)return;
    const p1=this.p1.hp/this.p1.maxHp*100,p2=this.p2.hp/this.p2.maxHp*100;
    document.getElementById('p1-health-fill').style.width=`${p1}%`;
    document.getElementById('p1-health-text').textContent=`${this.p1.hp} / ${this.p1.maxHp} HP`;
    document.getElementById('p2-health-fill').style.width=`${p2}%`;
    document.getElementById('p2-health-text').textContent=`${this.p2.hp} / ${this.p2.maxHp} HP`;
    setTimeout(()=>{
      const d1=document.getElementById('p1-health-delayed');
      const d2=document.getElementById('p2-health-delayed');
      if(d1)d1.style.width=`${p1}%`;if(d2)d2.style.width=`${p2}%`;
    },600);
  },

  updateRoundsUI(){
    const d1=document.getElementById('p1-rounds').children;
    const d2=document.getElementById('p2-rounds').children;
    for(let i=0;i<2;i++){d1[i].classList.remove('won');d2[i].classList.remove('won');}
    for(let i=0;i<this.p1Wins&&i<2;i++)d1[i].classList.add('won');
    for(let i=0;i<this.p2Wins&&i<2;i++)d2[i].classList.add('won');
  },

  drawDojoBackground(){
    const ctx=this.ctx;
    ctx.fillStyle='#2c3e50';ctx.fillRect(0,0,config.canvasWidth,config.canvasHeight);
    ctx.save();ctx.globalAlpha=.08;ctx.fillStyle='#e74c3c';
    ctx.beginPath();ctx.arc(config.canvasWidth/2,config.canvasHeight/2-20,110,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.fillStyle='#7f8c8d';ctx.fillRect(0,config.groundY,config.canvasWidth,config.canvasHeight-config.groundY);
    ctx.strokeStyle='#636e72';ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(0,config.groundY);ctx.lineTo(config.canvasWidth,config.groundY);ctx.stroke();
    ctx.save();ctx.strokeStyle='rgba(0,0,0,.08)';ctx.lineWidth=1.5;
    for(let x=80;x<config.canvasWidth;x+=120){ctx.beginPath();ctx.moveTo(x,config.groundY);ctx.lineTo(x-20,config.canvasHeight);ctx.stroke();}
    ctx.restore();
    const cw=24;
    const gl=ctx.createLinearGradient(0,0,cw,0);gl.addColorStop(0,'#2f3542');gl.addColorStop(1,'#57606f');
    const gr=ctx.createLinearGradient(config.canvasWidth-cw,0,config.canvasWidth,0);gr.addColorStop(0,'#57606f');gr.addColorStop(1,'#2f3542');
    ctx.fillStyle=gl;ctx.fillRect(0,0,cw,config.canvasHeight);
    ctx.fillStyle=gr;ctx.fillRect(config.canvasWidth-cw,0,cw,config.canvasHeight);
    ctx.fillStyle='#2f3542';ctx.fillRect(0,0,config.canvasWidth,12);
  },

  drawCanvasHUD(){
    const ctx=this.ctx;
    const drawCooldown=(fighter,label,color)=>{
      if(fighter.hadoukenCooldown<=0)return;
      const pct=1-(fighter.hadoukenCooldown/240);
      const bw=60,bx=fighter.x-bw/2,by=fighter.y+6;
      ctx.save();
      ctx.fillStyle='rgba(0,0,0,.45)';ctx.fillRect(bx,by,bw,5);
      ctx.fillStyle=color;ctx.shadowBlur=6;ctx.shadowColor=color;
      ctx.fillRect(bx,by,bw*pct,5);
      ctx.strokeStyle='rgba(255,255,255,.15)';ctx.lineWidth=1;ctx.strokeRect(bx,by,bw,5);
      ctx.font='bold 9px Montserrat,sans-serif';ctx.textAlign='center';
      ctx.fillStyle='rgba(150,210,255,.85)';ctx.shadowBlur=0;
      ctx.fillText(`${label} CDN`,fighter.x,by+15);
      ctx.restore();
    };
    drawCooldown(this.p1,'H','#3b82f6');
    drawCooldown(this.p2,'K','#3b82f6');
  },

  tick(){
    if(!this.isRoundActive)return;
    if(this.isRoundEnding&&this.slowMoTimer>0){
      this.slowMoTimer--;
      if(this.slowMoTimer<=0)this.timeScale=1.0;
    }
    const runPhysics=this.timeScale===1.0||Math.random()<this.timeScale;
    if(runPhysics){
      this.p1.update(this.p2);this.p2.update(this.p1);
      this.processHitboxes();
      this.updateSwords();this.updateBows();this.updateProjectiles();
      this.particles.update();this.updateHUD();
    }
    this.ctx.save();
    if(this.shakeTime>0){
      this.shakeTime--;
      this.ctx.translate((Math.random()-.5)*this.shakeIntensity,(Math.random()-.5)*this.shakeIntensity);
    }
    this.drawDojoBackground();
    this.fallingSwords.forEach(sw=>sw.draw(this.ctx));
    this.fallingBows.forEach(bw=>bw.draw(this.ctx));
    this.particles.draw(this.ctx);
    this.hadoukens.forEach(h=>h.draw(this.ctx));
    this.arrows.forEach(a=>a.draw(this.ctx));
    this.p1.draw(this.ctx);this.p2.draw(this.ctx);
    this.drawCanvasHUD();
    this.ctx.restore();
  }
};

// ─── Boot ─────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded',()=>{
  game.init();
  const loop=()=>{game.tick();requestAnimationFrame(loop);};
  requestAnimationFrame(loop);
});

/**
 * Shadow vs Light - Core Game Engine
 * Handles physics, skeletal animations, keyboard inputs,
 * collision detection, particles, screen shake, and game state.
 */

// ─── Config (live-editable from Settings view) ──────────────────────────────
const config = {
  gravity: 0.6,
  jumpForce: -15,
  baseHP: 200,
  punchDamage: 8,
  kickDamage: 10,
  showHitboxes: true,
  canvasWidth: 800,
  canvasHeight: 400,
  groundY: 350
};

// ─── Keyboard State ──────────────────────────────────────────────────────────
const keys = {
  KeyA: false, KeyD: false, KeyW: false, KeyS: false, KeyF: false, KeyG: false,
  ArrowLeft: false, ArrowRight: false, ArrowUp: false, ArrowDown: false,
  KeyI: false, KeyO: false
};

window.addEventListener('keydown', (e) => {
  if (e.code in keys) {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code in keys) {
    keys[e.code] = false;
    // Variable jump: release W early → cap upward velocity
    if (e.code === 'KeyW'    && game.p1 && game.p1.vy < -3) game.p1.vy = -3;
    if (e.code === 'ArrowUp' && game.p2 && game.p2.vy < -3) game.p2.vy = -3;
  }
});

// ─── Particle System ─────────────────────────────────────────────────────────
class Particle {
  constructor(x, y, vx, vy, color, size, life, type = 'spark') {
    Object.assign(this, { x, y, vx, vy, color, size, life, maxLife: life, type });
  }
  update() {
    this.x += this.vx; this.y += this.vy; this.life--;
    if (this.type === 'dust') { this.vy -= 0.05; this.vx *= 0.95; }
    else                      { this.vy += 0.2; }
  }
  draw(ctx) {
    const a = this.life / this.maxLife;
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = this.color;
    ctx.beginPath();
    if (this.type === 'spark') { ctx.shadowBlur = 8; ctx.shadowColor = this.color; }
    ctx.arc(this.x, this.y, this.type === 'dust' ? this.size * (1.5 - a) : this.size, 0, Math.PI * 2);
    ctx.fill(); ctx.restore();
  }
}

class ParticleSystem {
  constructor() { this.particles = []; }

  spawnHitSparks(x, y, isBlock = false) {
    const color = isBlock ? '#3498db' : '#e74c3c';
    const count = isBlock ? 8 : 15;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 6 + 3;
      this.particles.push(new Particle(
        x, y, Math.cos(angle)*speed, Math.sin(angle)*speed - (isBlock?1:2),
        color, Math.random()*3+2, Math.random()*20+10, 'spark'
      ));
    }
  }

  spawnDust(x, y, count = 4) {
    for (let i = 0; i < count; i++) {
      this.particles.push(new Particle(
        x, y, (Math.random()-0.5)*3, (Math.random()-0.2)*-1.5,
        'rgba(200,200,200,0.22)', Math.random()*8+4, Math.random()*25+15, 'dust'
      ));
    }
  }

  update() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update();
      if (this.particles[i].life <= 0) this.particles.splice(i, 1);
    }
  }

  draw(ctx) { this.particles.forEach(p => p.draw(ctx)); }
  clear()    { this.particles = []; }
}

// ─── Fighter ─────────────────────────────────────────────────────────────────
class Fighter {
  constructor(id, x, color, direction) {
    this.id        = id;
    this.x         = x;
    this.y         = 100; // drop-in from above
    this.vx        = 0;
    this.vy        = 0;
    this.color     = color;
    this.direction = direction; // 1=right, -1=left

    this.hp              = config.baseHP;
    this.maxHp           = config.baseHP;
    this.state           = 'idle';
    this.stateTimer      = 0;
    this.attackCooldown  = 0;
    this.isOnGround      = false;
    this.hasHitThisAttack = false;
    this.hitSourceType   = 'punch';
  }

  // ── Skeletal joint positions per state ────────────────────────────────────
  getJoints() {
    const f   = this.stateTimer;
    const dir = this.direction;

    let pelvisX = this.x,       pelvisY = this.y - 40;
    let neckX   = this.x,       neckY   = this.y - 75;
    let headX   = this.x,       headY   = this.y - 90;
    let shoulderX = neckX,      shoulderY = neckY + 3;

    let handFX = this.x + dir*15, handFY = this.y - 60;
    let handBX = this.x - dir*15, handBY = this.y - 60;

    let kneeFX = this.x + dir*8,  kneeFY = this.y - 20;
    let footFX = this.x + dir*12, footFY = this.y;
    let kneeBX = this.x - dir*8,  kneeBY = this.y - 20;
    let footBX = this.x - dir*12, footBY = this.y;

    if (this.state === 'idle') {
      const bob = Math.sin(f * 0.15) * 2.5;
      headY += bob; neckY += bob; pelvisY += bob*0.5; shoulderY += bob;
      handFX = this.x + dir*10; handFY = this.y - 52 + bob;
      handBX = this.x - dir*10; handBY = this.y - 48 + bob;
      kneeFX = this.x + dir*6;  kneeFY = this.y - 18 + bob*0.2;
      footFX = this.x + dir*10; footFY = this.y;
      kneeBX = this.x - dir*8;  kneeBY = this.y - 18 + bob*0.2;
      footBX = this.x - dir*12; footBY = this.y;

    } else if (this.state === 'walk') {
      const wc  = f * 0.22;
      const bob = Math.abs(Math.sin(wc)) * -3;
      headY += bob; neckY += bob; pelvisY += bob*0.7; shoulderY += bob;
      const fa = Math.sin(wc), ba = -Math.sin(wc);
      footFX = this.x + dir*10 + fa*16; footFY = this.y + Math.max(0,-Math.cos(wc)*7);
      kneeFX = (pelvisX+footFX)/2 + dir*4; kneeFY = (pelvisY+footFY)/2 + 5;
      footBX = this.x - dir*10 + ba*16; footBY = this.y + Math.max(0,Math.cos(wc)*7);
      kneeBX = (pelvisX+footBX)/2 - dir*4; kneeBY = (pelvisY+footBY)/2 + 5;
      handFX = this.x + dir*8 - fa*12; handFY = this.y - 50 + bob;
      handBX = this.x - dir*8 - ba*12; handBY = this.y - 50 + bob;

    } else if (this.state === 'jump') {
      pelvisY += 2; neckY += 1; headY += 1; shoulderY += 1;
      handFX = this.x + dir*10; handFY = this.y - 68;
      handBX = this.x - dir*8;  handBY = this.y - 62;
      kneeFX = this.x + dir*14; kneeFY = this.y - 32;
      footFX = this.x + dir*10; footFY = this.y - 12;
      kneeBX = this.x - dir*10; kneeBY = this.y - 32;
      footBX = this.x - dir*6;  footBY = this.y - 12;

    } else if (this.state === 'punch') {
      const ext = Math.sin((f/10)*Math.PI);
      neckX += dir*4*ext; headX += dir*5*ext; pelvisX += dir*2*ext; shoulderX = neckX;
      handFX = shoulderX + dir*(12 + ext*38); handFY = shoulderY - 6;
      handBX = this.x - dir*8; handBY = this.y - 56;
      kneeFX = this.x + dir*14; kneeFY = this.y - 15; footFX = this.x + dir*22; footFY = this.y;
      kneeBX = this.x - dir*12; kneeBY = this.y - 16; footBX = this.x - dir*18; footBY = this.y;

    } else if (this.state === 'kick') {
      const ext  = Math.sin((f/19)*Math.PI);
      const lean = ext * 16;
      neckX -= dir*lean*0.7; headX -= dir*lean*0.9; shoulderX = neckX;
      handFX = this.x - dir*12; handFY = this.y - 52;
      handBX = this.x - dir*20; handBY = this.y - 48;
      footFX = pelvisX + dir*(10 + ext*48); footFY = pelvisY - ext*28;
      kneeFX = (pelvisX+footFX)/2 + dir*4*(1-ext); kneeFY = (pelvisY+footFY)/2 - 4*(1-ext);
      kneeBX = this.x - dir*8 - dir*lean*0.1; kneeBY = this.y - 12;
      footBX = this.x - dir*12 - dir*lean*0.1; footBY = this.y;

    } else if (this.state === 'block') {
      pelvisY += 4; neckY += 4; headY += 4; shoulderY += 4;
      handFX = this.x + dir*16; handFY = this.y - 68;
      handBX = this.x + dir*12; handBY = this.y - 58;
      kneeFX = this.x + dir*8; kneeFY = this.y-14; footFX = this.x+dir*14; footFY = this.y;
      kneeBX = this.x - dir*8; kneeBY = this.y-14; footBX = this.x-dir*12; footBY = this.y;

    } else if (this.state === 'hit') {
      const rc = Math.max(0, 12 - f);
      neckX -= dir*rc*1.5; headX -= dir*rc*2.2; pelvisX -= dir*rc*0.6; headY -= rc*0.3;
      handFX = this.x - dir*8; handFY = this.y - 68 + rc;
      handBX = this.x - dir*22; handBY = this.y - 56 - rc;
      kneeFX = this.x+dir*6; kneeFY = this.y-18; footFX = this.x+dir*10; footFY = this.y;
      kneeBX = this.x-dir*12; kneeBY = this.y-14; footBX = this.x-dir*16; footBY = this.y;

    } else if (this.state === 'ko') {
      const t = Math.min(1, f/50);
      pelvisY = this.y - 4 - (1-t)*36; neckY = this.y - 8 - (1-t)*67; headY = this.y - 8 - (1-t)*82;
      pelvisX = this.x - dir*t*18; neckX = this.x - dir*t*38; headX = this.x - dir*t*48;
      shoulderX = neckX; shoulderY = neckY;
      handFX = neckX + dir*14; handFY = this.y - 4;
      handBX = neckX - dir*12; handBY = this.y - 4;
      footFX = pelvisX + dir*26; footFY = this.y;
      kneeFX = (pelvisX+footFX)/2; kneeFY = this.y - 2;
      footBX = pelvisX + dir*16; footBY = this.y;
      kneeBX = (pelvisX+footBX)/2; kneeBY = this.y - 2;
    }

    return {
      head:      { x: headX,     y: headY },
      neck:      { x: neckX,     y: neckY },
      pelvis:    { x: pelvisX,   y: pelvisY },
      shoulder:  { x: shoulderX, y: shoulderY },
      handFront: { x: handFX,    y: handFY },
      handBack:  { x: handBX,    y: handBY },
      kneeFront: { x: kneeFX,    y: kneeFY },
      footFront: { x: footFX,    y: footFY },
      kneeBack:  { x: kneeBX,    y: kneeBY },
      footBack:  { x: footBX,    y: footBY }
    };
  }

  // ── Active attack hitbox (only during active frames) ──────────────────────
  getHitbox() {
    const j = this.getJoints();
    const f = this.stateTimer;
    if (this.state === 'punch' && f >= 2 && f <= 4)
      return { x: j.handFront.x, y: j.handFront.y, radius: 15, damage: config.punchDamage, knockback: 5.5, type: 'punch' };
    if (this.state === 'kick'  && f >= 6 && f <= 9)
      return { x: j.footFront.x, y: j.footFront.y, radius: 22, damage: config.kickDamage, knockback: 11.5, type: 'kick' };
    return null;
  }

  // ── Three hurtbox circles (head / torso / hips) ───────────────────────────
  getHurtboxes() {
    if (this.state === 'ko') return [];
    const j = this.getJoints();
    return [
      { x: j.head.x,   y: j.head.y,   radius: 14 },
      { x: j.neck.x,   y: j.neck.y,   radius: 14 },
      { x: j.pelvis.x, y: j.pelvis.y, radius: 14 }
    ];
  }

  // ── Per-frame logic ───────────────────────────────────────────────────────
  update(opponent) {
    this.stateTimer++;
    if (this.attackCooldown > 0) this.attackCooldown--;

    // ── KO state: just slide / fall until settled ──────────────────────────
    if (this.state === 'ko') {
      this.vx *= 0.85;
      this.vy += config.gravity;
      this.y  += this.vy;
      if (this.y >= config.groundY) { this.y = config.groundY; this.vy = 0; this.isOnGround = true; }
      return;
    }

    // ── Hit-stun state ─────────────────────────────────────────────────────
    if (this.state === 'hit') {
      const dur = this.hitSourceType === 'kick' ? 22 : 13;
      this.vy += config.gravity;
      this.x  += this.vx;
      this.y  += this.vy;
      this.vx *= 0.88;
      if (this.y >= config.groundY) {
        const wasAir = !this.isOnGround;
        this.y = config.groundY; this.vy = 0; this.isOnGround = true;
        if (wasAir) game.particles.spawnDust(this.x, this.y, 4);
      }
      if (this.stateTimer >= dur) { this.state = 'idle'; this.stateTimer = 0; }
      return;
    }

    // ── Attack lock-out durations ──────────────────────────────────────────
    if (this.state === 'punch') {
      this.vx *= 0.80; this.x += this.vx;
      if (this.stateTimer >= 10) { this.state = 'idle'; this.stateTimer = 0; }
      return;
    }
    if (this.state === 'kick') {
      this.vx *= 0.75; this.x += this.vx;
      if (this.stateTimer >= 19) { this.state = 'idle'; this.stateTimer = 0; }
      return;
    }

    // ── Read controls ──────────────────────────────────────────────────────
    const isP1 = this.id === 1;
    const moveLeft  = isP1 ? keys.KeyA      : keys.ArrowLeft;
    const moveRight = isP1 ? keys.KeyD      : keys.ArrowRight;
    const jump      = isP1 ? keys.KeyW      : keys.ArrowUp;
    const block     = isP1 ? keys.KeyS      : keys.ArrowDown;
    const punch     = isP1 ? keys.KeyF      : keys.KeyI;
    const kick      = isP1 ? keys.KeyG      : keys.KeyO;

    // Auto-face opponent
    if (opponent && opponent.state !== 'ko' && this.isOnGround) {
      this.direction = opponent.x >= this.x ? 1 : -1;
    }

    // ── Action priority: Block > Punch > Kick > Move ───────────────────────
    if (block && this.isOnGround) {
      if (this.state !== 'block') { this.state = 'block'; this.stateTimer = 0; }
      this.vx *= 0.8;

    } else if (punch && this.attackCooldown <= 0 && this.isOnGround) {
      this.state = 'punch'; this.stateTimer = 0;
      this.hasHitThisAttack = false;
      this.attackCooldown = 14;
      this.vx = this.direction * 3.5;
      audio.playPunch();

    } else if (kick && this.attackCooldown <= 0 && this.isOnGround) {
      this.state = 'kick'; this.stateTimer = 0;
      this.hasHitThisAttack = false;
      this.attackCooldown = 32;
      this.vx = this.direction * 2;
      audio.playKick();

    } else {
      if (this.state === 'block') { this.state = 'idle'; this.stateTimer = 0; }

      const accel = 0.8, maxSpeed = 5.5;
      if (moveLeft) {
        this.vx = Math.max(-maxSpeed, this.vx - accel);
        if (this.isOnGround && this.state !== 'walk') { this.state = 'walk'; this.stateTimer = 0; }
      } else if (moveRight) {
        this.vx = Math.min(maxSpeed, this.vx + accel);
        if (this.isOnGround && this.state !== 'walk') { this.state = 'walk'; this.stateTimer = 0; }
      } else {
        this.vx *= 0.82;
        if (Math.abs(this.vx) < 0.15) this.vx = 0;
        if (this.isOnGround && this.state !== 'idle') { this.state = 'idle'; this.stateTimer = 0; }
      }

      // Jump (only from ground)
      if (jump && this.isOnGround) {
        this.vy = config.jumpForce;
        this.isOnGround = false;
        this.state = 'jump'; this.stateTimer = 0;
        audio.playJump();
        game.particles.spawnDust(this.x, this.y, 5);
      }
    }

    // ── Physics ────────────────────────────────────────────────────────────
    this.vy += config.gravity;
    this.x  += this.vx;
    this.y  += this.vy;

    // Arena boundaries
    if (this.x < 30)                          { this.x = 30;                    this.vx = 0; }
    if (this.x > config.canvasWidth - 30)     { this.x = config.canvasWidth-30; this.vx = 0; }

    // Ground
    if (this.y >= config.groundY) {
      const wasAir = !this.isOnGround;
      this.y = config.groundY; this.vy = 0; this.isOnGround = true;
      if (wasAir) game.particles.spawnDust(this.x, this.y, 4);
    } else {
      this.isOnGround = false;
      if (this.state !== 'punch' && this.state !== 'kick' && this.state !== 'hit')
        this.state = 'jump';
    }
  }

  // ── Receive a hit ─────────────────────────────────────────────────────────
  takeDamage(damage, knockback, attackDir, attackType) {
    // Successful block: must be in block state AND facing the attacker
    if (this.state === 'block' && (this.direction * attackDir < 0)) {
      audio.playBlock();
      game.particles.spawnHitSparks(this.x + this.direction*12, this.y - 50, true);
      this.vx = attackDir * 3.8;
      return;
    }

    // Take damage
    this.hp = Math.max(0, this.hp - damage);
    this.state = 'hit'; this.stateTimer = 0;
    this.hitSourceType = attackType;
    this.vx = attackDir * knockback;

    if (attackType === 'kick') {
      this.vy = -3.8;
      game.shakeScreen(15, 8);
    } else {
      game.shakeScreen(8, 4);
    }

    const sparkY = attackType === 'punch' ? this.y - 55 : this.y - 30;
    game.particles.spawnHitSparks(this.x, sparkY, false);
    audio.playHit();

    // KO check
    if (this.hp <= 0) {
      this.state = 'ko'; this.stateTimer = 0;
      this.vy = -5; this.vx = attackDir * 3;
      game.handleKO(this.id);
    }
  }

  // ── Render (skeleton) ────────────────────────────────────────────────────
  draw(ctx) {
    const j = this.getJoints();
    ctx.save();
    ctx.lineWidth   = 5;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';
    ctx.strokeStyle = this.color;
    ctx.fillStyle   = this.color;
    ctx.shadowBlur  = 10;
    ctx.shadowColor = this.id === 1
      ? 'rgba(30,39,46,0.55)'
      : 'rgba(255,255,255,0.65)';

    // Head
    ctx.beginPath(); ctx.arc(j.head.x, j.head.y, 11, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    // Spine
    ctx.beginPath(); ctx.moveTo(j.neck.x,j.neck.y); ctx.lineTo(j.pelvis.x,j.pelvis.y); ctx.stroke();
    // Back leg
    ctx.beginPath(); ctx.moveTo(j.pelvis.x,j.pelvis.y); ctx.lineTo(j.kneeBack.x,j.kneeBack.y); ctx.lineTo(j.footBack.x,j.footBack.y); ctx.stroke();
    // Front leg
    ctx.beginPath(); ctx.moveTo(j.pelvis.x,j.pelvis.y); ctx.lineTo(j.kneeFront.x,j.kneeFront.y); ctx.lineTo(j.footFront.x,j.footFront.y); ctx.stroke();
    // Back arm (with elbow)
    const ebX = (j.shoulder.x+j.handBack.x)/2 - this.direction*3;
    const ebY = (j.shoulder.y+j.handBack.y)/2 + 3;
    ctx.beginPath(); ctx.moveTo(j.shoulder.x,j.shoulder.y); ctx.lineTo(ebX,ebY); ctx.lineTo(j.handBack.x,j.handBack.y); ctx.stroke();
    // Front arm (with elbow)
    const efX = (j.shoulder.x+j.handFront.x)/2 + this.direction*3;
    const efY = (j.shoulder.y+j.handFront.y)/2 + 3;
    ctx.beginPath(); ctx.moveTo(j.shoulder.x,j.shoulder.y); ctx.lineTo(efX,efY); ctx.lineTo(j.handFront.x,j.handFront.y); ctx.stroke();
    ctx.restore();

    // Active hitbox debug circle
    if (config.showHitboxes) {
      const hb = this.getHitbox();
      if (hb) {
        ctx.save();
        ctx.globalAlpha = 0.28; ctx.fillStyle = '#ff3838';
        ctx.beginPath(); ctx.arc(hb.x, hb.y, hb.radius, 0, Math.PI*2); ctx.fill();
        ctx.globalAlpha = 0.65; ctx.strokeStyle = '#ff3838'; ctx.lineWidth = 1.5;
        ctx.stroke(); ctx.restore();
      }
    }
  }
}

// ─── Main Game Object ─────────────────────────────────────────────────────────
const game = {
  canvas: null, ctx: null,
  p1: null, p2: null,
  particles: null,

  // Scores / round tracking
  p1Wins: 0, p2Wins: 0, currentRound: 1,
  roundTimer: 99, timerInterval: null,
  isRoundActive: false, isRoundEnding: false,
  timeScale: 1.0, slowMoTimer: 0,

  // Screen shake
  shakeTime: 0, shakeIntensity: 0,

  // Combo counters
  p1Combo: 0, p2Combo: 0,
  p1PopTimeout: null, p2PopTimeout: null,

  // ── Bootstrap ────────────────────────────────────────────────────────────
  init() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx    = this.canvas.getContext('2d');
    this.particles = new ParticleSystem();
    this.bindDOMEvents();
    this.syncSettingsFromUI();
    this.showView('main-menu');
  },

  // ── DOM event wiring ──────────────────────────────────────────────────────
  bindDOMEvents() {
    document.getElementById('btn-start').addEventListener('click', () => {
      audio.init();
      this.p1Wins = 0; this.p2Wins = 0; this.currentRound = 1;
      this.startNewRound();
      this.showView('game-view');
      this.startTimer();
    });
    document.getElementById('btn-settings').addEventListener('click',       () => this.showView('settings-menu'));
    document.getElementById('btn-controls').addEventListener('click',       () => this.showView('controls-menu'));
    document.getElementById('btn-settings-back').addEventListener('click',  () => this.showView('main-menu'));
    document.getElementById('btn-controls-back').addEventListener('click',  () => this.showView('main-menu'));
    document.getElementById('btn-pause-menu').addEventListener('click', () => {
      this.stopTimer(); this.isRoundActive = false; this.showView('main-menu');
    });
    document.getElementById('btn-rematch').addEventListener('click', () => {
      document.getElementById('ko-screen').classList.remove('active');
      this.p1Wins = 0; this.p2Wins = 0; this.currentRound = 1;
      this.startNewRound(); this.startTimer();
    });
    document.getElementById('btn-to-menu').addEventListener('click', () => {
      document.getElementById('ko-screen').classList.remove('active');
      this.showView('main-menu');
    });

    // Settings sliders
    this.setupSlider('slider-gravity', 'val-gravity', v => { config.gravity    = parseFloat(v); });
    this.setupSlider('slider-jump',    'val-jump',    v => { config.jumpForce  = parseInt(v);   });
    this.setupSlider('slider-hp',      'val-hp',      v => { config.baseHP     = parseInt(v);   });
    this.setupSlider('slider-punch',   'val-punch',   v => { config.punchDamage= parseInt(v);   });
    this.setupSlider('slider-kick',    'val-kick',    v => { config.kickDamage = parseInt(v);   });
    document.getElementById('toggle-hitbox').addEventListener('change', e => {
      config.showHitboxes = e.target.checked;
    });
  },

  setupSlider(sliderId, valueId, callback) {
    const slider = document.getElementById(sliderId);
    const label  = document.getElementById(valueId);
    slider.addEventListener('input', () => { label.textContent = slider.value; callback(slider.value); });
  },

  syncSettingsFromUI() {
    config.gravity     = parseFloat(document.getElementById('slider-gravity').value);
    config.jumpForce   = parseInt(document.getElementById('slider-jump').value);
    config.baseHP      = parseInt(document.getElementById('slider-hp').value);
    config.punchDamage = parseInt(document.getElementById('slider-punch').value);
    config.kickDamage  = parseInt(document.getElementById('slider-kick').value);
    config.showHitboxes= document.getElementById('toggle-hitbox').checked;
  },

  showView(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById(viewId).classList.add('active');
  },

  // ── Round management ──────────────────────────────────────────────────────
  startNewRound() {
    this.isRoundActive  = true;
    this.isRoundEnding  = false;
    this.timeScale      = 1.0;
    this.slowMoTimer    = 0;
    this.roundTimer     = 99;
    this.p1Combo        = 0;
    this.p2Combo        = 0;
    this.particles.clear();

    document.getElementById('round-title').textContent = `ROUND ${this.currentRound}`;
    document.getElementById('game-timer').textContent  = this.roundTimer;

    this.p1 = new Fighter(1, 200, '#1e272e', 1);
    this.p2 = new Fighter(2, 600, '#ffffff', -1);
    this.p1.maxHp = this.p1.hp = config.baseHP;
    this.p2.maxHp = this.p2.hp = config.baseHP;

    this.updateHUD();
    this.updateRoundsUI();
  },

  startTimer() {
    this.stopTimer();
    this.timerInterval = setInterval(() => {
      if (this.isRoundActive && !this.isRoundEnding && this.roundTimer > 0) {
        this.roundTimer--;
        document.getElementById('game-timer').textContent = this.roundTimer;
        if (this.roundTimer === 0) this.handleTimeout();
      }
    }, 1000);
  },

  stopTimer() {
    if (this.timerInterval) { clearInterval(this.timerInterval); this.timerInterval = null; }
  },

  // ── Screen shake ──────────────────────────────────────────────────────────
  shakeScreen(time, intensity) {
    this.shakeTime      = time;
    this.shakeIntensity = intensity;
  },

  // ── Hit / collision checks every frame ───────────────────────────────────
  processHitboxes() {
    const check = (attacker, defender) => {
      const hb = attacker.getHitbox();
      if (!hb || attacker.hasHitThisAttack) return;
      for (const box of defender.getHurtboxes()) {
        const dx = hb.x - box.x, dy = hb.y - box.y;
        if (Math.sqrt(dx*dx + dy*dy) < hb.radius + box.radius) {
          defender.takeDamage(hb.damage, hb.knockback, attacker.direction, hb.type);
          attacker.hasHitThisAttack = true;
          const pid = attacker.id;
          if (pid === 1) { this.p1Combo++; this.triggerComboPopup(1, this.p1Combo); }
          else           { this.p2Combo++; this.triggerComboPopup(2, this.p2Combo); }
          break;
        }
      }
    };
    check(this.p1, this.p2);
    check(this.p2, this.p1);
  },

  triggerComboPopup(playerId, count) {
    if (count < 2) return;
    const el = document.getElementById(playerId === 1 ? 'combo-p1' : 'combo-p2');
    el.textContent = `${count} HIT COMBO!`;
    el.classList.add('active');
    const key = playerId === 1 ? 'p1PopTimeout' : 'p2PopTimeout';
    clearTimeout(this[key]);
    this[key] = setTimeout(() => el.classList.remove('active'), 1200);
  },

  // ── KO handling ───────────────────────────────────────────────────────────
  handleKO(defeatedId) {
    if (this.isRoundEnding) return;
    this.isRoundEnding = true;
    this.stopTimer();
    this.timeScale   = 0.2;
    this.slowMoTimer = 60;
    audio.playKO();
    const winnerId = defeatedId === 1 ? 2 : 1;
    if (winnerId === 1) this.p1Wins++; else this.p2Wins++;
    setTimeout(() => this.endRoundSeq(winnerId), 1800);
  },

  handleTimeout() {
    if (this.isRoundEnding) return;
    this.isRoundEnding = true;
    this.stopTimer();
    let winnerId = 0;
    if (this.p1.hp > this.p2.hp)      { winnerId = 1; this.p1Wins++; }
    else if (this.p2.hp > this.p1.hp) { winnerId = 2; this.p2Wins++; }
    else                               { this.p1Wins++; this.p2Wins++; }
    this.endRoundSeq(winnerId);
  },

  endRoundSeq(winnerId) {
    this.updateRoundsUI();
    if (this.p1Wins >= 2 || this.p2Wins >= 2) {
      this.isRoundActive = false;
      this.stopTimer();
      const title  = document.getElementById('ko-title');
      const label  = document.getElementById('winner-text');
      if (this.p1Wins >= 2 && this.p2Wins >= 2) {
        title.textContent = 'DRAW!';
        label.textContent = 'DOUBLE K.O. — NOBODY WINS!';
      } else {
        title.textContent = 'K.O. PATAY SI GAGO!';
        label.textContent = `${this.p1Wins >= 2 ? 'SHADOW' : 'LIGHT'} WINS THE MATCH`;
      }
      setTimeout(() => {
        document.getElementById('ko-screen').classList.add('active');
        audio.playWin();
      }, 500);
    } else {
      this.currentRound++;
      this.startNewRound();
      this.startTimer();
    }
  },

  // ── HUD updates ───────────────────────────────────────────────────────────
  updateHUD() {
    if (!this.p1 || !this.p2) return;
    const pct1 = (this.p1.hp / this.p1.maxHp) * 100;
    const pct2 = (this.p2.hp / this.p2.maxHp) * 100;
    document.getElementById('p1-health-fill').style.width = `${pct1}%`;
    document.getElementById('p1-health-text').textContent = `${this.p1.hp} / ${this.p1.maxHp} HP`;
    document.getElementById('p2-health-fill').style.width = `${pct2}%`;
    document.getElementById('p2-health-text').textContent = `${this.p2.hp} / ${this.p2.maxHp} HP`;
    setTimeout(() => {
      const d1 = document.getElementById('p1-health-delayed');
      const d2 = document.getElementById('p2-health-delayed');
      if (d1) d1.style.width = `${pct1}%`;
      if (d2) d2.style.width = `${pct2}%`;
    }, 600);
  },

  updateRoundsUI() {
    const d1 = document.getElementById('p1-rounds').children;
    const d2 = document.getElementById('p2-rounds').children;
    for (let i = 0; i < 2; i++) { d1[i].classList.remove('won'); d2[i].classList.remove('won'); }
    for (let i = 0; i < this.p1Wins && i < 2; i++) d1[i].classList.add('won');
    for (let i = 0; i < this.p2Wins && i < 2; i++) d2[i].classList.add('won');
  },

  // ── Background / dojo scene ───────────────────────────────────────────────
  drawDojoBackground() {
    const ctx = this.ctx;
    // Sky
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(0, 0, config.canvasWidth, config.canvasHeight);
    // Faint rising-sun circle
    ctx.save(); ctx.globalAlpha = 0.08; ctx.fillStyle = '#e74c3c';
    ctx.beginPath(); ctx.arc(config.canvasWidth/2, config.canvasHeight/2-20, 110, 0, Math.PI*2); ctx.fill(); ctx.restore();
    // Floor slab
    ctx.fillStyle = '#7f8c8d';
    ctx.fillRect(0, config.groundY, config.canvasWidth, config.canvasHeight - config.groundY);
    // Floor edge line
    ctx.strokeStyle = '#636e72'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0,config.groundY); ctx.lineTo(config.canvasWidth,config.groundY); ctx.stroke();
    // Floor tile lines (perspective)
    ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,0.08)'; ctx.lineWidth = 1.5;
    for (let x = 80; x < config.canvasWidth; x += 120) {
      ctx.beginPath(); ctx.moveTo(x,config.groundY); ctx.lineTo(x-20,config.canvasHeight); ctx.stroke();
    }
    ctx.restore();
    // Side pillars
    const cw = 24;
    const gl = ctx.createLinearGradient(0,0,cw,0);
    gl.addColorStop(0,'#2f3542'); gl.addColorStop(1,'#57606f');
    const gr = ctx.createLinearGradient(config.canvasWidth-cw,0,config.canvasWidth,0);
    gr.addColorStop(0,'#57606f'); gr.addColorStop(1,'#2f3542');
    ctx.fillStyle = gl; ctx.fillRect(0,0,cw,config.canvasHeight);
    ctx.fillStyle = gr; ctx.fillRect(config.canvasWidth-cw,0,cw,config.canvasHeight);
    // Top beam
    ctx.fillStyle = '#2f3542'; ctx.fillRect(0,0,config.canvasWidth,12);
  },

  // ── Main tick (called every animation frame) ──────────────────────────────
  tick() {
    if (!this.isRoundActive) return;

    // Slow-motion countdown
    if (this.isRoundEnding && this.slowMoTimer > 0) {
      this.slowMoTimer--;
      if (this.slowMoTimer <= 0) this.timeScale = 1.0;
    }

    // Skip physics update on slow-motion frames (probabilistic)
    const runPhysics = this.timeScale === 1.0 || Math.random() < this.timeScale;
    if (runPhysics) {
      this.p1.update(this.p2);
      this.p2.update(this.p1);
      this.processHitboxes();
      this.particles.update();
      this.updateHUD();
    }

    // Screen shake
    this.ctx.save();
    if (this.shakeTime > 0) {
      this.shakeTime--;
      this.ctx.translate(
        (Math.random()-0.5)*this.shakeIntensity,
        (Math.random()-0.5)*this.shakeIntensity
      );
    }

    this.drawDojoBackground();
    this.particles.draw(this.ctx);
    this.p1.draw(this.ctx);
    this.p2.draw(this.ctx);
    this.ctx.restore();
  }
};

// ─── Bootstrap ───────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  game.init();
  const loop = () => { game.tick(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
});

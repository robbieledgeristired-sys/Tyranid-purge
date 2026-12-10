'use strict';
/* ---------- tuning: change these to make the game easier or harder ---------- */
const FORMS = [
  { key:'m', name:'SPACE MARINE', h:132, clip:30, rate:.26, dmg:10, reload:1.1, gun:.54, need:12 },
  { key:'t', name:'TERMINATOR',   h:152, clip:120, rate:.10, dmg:10, reload:1.3, gun:.43, need:22 },
  { key:'p', name:'PRIMARCH',     h:168, clip:40, rate:.38, dmg:45, reload:1.2, gun:.47, need:0 },
];
const FOE = {
  grunt:  { hp:10,   hit:12 },
  neuro:  { hp:60,   hit:18 },
  gunner: { hp:40,   hit:15 },   /* hit = touching it */
  spit:   { hit:12 },            /* the gunner's green shot */
  lictor: { hp:650,  hit:25 },
  boss:   { hp:1600, hit:34 },
};
const LEVEL_LEN = 12000;
const LEVELS = ['THE FOREST', 'THE WRECKAGE', 'THE BATTLEFIELD', 'THE HIVE'];

/* ---------- setup ---------- */
const H = 540, GY = 428, GRAV = 1800;
const cv = document.getElementById('c'), g = cv.getContext('2d');
const $ = id => document.getElementById(id);
let W = 1100, scale = 1;
function resize(){
  const iw = innerWidth, ih = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  scale = ih / H; W = iw / scale;
  if (W < 860) { W = 860; scale = iw / W; }
  if (W > 1250) { W = 1250; scale = ih / H; }
  const cw = W * scale, ch = H * scale;
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  cv.style.left = (iw - cw) / 2 + 'px'; cv.style.top = (ih - ch) / 2 + 'px';
  cv.width = cw * dpr; cv.height = ch * dpr;
  g.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  g.imageSmoothingEnabled = true;
}
addEventListener('resize', resize); resize();

const NAMES = ['bg1','bg2','bg3','bg4','bolt','boss_dead','boss_attack','boss_walk','castle','ship','ground',
  'grunt_dead','grunt_run','lictor_dead','lictor_run','lictor_stand','neuro_dead','neuro_float','neuro_stand',
  'plat_long','plat_short','upgrade','title','gunner_stand','gunner_fire','gunner_dead','spit'];
for (const f of 'mtp') for (const p of ['stand','run','shoot','jump']) NAMES.push(f + '_' + p);
const IMG = {};
let loaded = 0, failed = false;
for (const n of NAMES) {
  const i = new Image();
  i.onload = () => { if (++loaded === NAMES.length) { $('start').disabled = false; $('start').textContent = 'START GAME'; $('mstart').disabled = false; } };
  i.onerror = () => { failed = true; $('start').textContent = 'Could not load. Please refresh.'; };
  i.src = 'img/' + n + '.webp'; IMG[n] = i;
}
/* horizontal centre of mass of each hero pose, so he doesn't jiggle between poses */
const AX = { m_jump:.44,m_run:.49,m_shoot:.43,m_stand:.44,p_jump:.5,p_run:.52,p_shoot:.44,p_stand:.5,t_jump:.47,t_run:.51,t_shoot:.44,t_stand:.48 };

/* draw an image with its feet at (x, y) */
function sprite(name, x, y, h, o = {}){
  const im = IMG[name], w = h * im.width / im.height, ax = o.ax ?? .5;
  g.save();
  g.translate(x, y);
  if (o.rot) { g.translate(0, -h / 2); g.rotate(o.rot); g.translate(0, h / 2); }
  g.scale(o.flip ? -1 : 1, o.sy || 1);
  if (o.alpha != null) g.globalAlpha = o.alpha;
  if (o.flash) g.filter = 'brightness(1.9)';
  g.drawImage(im, -w * ax, -h, w, h);
  g.restore();
}
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/* ---------- state ---------- */
let state = 'home', S = null;
const keys = { left:false, right:false, fire:false };
let jumpQueued = false, rocketQueued = false;

function makePlatforms(){
  const list = [];
  let x = 900;
  while (x < LEVEL_LEN - 300) {
    const long = Math.random() < .5;
    const w = long ? rand(260, 380) : rand(150, 190);
    const high = Math.random() < .3;
    const y = high ? GY - 205 : GY - rand(95, 120);
    list.push({ x, y, w, long });
    if (high) list.push({ x: x - rand(170, 210), y: GY - 105, w: 150, long:false });
    x += w + rand(240, 520);
  }
  return list;
}

function newLevel(n){
  S = {
    level:n, cam:0, t:0, phase:'intro', phaseT:0,
    plats:makePlatforms(), foes:[], corpses:[], shots:[], fx:[],
    spawnT:1.2, neuroT:7, gunnerT:11, eshots:[], boss:null, lictorDone:false, castle:0, shake:0,
    hero:{ x:200, y:GY, vy:0, form:0, hp:100, ammo:FORMS[0].clip, cool:0, reload:0, jumps:0, ground:true,
           inv:0, kills:0, face:1, moving:false, firing:0, knock:0, dead:0, morph:null },
  };
  keys.left = keys.right = keys.fire = false; jumpQueued = false;
}

function show(id){
  for (const s of ['home','paused','over','credits','gallery','mover','mwin']) $(s).classList.toggle('on', s === id);
  $('pad').classList.toggle('on', !id);
}
function play(n){ $('pad').classList.remove('mis'); newLevel(n); state = 'play'; show(null); }

/* ---------- enemies ---------- */
function spawnGrunt(x){
  S.foes.push({ type:'grunt', x, y:GY, h:rand(80, 92), hp:FOE.grunt.hp, v:rand(95, 165), t:rand(0, 9), flash:0 });
}
function spawnNeuro(){
  S.foes.push({ type:'neuro', x:S.cam + W + 120, y:rand(240, 340), h:205, hp:FOE.neuro.hp, v:rand(55, 80),
                t:rand(0, 6), mode:'float', modeT:rand(2.5, 4.5), flash:0 });
}
function spawnGunner(){
  S.foes.push({ type:'gunner', x:S.cam + W + 100, y:GY, h:162, hp:FOE.gunner.hp, t:0, flash:0,
                stop:rand(.62, .84), cool:rand(.8, 1.6), firing:0 });
}
/* walks on, takes up position, then fires; the shot is low enough to jump over */
function updateGunner(f, dt){
  if (f.x > S.cam + W * f.stop) { f.x -= 110 * dt; return; }
  f.firing -= dt; f.cool -= dt;
  if (f.cool <= 0 && f.x - S.hero.x > 150 && f.x < S.cam + W) {
    f.cool = rand(2.2, 3.2); f.firing = .35;
    S.eshots.push({ x:f.x - f.h * .72, y:f.y - f.h * .31 });
  }
}
function updateSpit(dt){
  const hero = S.hero;
  for (const s of S.eshots) {
    s.x -= 310 * dt;
    if (!hero.dead && hero.inv <= 0 && hit(heroBox(), { x0:s.x - 18, x1:s.x + 18, y0:s.y - 9, y1:s.y + 9 })) {
      hurt(FOE.spit.hit, { type:'spit' }); s.gone = true;
    }
  }
  S.eshots = S.eshots.filter(s => !s.gone && s.x > S.cam - 80);
}
function spawnBig(type){
  const h = type === 'boss' ? 415 : 290;
  S.boss = { type, x:S.cam + W + (type === 'boss' ? 320 : 200), y:GY, h, hp:FOE[type].hp, max:FOE[type].hp,
             mode:'enter', modeT:0, target:0, v:0, flash:0, t:0 };
  S.foes.push(S.boss);
}
/* body boxes are a bit smaller than the art, so near misses feel fair */
function box(f){
  if (f.type === 'grunt') return { x0:f.x - f.h * .6, x1:f.x + f.h * .55, y0:f.y - f.h * .82, y1:f.y };
  if (f.type === 'gunner') return { x0:f.x - 55, x1:f.x + 60, y0:f.y - f.h * .88, y1:f.y };
  if (f.type === 'neuro') return { x0:f.x - 58, x1:f.x + 50, y0:f.y - f.h * .92, y1:f.y - (f.mode === 'land' ? 0 : f.h * .2) };
  if (f.type === 'lictor') return { x0:f.x - 90, x1:f.x + 80, y0:f.y - f.h * .85, y1:f.y };
  return { x0:f.x - 190, x1:f.x + 150, y0:f.y - f.h * .75, y1:f.y };
}
/* how far left a big enemy may come: everything left of this is the safe zone */
const safeLine = f => S.cam + W * (f.type === 'boss' ? .34 : .32) + (f.type === 'boss' ? 190 : 90);

function updateBig(f, dt){
  const min = safeLine(f), max = S.cam + W - (f.type === 'boss' ? 150 : 100);
  const angry = f.hp < f.max * .5 ? 1.2 : 1;
  f.modeT -= dt;
  if (f.mode === 'enter') {
    f.x -= 190 * dt;
    if (f.x <= max) { f.mode = 'wait'; f.modeT = 1; }
  } else if (f.mode === 'wait') {
    if (f.modeT <= 0) {
      const r = Math.random();
      if (r < .5) { f.mode = 'windup'; f.modeT = .55; }
      else { f.mode = 'move'; f.target = rand(min + 60, max); f.v = rand(110, 260) * angry; }
    }
  } else if (f.mode === 'windup') {
    if (f.modeT <= 0) { f.mode = 'attack'; f.target = min; f.v = (f.type === 'boss' ? 470 : 560) * angry; }
  } else {
    const d = f.target - f.x, step = f.v * dt;
    if (Math.abs(d) <= step) {
      f.x = f.target;
      if (f.mode === 'attack') { f.mode = 'move'; f.target = rand(max - 80, max); f.v = rand(170, 260); }
      else { f.mode = 'wait'; f.modeT = rand(.4, 1.1); }
    } else f.x += Math.sign(d) * step;
  }
  if (f.mode !== 'enter') f.x = clamp(f.x, min, max);
}

function updateFoes(dt){
  const hero = S.hero;
  for (const f of S.foes) {
    f.t += dt; f.flash -= dt;
    if (f.type === 'grunt') f.x -= f.v * dt;
    else if (f.type === 'gunner') updateGunner(f, dt);
    else if (f.type === 'neuro') {
      f.modeT -= dt;
      const low = GY - f.h * .2;
      if (f.mode === 'float') {
        f.x -= f.v * dt;
        const goal = 305 + Math.sin(f.t * 1.5) * 85;   /* swoops from top to bottom */
        f.y += clamp(goal - f.y, -150 * dt, 150 * dt);
        if (f.modeT <= 0 && f.x < S.cam + W - 80) f.mode = 'sink';
      } else if (f.mode === 'sink') {
        f.x -= f.v * .5 * dt; f.y += 200 * dt;
        if (f.y >= low) { f.mode = 'land'; f.y = GY; f.modeT = rand(1.2, 2.2); }
      } else if (f.mode === 'land' && f.modeT <= 0) {
        f.mode = 'float'; f.y = low; f.modeT = rand(3, 5);
      }
    } else updateBig(f, dt);

    if (!hero.dead && hero.inv <= 0 && hit(heroBox(), box(f))) hurt(FOE[f.type].hit, f);
  }
  S.foes = S.foes.filter(f => f.hp > 0 && f.x > S.cam - 150);
}

function kill(f){
  const dead = { type:f.type, x:f.x, y:f.y, vy:0 };
  if (f.type === 'neuro' && f.mode !== 'land') dead.y = f.y - f.h * .2;
  S.corpses.push(dead);
  if (f.type !== 'lictor' && f.type !== 'boss') {
    S.hero.kills++;
    const form = FORMS[S.hero.form];
    if (form.need && S.hero.kills >= form.need && !S.hero.morph) S.hero.morph = { t:0, to:S.hero.form + 1 };
  } else {
    S.shake = .8;
    S.boss = null;
    if (f.type === 'lictor') { S.lictorDone = true; S.phase = 'wave2'; S.spawnT = 2.5; S.neuroT = 5; banner('THE LICTOR IS SLAIN!'); }
    else { S.phase = 'exit'; banner('THE HIVE KING HAS FALLEN!'); }
  }
}

/* ---------- hero ---------- */
function heroBox(){
  const h = S.hero, s = FORMS[h.form].h;
  return { x0:h.x - s * .22, x1:h.x + s * .22, y0:h.y - s * .85, y1:h.y - 4 };
}
function setForm(n){
  const h = S.hero;
  h.form = n; h.hp = 100; h.ammo = FORMS[n].clip; h.reload = 0; h.kills = 0;
}
function hurt(amount, from){
  const h = S.hero;
  h.hp -= amount; h.inv = 1.3; S.shake = .25;
  h.knock = from.type === 'lictor' || from.type === 'boss' ? -520 : -180;
  h.vy = -260; h.ground = false;
  if (h.hp > 0) return;
  if (h.form > 0) {
    setForm(h.form - 1); h.inv = 2.5;
    banner('ARMOUR LOST! ' + FORMS[h.form].name);
  } else {
    h.hp = 0; h.dead = .01;
  }
}
function banner(text){ S.fx.push({ kind:'banner', text, t:0 }); }

function updateHero(dt){
  const h = S.hero, form = FORMS[h.form];
  h.inv -= dt; h.cool -= dt; h.firing -= dt;
  const exiting = S.phase === 'exit';
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  h.moving = dir !== 0;
  if (dir) h.face = dir;

  h.x += (dir * 240 + h.knock) * dt;
  h.knock *= Math.pow(.02, dt);

  if (jumpQueued && h.jumps < 2) {
    h.vy = h.jumps === 0 ? -660 : -600; h.jumps++; h.ground = false;
    if (h.jumps === 2) S.fx.push({ kind:'puff', x:h.x, y:h.y, t:0 });
  }
  jumpQueued = false;

  const prevY = h.y;
  h.vy += GRAV * dt; h.y += h.vy * dt;
  let floor = GY;
  for (const p of S.plats) {
    if (h.x > p.x - 12 && h.x < p.x + p.w + 12 && prevY <= p.y + 1 && h.vy >= 0) floor = Math.min(floor, p.y);
  }
  if (h.y >= floor) { h.y = floor; h.vy = 0; h.jumps = 0; h.ground = true; }
  else { h.ground = false; if (h.jumps === 0) h.jumps = 1; }

  /* camera only moves forwards, and holds still during boss fights */
  const locked = S.phase === 'lictor' || S.phase === 'castle' || S.phase === 'boss' || exiting;
  if (!locked && h.x > S.cam + W * .4) S.cam = h.x - W * .4;
  h.x = clamp(h.x, S.cam + 45, exiting ? S.cam + W + 100 : S.cam + W - 90);

  /* shooting */
  if (h.reload > 0) {
    h.reload -= dt;
    if (h.reload <= 0) h.ammo = form.clip;
  }
  if (keys.fire) {
    h.face = 1; h.firing = .18;
    if (h.cool <= 0 && h.reload <= 0 && h.ammo > 0) {
      h.cool = form.rate; h.ammo--;
      const jitter = h.form === 1 ? rand(-7, 7) : 0;
      S.shots.push({ from:h.x, x:h.x + form.h * .38, y:h.y - form.h * form.gun + jitter, dmg:form.dmg, big:h.form === 2 });
      if (h.ammo === 0) h.reload = form.reload;
    }
  }
}

function updateShots(dt){
  for (const s of S.shots) {
    const x0 = s.from ?? s.x;     /* a new shot also hits anything right up against him */
    s.from = undefined;
    s.x += 900 * dt;
    const r = s.big ? 18 : 10;
    const sweep = { x0, x1:s.x + 20, y0:s.y - r, y1:s.y + r };
    let target = null, near = 1e9;
    for (const f of S.foes) {
      if (f.hp <= 0) continue;
      const b = box(f);
      if (b.x0 < S.cam + W && hit(sweep, b) && b.x0 < near) { target = f; near = b.x0; }
    }
    if (target) {
      target.hp -= s.dmg; target.flash = .07; s.gone = true;
      S.fx.push({ kind:'spark', x:Math.max(near + 15, x0), y:s.y, t:0 });
      if (target.hp <= 0) kill(target);
    }
  }
  S.shots = S.shots.filter(s => !s.gone && s.x < S.cam + W + 60);
}

/* ---------- level flow ---------- */
function updateLevel(dt){
  const h = S.hero;
  S.phaseT += dt;
  const progress = S.cam / LEVEL_LEN;
  if (S.phase === 'wave1' || S.phase === 'wave2') {
    const heat = h.form * .35 + progress + (S.phase === 'wave2' ? .3 : 0);
    S.spawnT -= dt;
    if (S.spawnT <= 0 && S.foes.length < 14) {
      const count = 1 + Math.floor(rand(0, 2 + heat * 1.8));
      for (let i = 0; i < count; i++) spawnGrunt(S.cam + W + 60 + i * rand(55, 95));
      S.spawnT = Math.max(1.5, rand(2.3, 3.2) - heat * .5);
    }
    S.neuroT -= dt;
    if (S.neuroT <= 0 && S.foes.filter(f => f.type === 'neuro').length < 1 + (heat > .8)) {
      spawnNeuro();
      S.neuroT = Math.max(3.5, rand(7, 10) - heat * 3);
    }
    S.gunnerT -= dt;
    if (S.gunnerT <= 0 && S.foes.filter(f => f.type === 'gunner').length < 1 + (heat > 1.1)) {
      spawnGunner();
      S.gunnerT = Math.max(6, rand(10, 13) - heat * 2.5);
    }
  }
  if (S.phase === 'wave1' && progress >= .5 && !S.lictorDone) {
    S.phase = 'lictor'; spawnBig('lictor'); banner('A LICTOR APPROACHES!');
  }
  if (S.phase === 'wave2' && S.cam >= LEVEL_LEN) { S.phase = 'castle'; S.phaseT = 0; }
  if (S.phase === 'castle') {
    S.castle = Math.min(1, S.phaseT / 2.5);
    if (S.castle === 1 && S.phaseT > 3) { S.phase = 'boss'; spawnBig('boss'); banner('THE HIVE KING!'); }
  }
  if (S.phase === 'exit' && h.x >= S.cam + W + 60) { S.phase = 'done'; S.phaseT = 0; }
  if (S.phase === 'done' && S.phaseT > 2.6) {
    if (S.level < 3) play(S.level + 1);
    else startCredits();
  }
}

function update(dt){
  S.t += dt; S.shake = Math.max(0, S.shake - dt);
  for (const e of S.fx) e.t += dt;
  S.fx = S.fx.filter(e => e.t < (e.kind === 'banner' ? 2.2 : .25));
  const h = S.hero;

  if (S.phase === 'intro') {            /* drop ship lands, hero steps out */
    S.phaseT += dt;
    if (S.phaseT > 1.6) { h.moving = true; h.face = 1; h.x = Math.min(330, h.x + 130 * dt); }
    if (S.phaseT > 2.8) { S.phase = 'wave1'; S.phaseT = 0; h.moving = false; }
    jumpQueued = false;
    return;
  }
  if (h.morph) {                        /* everything pauses while he transforms */
    const m = h.morph; m.t += dt;
    if (m.t >= .8 && !m.swapped) { m.swapped = true; setForm(m.to); }
    if (m.t >= 1.6) { h.morph = null; h.inv = 1.5; banner(FORMS[h.form].name + '!'); }
    jumpQueued = false;
    return;
  }
  if (h.dead) {
    h.dead += dt;
    if (h.dead > 2) { state = 'over'; show('over'); }
    return;
  }
  if (S.phase !== 'done') updateHero(dt);
  updateShots(dt);
  updateFoes(dt);
  updateSpit(dt);
  for (const c of S.corpses) if (c.y < GY) { c.vy += GRAV * dt; c.y = Math.min(GY, c.y + c.vy * dt); }
  S.corpses = S.corpses.filter(c => c.x > S.cam - 400).slice(-30);
  updateLevel(dt);
}

/* ---------- drawing ---------- */
const CORPSE_W = { grunt:128, neuro:210, gunner:200, lictor:300, boss:530 };

function draw(){
  if (!S) { g.clearRect(0, 0, W, H); return; }
  const h = S.hero, cam = S.cam;
  g.save();
  if (S.shake > 0) g.translate(rand(-5, 5) * Math.min(1, S.shake * 3), rand(-3, 3) * Math.min(1, S.shake * 3));

  /* backdrop pans once across the whole level */
  const bg = IMG['bg' + (S.level + 1)];
  const bh = H + 8, bw = bh * bg.width / bg.height;
  g.drawImage(bg, -clamp(cam / LEVEL_LEN, 0, 1) * Math.max(0, bw - W - 8) - 4, -4, bw, bh);
  g.fillStyle = 'rgba(12,4,24,.22)'; g.fillRect(-10, -10, W + 20, H + 20);

  g.translate(-cam, 0);

  if (S.castle > 0) {
    const ch = 450, cw = ch * IMG.castle.width / IMG.castle.height;
    const ease = 1 - Math.pow(1 - S.castle, 3);
    g.drawImage(IMG.castle, cam + W - ease * (cw - 10), GY + 22 - ch, cw, ch);
  }

  /* floor: every other tile mirrored so the joins are seamless */
  const gim = IMG.ground, tw = 1160, th = tw * gim.height / gim.width, gy = GY - th * .36;
  for (let i = Math.floor((cam - 20) / tw); i * tw < cam + W + 20; i++) {
    g.save();
    if (i & 1) { g.translate((i + 1) * tw, 0); g.scale(-1, 1); } else g.translate(i * tw, 0);
    g.drawImage(gim, -.5, gy, tw + 1, th);
    g.restore();
  }
  g.fillStyle = '#1c0a22'; g.fillRect(cam - 10, gy + th - 6, W + 20, H);

  for (const p of S.plats) {
    if (p.x > cam + W + 40 || p.x + p.w < cam - 40) continue;
    if (S.castle > 0 && p.x > cam + W * .3) continue;
    const im = IMG[p.long ? 'plat_long' : 'plat_short'];
    const w = p.w * 1.08, ph = p.long ? Math.min(82, w * im.height / im.width) : w * im.height / im.width * .85;
    g.drawImage(im, p.x - p.w * .04, p.y - ph * (p.long ? .3 : .35), w, ph);
  }

  if (cam < 750) {                       /* drop ship */
    const k = S.phase === 'intro' ? Math.min(1, S.phaseT / 1.3) : 1;
    sprite('ship', 220, GY + 14 - Math.pow(1 - k, 2) * 520, 225);
  }

  for (const c of S.corpses) {
    const im = IMG[c.type + '_dead'], w = CORPSE_W[c.type];
    sprite(c.type + '_dead', c.x, c.y + 8, w * im.height / im.width, { alpha:.85 });
  }

  const order = [...S.foes].sort((a, b) => (a.type === 'grunt') - (b.type === 'grunt'));
  for (const f of order) {
    const flash = f.flash > 0;
    if (f.type === 'grunt') sprite('grunt_run', f.x, f.y + 4 - Math.abs(Math.sin(f.t * 11)) * 6, f.h, { flash });
    else if (f.type === 'gunner') {
      const firing = f.firing > 0, walking = f.x > S.cam + W * f.stop;
      sprite(firing ? 'gunner_fire' : 'gunner_stand', f.x, f.y + 5 - (walking ? Math.abs(Math.sin(f.t * 10)) * 6 : 0),
             f.h, { flash, ax:firing ? .556 : .533 });
    }
    else if (f.type === 'neuro') {
      if (f.mode === 'land') sprite('neuro_stand', f.x, GY + 8, f.h + 10, { flash });
      else sprite('neuro_float', f.x, f.y, f.h, { flash, ax:.4, rot:Math.sin(f.t * 3) * .05 });
    } else {
      const moving = f.mode === 'move' || f.mode === 'enter' || f.mode === 'attack';
      const name = f.type === 'lictor' ? (moving ? 'lictor_run' : 'lictor_stand')
                 : (f.mode === 'attack' || f.mode === 'windup' ? 'boss_attack' : 'boss_walk');
      const shiver = f.mode === 'windup' ? Math.sin(f.t * 60) * 5 : 0;
      const bob = moving ? Math.abs(Math.sin(f.t * 9)) * 8 : Math.sin(f.t * 2.5) * 2;
      sprite(name, f.x + shiver, f.y + 8 - bob, f.h, { flash });
    }
  }

  for (const s of S.shots) {
    const bh2 = s.big ? 34 : 17;
    g.drawImage(IMG.bolt, s.x - bh2 * 3, s.y - bh2 / 2, bh2 * IMG.bolt.width / IMG.bolt.height, bh2);
  }

  for (const s of S.eshots) {
    const sh = 30, sw = sh * IMG.spit.width / IMG.spit.height;
    g.drawImage(IMG.spit, s.x - sw * .25, s.y - sh / 2, sw, sh);
  }

  /* hero */
  const form = FORMS[h.form];
  let pose = 'stand';
  if (!h.ground && S.phase !== 'intro') pose = 'jump';
  else if (h.firing > 0 && !h.moving) pose = 'shoot';
  else if (h.moving) pose = (h.firing > 0 && Math.sin(S.t * 22) > .3) ? 'shoot' : 'run';
  const poseScale = { m:{ jump:1.1, run:.97 }, t:{ jump:.97, run:.97 }, p:{ jump:.92, run:.95 } }[form.key][pose] || 1;
  const visible = !(S.phase === 'intro' && S.phaseT < 1.6) && S.phase !== 'done';
  if (visible) {
    const blink = h.inv > 0 && !h.dead && Math.sin(S.t * 30) > 0;
    const name = form.key + '_' + pose;
    const bob = pose === 'run' ? Math.abs(Math.sin(S.t * 12)) * 5 : 0;
    sprite(name, h.x, h.y + 5 - bob, form.h * poseScale, {
      ax:AX[name], flip:h.face < 0,
      alpha:h.dead ? Math.max(0, 1 - h.dead / 1.6) : blink ? .4 : 1,
    });
  }
  if (h.morph) {
    const t = h.morph.t, a = t < .3 ? t / .3 : t > 1.25 ? Math.max(0, (1.6 - t) / .35) : 1;
    const mh = 275 * (.85 + .15 * a);
    sprite('upgrade', h.x, h.y + 34, mh, { alpha:a });
  }

  for (const e of S.fx) {
    if (e.kind === 'spark') {
      g.fillStyle = `rgba(255,${200 - e.t * 500},60,${1 - e.t * 4})`;
      g.beginPath(); g.arc(e.x, e.y, 5 + e.t * 60, 0, 7); g.fill();
    } else if (e.kind === 'puff') {
      g.strokeStyle = `rgba(255,255,255,${.8 - e.t * 3})`; g.lineWidth = 4;
      g.beginPath(); g.ellipse(e.x, e.y, 20 + e.t * 130, 6 + e.t * 30, 0, 0, 7); g.stroke();
    }
  }
  g.restore();
  hud();
}

function text(str, x, y, size, color = '#fff', align = 'left'){
  g.font = `${size}px Impact, "Arial Narrow", system-ui, sans-serif`;
  g.textAlign = align; g.textBaseline = 'middle';
  g.lineWidth = size / 6; g.strokeStyle = '#12061c'; g.lineJoin = 'round';
  g.strokeText(str, x, y); g.fillStyle = color; g.fillText(str, x, y);
}
function bar(x, y, w, hh, frac, color){
  g.fillStyle = 'rgba(12,4,22,.8)'; g.fillRect(x - 2, y - 2, w + 4, hh + 4);
  g.fillStyle = color; g.fillRect(x, y, w * clamp(frac, 0, 1), hh);
}

function hud(){
  const h = S.hero, form = FORMS[h.form];
  text(form.name, 24, 24, 27, '#f2c14e');
  bar(24, 43, 240, 17, h.hp / 100, h.hp > 50 ? '#4ed65a' : h.hp > 25 ? '#f2b52e' : '#e8352b');
  if (h.reload > 0) { text('RELOADING', 24, 80, 21, '#ff9a5c'); bar(150, 74, 114, 11, 1 - h.reload / form.reload, '#ff9a5c'); }
  else text('AMMO ' + h.ammo + ' / ' + form.clip, 24, 80, 21);
  if (form.need) { text('NEXT RANK', 24, 108, 19, '#9fd8ff'); bar(150, 102, 114, 11, h.kills / form.need, '#4fb8ff'); }
  else text('MAX RANK', 24, 108, 19, '#9fd8ff');

  text('LEVEL ' + (S.level + 1) + '  ' + LEVELS[S.level], W / 2, 20, 18, '#fff', 'center');
  if (S.boss && S.boss.hp > 0) {
    bar(W / 2 - 170, 36, 340, 13, S.boss.hp / S.boss.max, '#d433b8');
    text(S.boss.type === 'boss' ? 'HIVE KING' : 'LICTOR', W / 2, 64, 16, '#ffb3ee', 'center');
  } else {
    bar(W / 2 - 130, 36, 260, 7, S.cam / LEVEL_LEN, '#f2c14e');
    g.fillStyle = S.lictorDone ? '#777' : '#d433b8'; g.fillRect(W / 2 - 3, 33, 6, 13);
  }

  for (const e of S.fx) if (e.kind === 'banner') {
    g.globalAlpha = Math.min(1, e.t * 5, (2.2 - e.t) * 3);
    text(e.text, W / 2, 135, 40, '#ffdf6b', 'center');
    g.globalAlpha = 1;
  }
  if (S.phase === 'intro') text('LEVEL ' + (S.level + 1) + ': ' + LEVELS[S.level], W / 2, 150, 42, '#ffdf6b', 'center');
  if (S.phase === 'exit' && S.phaseT > 0 && Math.sin(S.t * 6) > -.3) text('ONWARD  ▶', W - 40, 190, 34, '#ffdf6b', 'right');
  if (S.phase === 'done') {
    g.fillStyle = `rgba(8,3,14,${Math.min(.75, S.phaseT)})`; g.fillRect(0, 0, W, H);
    text('LEVEL ' + (S.level + 1) + ' COMPLETE!', W / 2, H / 2, 54, '#ffdf6b', 'center');
  }
}

/* ---------- credits ---------- */
let rollY = 0;
function startCredits(){
  state = 'credits'; show('credits');
  $('again').style.display = 'none';
  rollY = $('creditBox').clientHeight - 40;
  $('roll').style.transform = `translateY(${rollY}px)`;
  setTimeout(() => $('creditBox').classList.add('show'), 50);
}
function updateCredits(dt){
  const stop = $('creditBox').clientHeight - $('roll').offsetHeight - 90;
  rollY = Math.max(stop, rollY - 34 * dt);
  $('roll').style.transform = `translateY(${rollY}px)`;
  if (rollY === stop) $('again').style.display = 'block';
}

/* ---------- main loop ---------- */
const portrait = matchMedia('(orientation:portrait) and (pointer:coarse)');
let last = performance.now();
function frame(now){
  const dt = Math.min(.033, (now - last) / 1000); last = now;
  if (!portrait.matches) {
    if (state === 'play') update(dt);
    else if (state === 'mission') Mission.update(dt);
    else if (state === 'credits') updateCredits(dt);
  }
  if (state === 'credits' || state === 'mwin') Music.play('victory');
  else if (state === 'mission') Music.play('battle');
  else if (state === 'play' && (S.phase === 'lictor' || S.phase === 'castle' || S.phase === 'boss')) Music.play('battle');
  else if (state === 'play' || state === 'home' || state === 'mover') Music.play('march');
  if (state === 'mission' || state === 'mover' || state === 'mwin' || state === 'mpaused') { if (!failed) Mission.draw(); }
  else if (state !== 'home' && state !== 'gallery' && !failed) draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------- input ---------- */
const BTN = { bl:'left', br:'right', bf:'fire', bj:'jump', bk:'rocket' };
const pointers = new Map();
function refresh(){
  const held = new Set(pointers.values());
  for (const id in BTN) {
    const on = held.has(id);
    if (BTN[id] === 'jump') { if (on && !$(id).classList.contains('down')) jumpQueued = true; }
    else if (BTN[id] === 'rocket') { if (on && !$(id).classList.contains('down')) rocketQueued = true; }
    else keys[BTN[id]] = on;
    $(id).classList.toggle('down', on);
  }
}
function under(e){ const el = document.elementFromPoint(e.clientX, e.clientY); return el && BTN[el.id] ? el.id : null; }
$('pad').addEventListener('pointerdown', e => { e.preventDefault(); pointers.set(e.pointerId, under(e)); refresh(); });
addEventListener('pointermove', e => { if (pointers.has(e.pointerId)) { pointers.set(e.pointerId, under(e)); refresh(); } });
for (const ev of ['pointerup','pointercancel']) addEventListener(ev, e => { pointers.delete(e.pointerId); refresh(); });
addEventListener('contextmenu', e => e.preventDefault());

const KEY = { ArrowLeft:'left', a:'left', ArrowRight:'right', d:'right', x:'fire', f:'fire', Enter:'fire' };
addEventListener('keydown', e => {
  if (KEY[e.key]) keys[KEY[e.key]] = true;
  if ((e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') && !e.repeat) jumpQueued = true;
  if ((e.key === 'r' || e.key === 'e' || e.key === 'Shift') && !e.repeat) rocketQueued = true;
});
addEventListener('keyup', e => { if (KEY[e.key]) keys[KEY[e.key]] = false; });

function pause(){ if (state === 'mission') { state = 'mpaused'; pointers.clear(); refresh(); show('paused'); Music.pause(); return; }
  if (state === 'play') { state = 'paused'; pointers.clear(); refresh(); show('paused'); Music.pause(); } }
$('bp').onclick = pause;
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Music.pause(); } });
addEventListener('pointerup', () => { if (state !== 'paused') Music.unlock(); });
addEventListener('keydown', () => { if (state !== 'paused') Music.unlock(); });
function soundLabel(){ $('bs').textContent = Music.muted ? 'MUSIC OFF' : 'MUSIC ON'; }
$('bs').onclick = () => { Music.unlock(); Music.toggle(); soundLabel(); };
soundLabel();
$('resume').onclick = () => { Music.unlock(); state = state === 'mpaused' ? 'mission' : 'play'; show(null); };
const toHome = () => { $('pad').classList.remove('mis'); state = 'home'; show('home'); };
$('quit').onclick = toHome;
$('mquit').onclick = $('mquit2').onclick = toHome;
$('mretry').onclick = $('mretry2').onclick = () => { Music.unlock(); Mission.start(); };
$('mstart').onclick = () => {
  try { document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch (e) {}
  Music.unlock(); Mission.start();
};
$('retry').onclick = () => play(S.level);
$('restart').onclick = () => play(0);
$('again').onclick = () => { $('creditBox').classList.remove('show'); state = 'home'; show('home'); };
$('start').onclick = () => {
  try { document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch (e) {}
  Music.unlock();
  play(0);
};

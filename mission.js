'use strict';
/* SIDE MISSION: the Dreadnought purges the hive. Uses globals from game.js (g, W, H, GY, IMG, text, bar ...). */
window.Mission = (() => {
const A = {"w0":[58,10,189,183,82.7,183],"w1":[308,11,172,183,69.0,183],"w2":[542,12,174,181,73.3,179],"w3":[768,11,182,182,82.7,179],"w4":[1001,15,176,178,82.3,176],"w5":[1236,15,186,179,85.7,179],"w6":[1486,11,174,183,69.0,183],"f0":[61,208,189,175,79.0,173],"f1":[339,210,194,176,78.9,174],"f2":[617,209,216,177,69.0,175],"f3":[902,210,223,175,70.9,173],"f4":[1182,213,224,172,68.9,170],"f5":[1468,211,213,175,71.7,172],"l0":[53,414,175,183,75.3,182],"l1":[249,412,171,183,68.0,181],"l2":[442,404,169,191,64.6,189],"l3":[635,405,171,191,69.7,189],"l4":[828,392,198,205,83.6,204],"l5":[1060,392,220,206,76.3,204],"l6":[1300,404,241,194,76.8,194],"l7":[1544,412,179,186,75.1,186],"e0":[53,837,28,27,14.0,27],"e1":[97,830,33,34,16.5,34],"e2":[148,821,46,46,23.0,46],"e3":[215,812,58,58,29.0,58],"e4":[295,804,70,68,35.0,68],"e5":[386,802,87,70,43.5,70],"e6":[494,796,96,76,48.0,76],"e7":[613,790,89,82,44.5,82],"e8":[724,789,97,83,48.5,83],"rk":[870,815,152,40,76.0,40],"j0":[49,100,280,270,125.3,270],"j1":[408,115,293,255,130.2,253],"j2":[757,84,303,286,137.0,233],"j3":[1088,55,324,315,169.4,204],"j4":[1446,9,344,361,177.7,223],"j5":[1835,1,319,288,151.7,247],"j6":[14,388,315,284,150.4,253],"j7":[351,410,316,274,150.8,255],"j8":[688,429,306,270,146.0,255],"j9":[1003,448,363,253,173.1,221],"j10":[1385,450,391,250,185.4,226],"j11":[1799,439,355,261,161.0,259],"c0":[11,21,415,609,207.5,609],"c1":[442,34,405,596,202.5,596],"c2":[862,41,406,590,203.0,590],"c3":[1282,68,401,567,200.5,567],"c4":[1699,176,465,468,232.5,468],"g0":[13,291,401,65,200.5,65],"g1":[432,232,396,124,198.0,124],"g2":[842,129,407,226,203.5,226],"g3":[1263,58,425,294,212.5,294],"g4":[1697,5,464,346,232.0,346],"g5":[13,398,399,309,199.5,309],"g6":[421,375,398,331,199.0,331],"g7":[826,395,416,311,208.0,311],"g8":[1251,399,435,309,217.5,309],"g9":[1695,420,467,289,233.5,289],"p0":[2,2,537,349,268.5,349],"p1":[546,2,536,349,268.0,349],"p2":[1090,2,535,349,267.5,349],"p3":[1633,2,537,349,268.5,349],"p4":[3,365,537,347,268.5,347],"p5":[547,365,535,347,267.5,347],"p6":[1090,411,536,301,268.0,301],"p7":[1633,487,537,225,268.5,225]};
const assetUrl = p => (typeof ASSETS !== 'undefined' ? ASSETS[p] : p);
const SHEETS = ['dread', 'djump', 'church', 'gnest', 'palace', 'health'], SH = {};
const OF = { w:'dread', f:'dread', l:'dread', e:'dread', r:'dread', j:'djump', c:'church', g:'gnest', p:'palace' };
let loadState = 0;                      /* 0 not started, 1 loading, 2 ready */
function load(done){
  if (loadState === 2) return done();
  if (loadState === 1) return;
  loadState = 1; let n = 0;
  for (const s of SHEETS) {
    const im = new Image();
    im.onload = () => { if (++n === SHEETS.length) { loadState = 2; done(); } };
    im.onerror = () => { loadState = 0; $('mstart').textContent = 'Could not load. Tap to retry'; $('mstart').disabled = false; };
    im.src = assetUrl('img/' + s + '.webp'); SH[s] = im;
  }
}

/* ---------- tuning ---------- */
const SC = 1.15;                              /* size of the Dreadnought */
const SPEED = 160, JV = 700, JG = 1500;       /* walk speed, jump launch speed, jump gravity */
const PALACE_X = 12600, STOP_X = PALACE_X - 380;
const DREAD_HP = 500, GUN_CD = .085, HEAL = 150;
const RETREATS = [3000, 6500, 10500], LICTORS = [2600, 5800, 9300];
const SALVO = [{ at:.22, range:330, T:.95 }, { at:.30, range:540, T:1.15 }, { at:.38, range:750, T:1.35 }];
const MILESTONES = [[50, 'FIFTY KILLS!'], [150, 'THE SWARM IS BREAKING!'], [300, 'MASSACRE!'], [500, 'NOTHING CAN STOP YOU!'], [800, 'THE HIVE RUNS RED!']];
const BLOCKS = [
  { id:'church', x:4400, max:1800, sc:.62, hw:125, h:350, name:'THE CHURCH', intro:'A HIVE-HELD CHURCH BLOCKS THE WAY!', done:'CHURCH DESTROYED! PRESS ON!',
    key:f => f > .8 ? 'c0' : f > .55 ? 'c1' : f > .3 ? 'c2' : f > .12 ? 'c3' : 'c4', ruin:'c4' },
  { id:'gnest', x:8400, max:1500, sc:.8, hw:150, h:240, name:'UNDERGROUND NEST', intro:'THE HIVE ERUPTS FROM THE GROUND!', done:'THE NEST IS BURNING! PRESS ON!',
    key:f => f > .7 ? 'g5' : f > .45 ? 'g6' : f > .2 ? 'g7' : 'g8', ruin:'g9' },
  { id:'palace', x:PALACE_X, max:7000, sc:1, hw:250, h:320, name:'HIVE PALACE', intro:'THE HIVE PALACE! DESTROY IT!', final:true,
    key:f => f > .85 ? 'p0' : f > .7 ? 'p1' : f > .55 ? 'p2' : f > .4 ? 'p3' : f > .28 ? 'p4' : f > .15 ? 'p5' : 'p6', ruin:'p7' },
];
const HEAL_CHANCE = { grunt:.02, neuro:.12, gunner:.3, lictor:1 };

let M = null, D = null;

function fdraw(key, x, y, sc, o = {}){
  const f = A[key]; if (key[0] === 'j') sc *= .644;                /* the jump sheet is drawn bigger: match the walking size */
  const img = SH[OF[key[0]]], ay = (key[0] === 'e' || key === 'rk') ? f[3] / 2 : f[5];
  g.save(); g.translate(x, y);
  if (o.rot) g.rotate(o.rot);
  if (o.alpha != null) g.globalAlpha = o.alpha;
  if (o.bright) g.filter = 'brightness(1.8)';
  g.drawImage(img, f[0], f[1], f[2], f[3], -f[4] * sc, -ay * sc, f[2] * sc, f[3] * sc);
  g.restore();
}

function start(){
  $('pad').classList.add('mis');
  if (loadState !== 2) { $('mstart').textContent = 'Loading…'; $('mstart').disabled = true; }
  load(() => {
    $('mstart').textContent = 'SIDE MISSION'; $('mstart').disabled = false;
    reset(); state = 'mission'; show(null);
  });
}
function reset(){
  D = { x:150, h:0, vh:0, jt:0, land:0, hp:DREAD_HP, fireCd:0, rocketCd:0, rocketT:-1, salvo:0, wasRooted:false, walkT:0, moving:false, hurt:0, calm:0, dead:0 };
  M = { t:0, cam:0, kills:0, foes:[], corpses:[], bullets:[], rockets:[], eshots:[], fx:[], crates:[], crateT:18,
        spawnPause:1.2, t1:.5, t2:7, t3:12, retreats:0, lictors:0, mile:0, shake:0, seen:{},
        blocks:BLOCKS.map(b => ({ ...b, hp:b.max, flash:0, dead:false, grow:0, spawnT:1, boomT:0 })), phase:'play', phaseT:0 };
  keys.left = keys.right = keys.fire = false; jumpQueued = rocketQueued = false;
}

const banner = t => M.fx.push({ kind:'banner', text:t, t:0 });
const floater = (x, y, str, col) => M.fx.push({ kind:'text', x, y, str, col, t:0 });
const camMax = () => PALACE_X + 300 - W;
const palace = () => M.blocks[2];
const active = b => !b.dead && (b.id !== 'gnest' || b.grow >= 3);
const bbox = b => ({ x0:b.x - b.hw, x1:b.x + b.hw, y0:GY - b.h, y1:GY });
const dreadBox = () => ({ x0:D.x - 75, x1:D.x + 80, y0:GY - D.h - 200, y1:GY - D.h });
const clawBox = () => ({ x0:D.x + 60, x1:D.x + 165, y0:GY - D.h - 165, y1:GY - D.h });
const rooted = () => M.rockets.length > 0 || D.rocketT >= 0;

/* ---------- foes ---------- */
function box(f){
  if (f.type === 'grunt') return { x0:f.x - 34, x1:f.x + 34, y0:f.y - 82, y1:f.y };
  if (f.type === 'gunner') return { x0:f.x - 50, x1:f.x + 50, y0:f.y - 140, y1:f.y };
  if (f.type === 'neuro') return { x0:f.x - 52, x1:f.x + 48, y0:f.y - 150, y1:f.y - 15 };
  return { x0:f.x - 70, x1:f.x + 65, y0:f.y - 215, y1:f.y };         /* lictor */
}
function spawnGrunt(x){ M.foes.push({ type:'grunt', x, y:GY, h:rand(84, 98), hp:10, v:rand(110, 200), t:rand(0, 9), flash:0, hitCd:0, clawCd:0 }); }
function spawnGunner(){ M.foes.push({ type:'gunner', x:M.cam + W + 90, y:GY, h:158, hp:40, t:0, flash:0, hitCd:0, clawCd:0, stop:rand(.68, .86), cool:rand(.8, 1.6), firing:0 }); }
function spawnNeuro(){ M.foes.push({ type:'neuro', x:M.cam + W + 90, y:GY - 170, h:190, hp:60, v:rand(85, 120), t:rand(0, 6), flash:0, hitCd:0, clawCd:0 }); }
function spawnLictor(){ M.foes.push({ type:'lictor', x:M.cam + W + 140, y:GY, h:270, hp:260, v:140, t:0, flash:0, hitCd:0, clawCd:0, dash:0, dashCd:rand(1.5, 2.5) }); }

function dropCrate(x, fall){ if (M.crates.length < 3) M.crates.push({ x:Math.max(x, M.cam + 60), y:fall ? -60 : GY, t:0 }); }
function kill(f){
  M.corpses.push({ type:f.type, x:f.x, y:f.type === 'neuro' ? GY : f.y });
  M.kills++; f.hp = -1;
  if (Math.random() < HEAL_CHANCE[f.type]) dropCrate(f.x, false);
  if (M.mile < MILESTONES.length && M.kills >= MILESTONES[M.mile][0]) banner(MILESTONES[M.mile++][1]);
}
function damageFoe(f, dmg){ if (f.hp <= 0) return; f.hp -= dmg; f.flash = .07; if (f.hp <= 0) kill(f); }

function hitBlock(b, d){
  if (!active(b) || M.phase !== 'play') return;
  b.hp -= d; b.flash = .08;
  if (b.hp <= 0) destroyBlock(b);
}
function destroyBlock(b){
  b.hp = 0; b.dead = true; M.shake = .5;
  if (b.final) {
    M.phase = 'boom'; M.phaseT = 0;
    for (const f of M.foes) if (f.hp > 0) { M.corpses.push({ type:f.type, x:f.x, y:f.type === 'neuro' ? GY : f.y }); M.kills++; f.hp = -1; }
    M.eshots = [];
    banner('THE HIVE PALACE FALLS!');
  } else {
    for (let i = 0; i < 7; i++) M.fx.push({ kind:'boom', x:b.x + rand(-b.hw, b.hw), y:GY - rand(10, b.h * .8), t:-i * .07, sc:rand(1, 1.8) });
    banner(b.done); dropCrate(b.x - b.hw - 90, true);
  }
}
function boom(x, y, r, dmg, bdmg, sc = 1){
  M.fx.push({ kind:'boom', x, y, t:0, sc });
  M.shake = Math.max(M.shake, .18 * sc);
  for (const f of M.foes) {
    if (f.hp <= 0) continue;
    const b = box(f), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    if (Math.hypot(cx - x, (cy - y) * .6) < r + 30) damageFoe(f, dmg);
  }
  if (bdmg) for (const b of M.blocks) { const q = bbox(b); if (active(b) && x > q.x0 - r * .6 && x < q.x1 + r * .6) hitBlock(b, bdmg); }
}

function retreat(){
  M.retreats++; M.spawnPause = 3.5;
  banner(M.retreats === 3 ? 'THEY FLEE TO THE PALACE!' : 'THE SWARM RETREATS!');
  for (const f of M.foes) if (f.hp > 0) f.flee = true;
}

function spawning(dt){
  M.spawnPause -= dt;
  if (M.spawnPause > 0) return;
  const px = D.x, dens = clamp(px / 9000, 0, 1), inPal = M.retreats >= 3;
  const grunts = M.foes.filter(f => f.type === 'grunt' && !f.flee).length;
  M.t1 -= dt;
  if (M.t1 <= 0 && grunts < 42) {
    const n = 4 + Math.floor(rand(0, 3 + dens * 7));
    const x0 = inPal ? Math.min(PALACE_X - 200, M.cam + W + 50) : M.cam + W + 50;
    for (let i = 0; i < n; i++) spawnGrunt(x0 + i * rand(34, 56));
    M.t1 = inPal ? clamp(2.8 * palace().hp / palace().max + .8, .8, 3.4) : Math.max(1.3, rand(2.1, 2.9) - dens * .9);
  }
  M.t2 -= dt;
  const gun = M.foes.filter(f => f.type === 'gunner' && !f.flee).length;
  if (M.t2 <= 0 && px > 700 && gun < (px > 6000 ? 3 : 2)) { spawnGunner(); M.t2 = rand(7, 10); }
  M.t3 -= dt;
  const neu = M.foes.filter(f => f.type === 'neuro' && !f.flee).length;
  if (M.t3 <= 0 && px > 2300 && neu < (px > 7000 ? 3 : 2)) { spawnNeuro(); M.t3 = rand(5.5, 8); }
  if (M.lictors < LICTORS.length && px > LICTORS[M.lictors]) { M.lictors++; spawnLictor(); banner('A LICTOR AMBUSH!'); }
}

function updateFoes(dt){
  const claw = clawBox(), body = dreadBox();
  for (const f of M.foes) {
    if (f.hp <= 0) continue;
    f.t += dt; f.flash -= dt; f.hitCd -= dt; f.clawCd -= dt;
    if (f.flee) { f.x += (f.type === 'lictor' ? 380 : 300) * dt; if (f.type === 'neuro') f.y = Math.max(GY - 260, f.y - 80 * dt); continue; }
    if (f.type === 'grunt') f.x -= f.v * dt;
    else if (f.type === 'gunner') {
      if (f.x > M.cam + W * f.stop) f.x -= 120 * dt;
      else {
        f.firing -= dt; f.cool -= dt;
        if (f.cool <= 0 && f.x - D.x > 260 && f.x < M.cam + W) { f.cool = rand(2.2, 3.2); f.firing = .35; M.eshots.push({ x:f.x - 110, y:GY - 55 - rand(0, 40) }); }
      }
    } else if (f.type === 'neuro') {
      f.x -= f.v * dt;
      const k = clamp((f.x - D.x - 120) / 650, 0, 1);              /* dives down towards the Dreadnought */
      f.y = GY + 6 - k * 190 + Math.sin(f.t * 3) * 14;
    } else {
      f.dashCd -= dt;
      if (f.dashCd <= 0) { f.dash = .8; f.dashCd = rand(2.2, 3.4); }
      f.dash -= dt;
      f.x -= (f.dash > 0 ? 360 : 130) * dt;
      f.x = Math.max(f.x, D.x + 100);
    }
    const b = box(f);
    if (D.dead) continue;
    if (hit(b, claw) && f.clawCd <= 0) { f.clawCd = .28; damageFoe(f, 30); M.fx.push({ kind:'slash', x:D.x + 125, y:GY - D.h - 70 - rand(0, 40), t:0 }); }
    if (f.hp > 0 && hit(b, body) && f.hitCd <= 0) {
      if (f.type === 'grunt') { hurt(3); kill(f); }
      else if (f.type === 'neuro') { hurt(12); kill(f); }
      else if (f.type === 'lictor') { hurt(16); f.hitCd = .8; }
    }
  }
  M.foes = M.foes.filter(f => f.hp > 0 && f.x > M.cam - 300 && f.x < M.cam + W + 500);
}
function hurt(n){ if (D.dead) return; D.hp -= n; D.hurt = .1; D.calm = 0; M.shake = Math.max(M.shake, .08); if (D.hp <= 0) { D.hp = 0; D.dead = .01; } }

function updateShots(dt){
  const body = dreadBox();
  for (const s of M.eshots) {
    s.x -= 330 * dt;
    if (hit(body, { x0:s.x - 18, x1:s.x + 18, y0:s.y - 9, y1:s.y + 9 })) { hurt(8); s.gone = true; }
  }
  M.eshots = M.eshots.filter(s => !s.gone && s.x > M.cam - 80);

  for (const b of M.bullets) {
    b.x += 1150 * dt;
    const bb = { x0:b.x - 14, x1:b.x + 14, y0:b.y - 7, y1:b.y + 7 };
    for (const f of M.foes) {
      if (f.hp <= 0 || b.hits.includes(f)) continue;
      if (hit(bb, box(f))) { b.hits.push(f); damageFoe(f, 10); M.fx.push({ kind:'spark', x:b.x + 8, y:b.y, t:0 }); if (--b.pierce <= 0) { b.gone = true; break; } }
    }
    if (!b.gone) for (const k of M.blocks) if (active(k) && hit(bb, bbox(k))) { b.gone = true; hitBlock(k, 5); M.fx.push({ kind:'spark', x:b.x + 8, y:b.y, t:0 }); break; }
  }
  M.bullets = M.bullets.filter(b => !b.gone && b.x < M.cam + W + 60);

  for (const r of M.rockets) {                       /* artillery arc */
    r.vy += 900 * dt; r.x += r.vx * dt; r.y += r.vy * dt;
    let go = r.y >= GY - 6;
    const rb = { x0:r.x - 12, x1:r.x + 12, y0:r.y - 12, y1:r.y + 12 };
    if (!go) for (const k of M.blocks) if (active(k) && hit(rb, bbox(k))) { go = true; break; }
    if (go) { r.gone = true; boom(r.x, Math.min(r.y, GY - 25), 170, 90, 170, 1.3); }
  }
  M.rockets = M.rockets.filter(r => !r.gone);
}

/* ---------- dreadnought ---------- */
function stomp(){
  D.land = .36; M.shake = Math.max(M.shake, .25);
  M.fx.push({ kind:'boom', x:D.x + 15, y:GY - 12, t:0, sc:1.1 });
  const sb = { x0:D.x - 135, x1:D.x + 155, y0:GY - 70, y1:GY + 5 };
  for (const f of M.foes) if (f.hp > 0 && hit(box(f), sb)) damageFoe(f, f.type === 'lictor' ? 140 : 400);
}
function updateDread(dt){
  if (D.dead) {
    D.dead += dt;
    if (Math.random() < dt * 14) M.fx.push({ kind:'boom', x:D.x + rand(-70, 70), y:GY - D.h - rand(20, 170), t:0, sc:rand(.8, 1.5) });
    M.shake = .3;
    if (D.dead > 2) { state = 'mover'; show('mover'); }
    return;
  }
  D.calm += dt; D.hurt -= dt; D.fireCd -= dt; D.rocketCd -= dt; D.land -= dt;
  if (D.calm > 3) D.hp = Math.min(DREAD_HP, D.hp + 8 * dt);

  /* jump */
  if (jumpQueued) { jumpQueued = false; if (D.h <= 0) { D.h = .01; D.vh = JV; D.jt = 0; D.land = 0; } }
  if (D.h > 0) {
    D.jt += dt; D.h += D.vh * dt; D.vh -= JG * dt;
    if (D.h <= 0) { D.h = 0; D.vh = 0; stomp(); }
  }

  /* walking, held still while rockets are in the air */
  const r = rooted();
  if (D.wasRooted && !r) D.rocketCd = .6;
  D.wasRooted = r;
  const dir = r ? 0 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  D.moving = dir !== 0;
  let maxX = Math.min(STOP_X, M.cam + W - 300);
  for (const b of M.blocks) if (!b.dead) maxX = Math.min(maxX, b.x - b.hw - 140);
  D.x = clamp(D.x + dir * SPEED * dt, M.cam + 110, Math.max(maxX, M.cam + 110));
  if (D.moving && D.h <= 0) D.walkT += dt;
  const target = D.x - W * .33;
  if (target > M.cam) M.cam = Math.min(target, camMax());

  if (keys.fire && D.fireCd <= 0) {
    D.fireCd = GUN_CD;
    M.bullets.push({ x:D.x + 125, y:GY - D.h - 82 + rand(-8, 8), pierce:2, hits:[] });
  }
  if (rocketQueued) {
    rocketQueued = false;
    if (D.rocketCd <= 0 && D.h <= 0 && !r) { D.rocketT = 0; D.salvo = 0; D.rocketCd = 99; }
  }
  if (D.rocketT >= 0) {
    D.rocketT += dt;
    while (D.salvo < SALVO.length && D.rocketT >= SALVO[D.salvo].at) {
      const s = SALVO[D.salvo++], x0 = D.x + 50, y0 = GY - 212, g2 = 900;
      M.rockets.push({ x:x0, y:y0, vx:s.range / s.T, vy:((GY - 6 - y0) - .5 * g2 * s.T * s.T) / s.T });
      M.shake = Math.max(M.shake, .07);
    }
    if (D.rocketT > .7) D.rocketT = -1;
  }
}

/* ---------- main update ---------- */
function updateBlocks(dt){
  for (const b of M.blocks) {
    if (b.flash > 0) b.flash -= dt;
    if (!M.seen[b.id] && b.x - M.cam < W + 60) { M.seen[b.id] = 1; if (b.id !== 'gnest') banner(b.intro); }
    if (b.id === 'gnest' && !b.dead) {
      if (b.grow === 0 && D.x > b.x - 1100) { b.grow = .001; banner(b.intro); M.shake = .6; }
      if (b.grow > 0) b.grow += dt;
      if (active(b) && b.x < M.cam + W + 100) {
        b.spawnT -= dt;
        if (b.spawnT <= 0) { b.spawnT = 2.4; for (let i = 0; i < 3; i++) spawnGrunt(b.x + rand(-70, 70) + i * 30); }
      }
    }
    if (b.final && !b.dead && b.hp / b.max < .82) {
      b.boomT -= dt;
      if (b.boomT <= 0) { b.boomT = .25 + b.hp / b.max * 1.2; M.fx.push({ kind:'boom', x:b.x + rand(-b.hw * .8, b.hw * .8), y:GY - rand(20, b.h * .8), t:0, sc:rand(.5, 1) }); }
    }
  }
}
function updateCrates(dt){
  M.crateT -= dt;
  if (M.crateT <= 0 && !D.dead) { dropCrate(D.x + rand(280, 520), true); M.crateT = rand(22, 30); }
  if (D.hp < DREAD_HP * .35 && M.crates.length === 0 && M.crateT > 8) M.crateT = 8;
  const body = dreadBox();
  for (const c of M.crates) {
    c.t += dt; if (c.y < GY) c.y = Math.min(GY, c.y + 260 * dt);
    if (!D.dead && hit(body, { x0:c.x - 36, x1:c.x + 36, y0:c.y - 70, y1:c.y })) {
      c.gone = true; D.hp = Math.min(DREAD_HP, D.hp + HEAL); floater(D.x, GY - D.h - 230, '+' + HEAL + ' HEALTH', '#7dff8a');
    }
  }
  M.crates = M.crates.filter(c => !c.gone && c.t < 28 && c.x > M.cam - 120);
}
const LIFE = { banner:2.4, boom:.82, text:1.2, spark:.25, slash:.25 };
function update(dt){
  M.t += dt; M.shake = Math.max(0, M.shake - dt);
  for (const e of M.fx) e.t += dt;
  M.fx = M.fx.filter(e => e.t < LIFE[e.kind]);
  if (M.phase === 'boom') {
    const p = palace(); M.phaseT += dt; M.shake = .35;
    if (Math.random() < dt * 16) M.fx.push({ kind:'boom', x:p.x + rand(-p.hw, p.hw), y:GY - rand(10, p.h), t:0, sc:rand(.9, 2) });
    if (M.phaseT > 3.6) { state = 'mwin'; finishStats(); show('mwin'); }
    updateDread(dt); updateShots(dt);
    return;
  }
  updateDread(dt);
  updateBlocks(dt);
  if (!D.dead) {
    while (M.retreats < RETREATS.length && D.x > RETREATS[M.retreats]) retreat();
    spawning(dt);
  }
  updateFoes(dt); updateShots(dt); updateCrates(dt);
  M.corpses = M.corpses.filter(c => c.x > M.cam - 500).slice(-90);
}
function finishStats(){
  const s = Math.round(M.t);
  $('mstats').innerHTML = 'Tyranids slain: <b>' + M.kills + '</b><br>Time: <b>' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + '</b>';
}

/* ---------- drawing ---------- */
const WALK = [0, 1, 2, 3, 4, 5, 6].map(i => 'w' + i), FIRE = [2, 3, 4, 5].map(i => 'f' + i);
function dreadKey(){
  if (D.land > 0) return D.land > .26 ? 'j9' : D.land > .16 ? 'j10' : 'j11';
  if (D.h > 0) {
    if (D.vh > 0) return D.jt < .1 ? 'j2' : D.vh > 400 ? 'j3' : D.vh > 120 ? 'j4' : 'j5';
    return D.h < 45 && D.vh < -300 ? 'j8' : D.vh < -450 ? 'j7' : D.vh < -120 ? 'j6' : 'j5';
  }
  if (D.rocketT >= 0) { const t = D.rocketT; return t > .2 && t < .46 ? 'l3' : 'l0'; }   /* only the upright launch frames, so his size stays constant */
  if (keys.fire) return FIRE[Math.floor(M.t * 16) % 4];
  if (D.moving) return WALK[Math.floor(D.walkT * 9) % 7];
  return 'f' + (Math.floor(M.t / .6) % 2);
}
function drawBlock(b){
  if (b.id === 'gnest' && b.grow === 0) return;
  if (b.x - b.hw - 300 > M.cam + W || b.x + b.hw + 300 < M.cam) return;
  const frac = b.hp / b.max;
  let key;
  if (b.id === 'gnest' && b.grow < 3.4 && !b.dead) key = 'g' + Math.min(4, Math.floor(b.grow / .6));
  else if (b.final && M.phase === 'boom') key = M.phaseT > 1.2 ? 'p7' : 'p6';
  else key = b.dead ? b.ruin : b.key(frac);
  fdraw(key, b.x, GY + (b.id === 'palace' ? 12 : 8), b.sc, { bright:b.flash > 0 });
}
function draw(){
  if (!M) return;
  const cam = M.cam;
  g.save();
  if (M.shake > 0) g.translate(rand(-5, 5) * Math.min(1, M.shake * 3), rand(-3, 3) * Math.min(1, M.shake * 3));

  const pan = clamp(cam / camMax(), 0, 1), mix = clamp((D.x - 6500) / 4000, 0, 1);
  for (const [name, a] of [['bg3', 1], ['bg4', mix]]) {
    if (a <= 0) continue;
    const bg = IMG[name], bh = H + 8, bw = bh * bg.width / bg.height;
    g.globalAlpha = a; g.drawImage(bg, -pan * Math.max(0, bw - W - 8) - 4, -4, bw, bh);
  }
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(12,4,24,.2)'; g.fillRect(-10, -10, W + 20, H + 20);
  g.translate(-cam, 0);

  const gim = IMG.ground, tw = 1160, th = tw * gim.height / gim.width, gy = GY - th * .36;
  for (let i = Math.floor((cam - 20) / tw); i * tw < cam + W + 20; i++) {
    g.save();
    if (i & 1) { g.translate((i + 1) * tw, 0); g.scale(-1, 1); } else g.translate(i * tw, 0);
    g.drawImage(gim, -.5, gy, tw + 1, th);
    g.restore();
  }
  g.fillStyle = '#1c0a22'; g.fillRect(cam - 10, gy + th - 6, W + 20, H);

  for (const b of M.blocks) drawBlock(b);

  for (const c of M.corpses) {
    const im = IMG[c.type + '_dead'], w = CORPSE_W[c.type] * (c.type === 'grunt' ? 1.05 : .9);
    sprite(c.type + '_dead', c.x, c.y + 8, w * im.height / im.width, { alpha:.85 });
  }

  for (const c of M.crates) {
    const bob = Math.sin(c.t * 4) * 3, a = .25 + Math.sin(c.t * 6) * .1;
    g.fillStyle = `rgba(110,255,140,${a})`; g.beginPath(); g.ellipse(c.x, c.y - 30, 52, 44, 0, 0, 7); g.fill();
    g.globalAlpha = c.t > 24 ? .5 + Math.sin(c.t * 14) * .5 : 1;
    g.drawImage(SH.health, c.x - 37, c.y - 63 + bob, 74, 63);
    g.globalAlpha = 1;
  }

  for (const f of [...M.foes].sort((a, b) => (a.type === 'grunt') - (b.type === 'grunt'))) {
    const flash = f.flash > 0, flip = !!f.flee;
    if (f.type === 'grunt') sprite('grunt_run', f.x, f.y + 4 - Math.abs(Math.sin(f.t * 11)) * 6, f.h, { flash, flip });
    else if (f.type === 'gunner') {
      const firing = f.firing > 0, walking = f.flee || f.x > M.cam + W * f.stop;
      sprite(firing ? 'gunner_fire' : 'gunner_stand', f.x, f.y + 5 - (walking ? Math.abs(Math.sin(f.t * 10)) * 6 : 0), f.h, { flash, flip, ax:firing ? .556 : .533 });
    } else if (f.type === 'neuro') sprite('neuro_float', f.x, f.y, f.h, { flash, flip, ax:.4, rot:Math.sin(f.t * 3) * .05 });
    else sprite('lictor_run', f.x, f.y + 8 - Math.abs(Math.sin(f.t * 9)) * 8, f.h, { flash, flip });
  }

  for (const s of M.eshots) {
    const sh = 30, sw = sh * IMG.spit.width / IMG.spit.height;
    g.drawImage(IMG.spit, s.x - sw * .25, s.y - sh / 2, sw, sh);
  }

  if (!D.dead) {
    fdraw(dreadKey(), D.x, GY + 6 - D.h, SC, { bright:D.hurt > 0 });
    if (keys.fire && (D.h > 0 || D.land > 0) && Math.floor(M.t * 20) % 2) {   /* muzzle flash while airborne */
      g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(D.x + 122, GY - D.h - 82, 11, 0, 7); g.fill();
    }
  }

  for (const b of M.bullets) {
    g.fillStyle = 'rgba(255,170,50,.35)'; g.fillRect(b.x - 34, b.y - 4, 44, 8);
    g.fillStyle = '#fff3b0'; g.fillRect(b.x - 18, b.y - 2, 28, 4);
  }
  for (const r of M.rockets) fdraw('rk', r.x, r.y, .42, { rot:Math.atan2(r.vy, r.vx) });
  for (const e of M.fx) {
    if (e.t < 0) continue;
    if (e.kind === 'boom') fdraw('e' + Math.min(8, Math.floor(e.t * 11)), e.x, e.y, e.sc * 1.3, { alpha:Math.min(1, (.8 - e.t) * 3) });
    else if (e.kind === 'spark') { g.fillStyle = `rgba(255,${200 - e.t * 500},60,${1 - e.t * 4})`; g.beginPath(); g.arc(e.x, e.y, 4 + e.t * 50, 0, 7); g.fill(); }
    else if (e.kind === 'slash') {
      g.strokeStyle = `rgba(255,255,255,${1 - e.t * 4})`; g.lineWidth = 5; g.beginPath();
      g.arc(e.x - 30, e.y, 40 + e.t * 80, -1, 1); g.stroke();
    } else if (e.kind === 'text') { g.globalAlpha = Math.min(1, (1.2 - e.t) * 2); text(e.str, e.x, e.y - e.t * 50, 26, e.col, 'center'); g.globalAlpha = 1; }
  }
  g.restore();
  hud();
}

function hud(){
  text('DREADNOUGHT', 24, 24, 27, '#f2c14e');
  bar(24, 43, 240, 17, D.hp / DREAD_HP, D.hp > DREAD_HP * .5 ? '#4ed65a' : D.hp > DREAD_HP * .25 ? '#f2b52e' : '#e8352b');
  const ready = D.rocketCd <= 0, bomb = rooted();
  text(bomb ? 'BOMBARDING…' : ready ? 'ROCKETS READY' : 'ROCKETS', 24, 80, 21, bomb ? '#ff6b3c' : ready ? '#ffb36b' : '#aaa');
  text('KILLS ' + M.kills, 24, 108, 24, '#9fd8ff');

  text('SIDE MISSION: PURGE THE HIVE', W / 2, 20, 18, '#fff', 'center');
  const tgt = M.blocks.find(b => !b.dead && active(b) && b.x - b.hw < M.cam + W - 40);
  if (tgt) {
    bar(W / 2 - 170, 36, 340, 13, tgt.hp / tgt.max, '#d433b8');
    text(tgt.name, W / 2, 64, 16, '#ffb3ee', 'center');
  } else {
    bar(W / 2 - 130, 36, 260, 7, D.x / STOP_X, '#f2c14e');
    g.fillStyle = '#d433b8';
    for (const b of M.blocks) g.fillRect(W / 2 - 130 + 260 * Math.min(1, (b.x - b.hw - 140) / STOP_X) - 2, 33, 4, 13);
  }
  for (const e of M.fx) if (e.kind === 'banner') {
    g.globalAlpha = Math.min(1, e.t * 5, (2.4 - e.t) * 3);
    text(e.text, W / 2, 135, 38, '#ffdf6b', 'center');
    g.globalAlpha = 1;
  }
  if (M.t < 4) text('FIRE: GUN    ROCKET: BOMBARD (HOLDS YOU STILL)    JUMP: STOMP AND DODGE', W / 2, 190, 18, '#fff', 'center');
  if (M.phase === 'boom' && M.phaseT > 2.6) { g.fillStyle = `rgba(255,240,200,${Math.min(.85, (M.phaseT - 2.6))})`; g.fillRect(0, 0, W, H); }
}

return { start, update, draw, load, get dbg(){ return { D, M }; } };
})();

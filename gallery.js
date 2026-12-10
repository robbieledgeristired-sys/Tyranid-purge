'use strict';
/* Secret gallery, opened by tapping the scroll on the title page. */
const GALLERY = [
  ['title','The Title Page'],
  ['m_stand','Space Marine'], ['m_run','Space Marine: Running'], ['m_jump','Space Marine: Jumping'], ['m_shoot','Space Marine: Firing'],
  ['t_stand','Terminator'], ['t_run','Terminator: Running'], ['t_jump','Terminator: Jumping'], ['t_shoot','Terminator: Firing'],
  ['p_stand','Primarch'], ['p_run','Primarch: Running'], ['p_jump','Primarch: Jumping'], ['p_shoot','Primarch: Firing'],
  ['bolt','Bolter Round'], ['upgrade','Level-Up Chamber'], ['ship','Drop Ship'],
  ['grunt_run','Tyranid Grunt'], ['grunt_dead','Tyranid Grunt: Defeated'],
  ['gunner_stand','Tyranid Gunner'], ['gunner_fire','Tyranid Gunner: Firing'], ['gunner_dead','Tyranid Gunner: Defeated'], ['spit','Gunner Shot'],
  ['neuro_float','Neuro Tyranid: Floating'], ['neuro_stand','Neuro Tyranid: Landed'], ['neuro_dead','Neuro Tyranid: Defeated'],
  ['lictor_stand','Lictor'], ['lictor_run','Lictor: Running'], ['lictor_dead','Lictor: Defeated'],
  ['boss_walk','Hive King'], ['boss_attack','Hive King: Attacking'], ['boss_dead','Hive King: Defeated'],
  ['castle','The Castle'], ['ground','The Ground'], ['plat_long','Long Platform'], ['plat_short','Short Platform'],
  ['bg1','Level 1: The Forest'], ['bg2','Level 2: The Wreckage'], ['bg3','Level 3: The Battlefield'], ['bg4','Level 4: The Hive'],
  ['dread','Side Mission: The Dreadnought'], ['djump','Side Mission: Dreadnought Jump'], ['health','Side Mission: Health Crate'],
  ['church','Side Mission: The Church'], ['gnest','Side Mission: Underground Nest'], ['palace','Side Mission: The Hive Palace'],
  ['scroll','A Message for William'],
];
let gi = 0;
/* the full-screen pictures live with the game art; the rest have sharper gallery copies */
const gsrc = n => (n === 'title' || /^(dread|djump|health|church|gnest|palace)$/.test(n) || /^bg\d/.test(n) ? 'img/' : 'gal/') + n + '.webp';
function gshow(i){
  gi = (i + GALLERY.length) % GALLERY.length;
  const [file, name] = GALLERY[gi];
  $('gimg').src = gsrc(file); $('gimg').alt = name;
  $('gname').textContent = name;
  $('gcount').textContent = (gi + 1) + ' / ' + GALLERY.length;
  new Image().src = gsrc(GALLERY[(gi + 1) % GALLERY.length][0]);
}
$('scroll').onclick = () => { Music.unlock(); state = 'gallery'; show('gallery'); gshow(0); };
$('gnext').onclick = () => gshow(gi + 1);
$('gback').onclick = () => gshow(gi - 1);
$('ghome').onclick = () => { state = 'home'; show('home'); };
addEventListener('keydown', e => {
  if (state !== 'gallery') return;
  if (e.key === 'ArrowRight') gshow(gi + 1);
  if (e.key === 'ArrowLeft') gshow(gi - 1);
});

/* keep the scroll pinned to the bottom-left corner of the title art on any screen shape */
function placeScroll(){
  const ar = 1672 / 941, w = Math.min(innerWidth, innerHeight * ar), h = w / ar, s = $('scroll').style;
  s.width = w * .3 + 'px';
  s.left = (innerWidth - w) / 2 + w * .004 + 'px';
  s.bottom = (innerHeight - h) / 2 + h * .008 + 'px';
}
/* keep the buttons clear of the scroll on wide screens */
function placeButtons(){
  const b = $('btns'); b.style.transform = '';
  const sr = $('scroll').getBoundingClientRect().right + 18, r = b.getBoundingClientRect();
  if (r.left < sr && $('home').classList.contains('on')) b.style.transform = 'translateX(' + Math.min(sr - r.left, innerWidth - 10 - r.right) + 'px)';
}
function placeAll(){ placeScroll(); placeButtons(); }
addEventListener('resize', placeAll); placeAll();
new ResizeObserver(placeButtons).observe($('btns'));
new MutationObserver(placeButtons).observe($('home'), { attributes:true, attributeFilter:['class'] });

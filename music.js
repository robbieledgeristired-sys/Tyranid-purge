'use strict';
/* Original music, synthesised in the browser, so there are no audio files to load. */
const Music = (() => {
  let ac = null, out, noise, timer = null, track = null, step = 0, when = 0, muted = false;
  try { muted = localStorage.getItem('purge-muted') === '1'; } catch (e) {}
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);

  /* each bar: [bass note, chord notes, melody as 8 eighth-notes (0 = rest, -1 = hold)] */
  const Dm = [38,[62,65,69]], Bb = [34,[58,62,65]], C = [36,[60,64,67]], F = [41,[60,65,69]],
        Gm = [31,[58,62,67]], A = [33,[57,61,64]], D = [38,[62,66,69]], G = [31,[59,62,67]];
  const bar = (c, m) => [c[0], c[1], m];
  const TRACKS = {
    march: { bpm:112, drums:'march', bars:[
      bar(Dm,[62,-1,69,-1,69,67,65,67]), bar(Bb,[65,-1,70,-1,69,-1,65,-1]),
      bar(C, [67,-1,72,-1,72,70,69,67]), bar(Dm,[69,-1,-1,-1,0,62,64,65]),
      bar(F, [69,-1,72,-1,77,-1,76,74]), bar(C, [72,-1,-1,67,76,-1,72,-1]),
      bar(Gm,[74,-1,70,-1,67,-1,70,74]), bar(A, [73,-1,-1,-1,76,-1,69,-1]) ] },
    battle: { bpm:138, drums:'battle', bars:[
      bar(Dm,[74,0,74,0,77,-1,74,0]), bar(Dm,[74,0,74,0,81,-1,80,-1]),
      bar(Bb,[77,-1,74,-1,70,-1,74,-1]), bar(A, [73,-1,-1,-1,69,71,73,76]),
      bar(Gm,[79,-1,74,-1,79,-1,81,-1]), bar(Dm,[77,-1,74,-1,69,-1,74,-1]),
      bar(Bb,[70,72,74,-1,77,-1,74,-1]), bar(A, [76,-1,73,-1,81,-1,-1,0]) ] },
    victory: { bpm:76, drums:'soft', bars:[
      bar(D, [66,-1,-1,-1,69,-1,74,-1]), bar(G, [71,-1,-1,-1,74,-1,79,-1]),
      bar(D, [78,-1,-1,76,74,-1,69,-1]), bar(A, [73,-1,-1,-1,76,-1,-1,-1]),
      bar(G, [74,-1,71,-1,67,-1,71,-1]), bar(D, [69,-1,-1,-1,74,-1,78,-1]),
      bar(A, [76,-1,-1,74,73,-1,76,-1]), bar(D, [74,-1,-1,-1,-1,-1,-1,0]) ] },
  };

  function env(t, peak, attack, len){
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + Math.max(attack, len * .6));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(out);
    return g;
  }
  function tone(type, note, t, len, peak, attack, cutoff, detune = 0){
    const o = ac.createOscillator(), f = ac.createBiquadFilter();
    o.type = type; o.frequency.value = hz(note); o.detune.value = detune;
    f.type = 'lowpass'; f.frequency.value = cutoff;
    o.connect(f); f.connect(env(t, peak, attack, len));
    o.start(t); o.stop(t + len + .05);
  }
  function snare(t, peak){
    const s = ac.createBufferSource(), f = ac.createBiquadFilter();
    s.buffer = noise; f.type = 'highpass'; f.frequency.value = 1400;
    s.connect(f); f.connect(env(t, peak, .003, .11));
    s.start(t); s.stop(t + .15);
  }
  function drum(t, peak){
    const o = ac.createOscillator();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(48, t + .22);
    o.connect(env(t, peak, .004, .34)); o.start(t); o.stop(t + .4);
  }

  /* one step = one sixteenth note */
  function schedule(t){
    const T = TRACKS[track], sixteenth = 60 / T.bpm / 4;
    const [bass, chord, mel] = T.bars[Math.floor(step / 16) % T.bars.length];
    const s = step % 16;
    if (s === 0) for (const n of chord) tone('sawtooth', n - 12, t, sixteenth * 16, .028, .25, 900, 6);
    if (T.drums === 'battle' ? s % 2 === 0 : s % 4 === 0)
      tone('triangle', bass + (s % 8 === 4 ? 7 : 0) + 12, t, sixteenth * 1.8, .2, .01, 700);
    if (s % 2 === 0) {
      const i = s / 2, n = mel[i];
      if (n > 0) {
        let k = 1; while (i + k < 8 && mel[i + k] === -1) k++;
        const len = sixteenth * 2 * k * .95;
        tone('sawtooth', n, t, len, .07, .03, 2100, -7);
        tone('square', n - 12, t, len, .035, .03, 1500, 7);
      }
    }
    if (T.drums === 'march') {
      if (s === 0 || s === 8) drum(t, .42);
      if ([4, 7, 10, 12, 14, 15].includes(s)) snare(t, s === 4 || s === 12 ? .15 : .07);
    } else if (T.drums === 'battle') {
      if (s % 4 === 0) drum(t, .45);
      if (s === 4 || s === 12) snare(t, .18); else if (s % 2) snare(t, .045);
    } else {
      if (s === 0) drum(t, .3);
      if (s >= 12 && Math.floor(step / 16) % 4 === 3) snare(t, .04 + (s - 12) * .02);
    }
    step++;
    return sixteenth;
  }
  function tick(){
    if (!ac || !track || ac.state !== 'running') return;
    if (when < ac.currentTime) when = ac.currentTime + .05;
    while (when < ac.currentTime + .2) when += schedule(when);
  }

  return {
    get muted(){ return muted; },
    /* must be called from a tap, or phones will not allow sound */
    unlock(){
      try {
        if (!ac) {
          ac = new (window.AudioContext || window.webkitAudioContext)();
          const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
          out = ac.createGain(); out.gain.value = muted ? 0 : .8; out.connect(comp);
          noise = ac.createBuffer(1, ac.sampleRate * .2, ac.sampleRate);
          const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          timer = setInterval(tick, 40);
        }
        if (ac.state !== 'running') ac.resume().catch(() => {});
      } catch (e) {}
    },
    play(name){
      if (name === track) return;
      track = name; step = 0;
      if (ac) when = ac.currentTime + .15;
    },
    toggle(){
      muted = !muted;
      if (out) out.gain.value = muted ? 0 : .8;
      try { localStorage.setItem('purge-muted', muted ? '1' : '0'); } catch (e) {}
      return muted;
    },
    pause(){ if (ac && ac.state === 'running') ac.suspend().catch(() => {}); },
  };
})();

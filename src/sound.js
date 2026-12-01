// Every sound, including the valley ambience, is synthesized after the first gesture.
export function soundscape() {
  let ac,
    master,
    noise,
    muted = false,
    breeze;
  function start() {
    if (!ac) {
      ac = new AudioContext();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.34;
      master.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      breeze = ac.createBufferSource();
      breeze.buffer = noise;
      breeze.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      const gain = ac.createGain();
      gain.gain.value = 0.07;
      breeze.connect(filter).connect(gain).connect(master);
      breeze.start();
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  }
  function tone(f0, f1, duration, amp, type = 'sine', delay = 0) {
    if (!ac) return;
    const t = ac.currentTime + delay,
      osc = ac.createOscillator(),
      gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(amp, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }
  function snap(freq, dur, amp, delay = 0, kind = 'bandpass') {
    if (!ac) return;
    const t = ac.currentTime + delay,
      src = ac.createBufferSource(),
      filter = ac.createBiquadFilter(),
      gain = ac.createGain();
    src.buffer = noise;
    filter.type = kind;
    filter.frequency.value = freq;
    filter.Q.value = 0.85;
    gain.gain.setValueAtTime(amp, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(master);
    src.start(t, Math.random() * 0.55, dur);
  }
  return {
    start,
    mute(v) {
      muted = v;
      if (ac) master.gain.setTargetAtTime(v ? 0 : 0.34, ac.currentTime, 0.02);
    },
    shot() {
      tone(138 + Math.random() * 18, 34, 0.16, 0.68, 'triangle');
      tone(295, 1080, 0.027, 0.14, 'triangle');
      tone(1080, 160, 0.093, 0.15, 'sawtooth', 0.022);
      snap(2300, 0.14, 0.78);
      snap(3900, 0.034, 0.44, 0.052);
      tone(510, 205, 0.09, 0.035, 'triangle', 0.095);
    },
    hit(kill) {
      tone(kill ? 960 : 780, kill ? 130 : 480, kill ? 0.22 : 0.07, 0.13, 'triangle');
      if (kill) snap(720, 0.27, 0.56);
    },
    empty() {
      snap(1200, 0.04, 0.43);
      tone(118, 72, 0.07, 0.15, 'square');
    },
    load() {
      snap(700, 0.1, 0.58);
      tone(155, 63, 0.11, 0.19, 'triangle');
    },
    latch() {
      snap(3100, 0.06, 0.57);
      tone(290, 85, 0.13, 0.25, 'triangle');
    },
    warn() {
      tone(320, 760, 0.23, 0.15, 'sine');
    },
    hostile() {
      tone(650, 130, 0.21, 0.19, 'sawtooth');
    },
    hurt() {
      snap(690, 0.2, 0.6);
      tone(110, 35, 0.25, 0.43, 'sine');
    },
    step() {
      snap(480, 0.12, 0.23);
    },
    chime() {
      [440, 554, 659, 880].forEach((f, i) => tone(f, f * 1.005, 0.42, 0.13, 'sine', i * 0.075));
    },
    down() {
      tone(330, 44, 0.9, 0.23, 'sawtooth');
    },
  };
}

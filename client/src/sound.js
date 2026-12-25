let context;
export const soundOn = () => localStorage.getItem('sound') === 'on';
export const setSound = (on) => localStorage.setItem('sound', on ? 'on' : 'off');

const tones = { click: [420, 0.04], right: [880, 0.18], wrong: [180, 0.25], warn: [260, 0.6] };
export function play(name) {
  if (!soundOn()) return;
  context ??= new AudioContext();
  const [frequency, length] = tones[name];
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.08, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + length);
  osc.connect(gain).connect(context.destination);
  osc.start();
  osc.stop(context.currentTime + length);
}

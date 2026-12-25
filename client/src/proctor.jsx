import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from './lib';
import { Icon } from './icons';
import { play } from './sound';

export const enterFullscreen = async () => {
  if (!document.fullscreenEnabled || document.fullscreenElement) return;
  try { await document.documentElement.requestFullscreen(); } catch { /* refused: the quiz stays in normal mode */ }
};

export function loadExam(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Date.now() < saved.deadline + 10000) return saved;
  } catch { /* unreadable: start fresh */ }
  localStorage.removeItem(key);
  return null;
}

export const Modal = ({ title, danger, children }) => createPortal(
  <div className={`overlay ${danger ? 'danger' : ''}`}>
    <div className="card dialog" role="alertdialog" aria-modal="true" aria-label={title}><h2>{title}</h2>{children}</div>
  </div>, document.body);

export function Rules({ busy, onStart }) {
  return (
    <div className="card play result">
      <Icon name="shield" className="icon" />
      <h2>Exam rules</h2>
      <p>Fullscreen is required. You get 3 warnings; the third submits your quiz.</p>
      <p>Tab switching, leaving the window, copying, right click and developer shortcuts are not allowed.</p>
      <p>The timer keeps running, even during a warning. No camera or microphone is used.</p>
      {!document.fullscreenEnabled && <p className="error">This browser does not support fullscreen. The quiz will open in normal mode; the other rules still apply.</p>}
      <button className="btn" disabled={busy} onClick={onStart}>I Agree and Start</button>
    </div>
  );
}

export function useProctor({ active, token, saved, onLimit, onBack }) {
  const [warnings, setWarnings] = useState(saved?.warnings ?? []);
  const [showing, setShowing] = useState(false);
  const count = useRef(warnings.length);
  const last = useRef(0);
  const stopped = useRef(false);
  const queue = useRef(Promise.resolve());

  function warn(reason) {
    // One action often fires several events, so allow one warning per 2 seconds
    if (stopped.current || count.current >= 3 || Date.now() - last.current < 2000) return;
    last.current = Date.now();
    count.current += 1;
    setWarnings((list) => [...list, reason]);
    setShowing(true);
    play('warn');
    queue.current = queue.current.then(() => api.post('/play/warn', { ...token, reason })).catch(() => {});
    if (count.current === 3) setTimeout(onLimit, 2000);
  }

  useEffect(() => {
    if (!active) return;
    stopped.current = false;
    let leaving = false, wasFull = Boolean(document.fullscreenElement), from = null;
    if (saved) warn('Page refresh detected');
    else if (count.current >= 3) onLimit();

    const block = (reason) => (e) => { e.preventDefault(); warn(reason); };
    const events = [
      [window, 'beforeunload', () => { leaving = true; }],
      [window, 'blur', () => !leaving && warn('Window lost focus')],
      [document, 'visibilitychange', () => !leaving && document.hidden && warn('Tab switching detected')],
      [document, 'fullscreenchange', () => {
        if (wasFull && !document.fullscreenElement && !leaving) warn('Fullscreen exit detected');
        wasFull = Boolean(document.fullscreenElement);
      }],
      [document, 'contextmenu', block('Right click detected')],
      [document, 'copy', block('Copy attempt detected')],
      [document, 'cut', block('Copy attempt detected')],
      [document, 'paste', block('Paste attempt detected')],
      // Selection is disabled by CSS, so a long mouse drag counts as an attempt
      [document, 'pointerdown', (e) => { from = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; }],
      [document, 'pointerup', (e) => from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 40 && warn('Text selection attempt')],
      [document, 'keydown', (e) => {
        const key = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
        if (key === 'f12' || (mod && e.shiftKey && 'ijc'.includes(key)) || (mod && key === 'u')) block('Developer tools shortcut detected')(e);
        else if (mod && 'acvxsp'.includes(key)) block('Blocked shortcut detected')(e);
        else if (key === 'escape') warn('Escape key pressed');
      }],
      // Back button: stay on this entry and ask
      [window, 'popstate', () => { history.pushState({ ...history.state, guard: true }, ''); onBack(); }],
    ];
    if (!history.state?.guard) history.pushState({ ...history.state, guard: true }, '');
    events.forEach(([target, name, handler]) => target.addEventListener(name, handler));
    document.body.classList.add('proctored');
    return () => {
      stopped.current = true;
      events.forEach(([target, name, handler]) => target.removeEventListener(name, handler));
      document.body.classList.remove('proctored');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [active]);

  const n = warnings.length;
  const back = () => { enterFullscreen(); setShowing(false); };
  const modal = n >= 3 ? (
    <Modal danger title="Quiz auto submitted due to 3 warnings"><p>{warnings[2]}. Sending your answers now.</p>
      <button className="btn" onClick={onLimit}>View result</button></Modal>
  ) : showing && (
    <Modal danger key={n} title={`Warning ${n} of 3`}><p>{warnings[n - 1]}. The timer keeps running.</p>
      <button className="btn" onClick={back}>Return to Quiz</button></Modal>
  );

  return {
    warnings, modal,
    stop: () => { stopped.current = true; },
    resume: () => { stopped.current = false; },
    flush: () => queue.current,
  };
}

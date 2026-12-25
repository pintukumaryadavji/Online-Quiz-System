import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, errorText, useApp, useFetch } from './lib';
import { Async, SoundToggle } from './components';
import { play } from './sound';
import { Icon } from './icons';
import { Modal, Rules, enterFullscreen, loadExam, useProctor } from './proctor';

export default function Play() {
  const { id } = useParams();
  const mode = useSearchParams()[0].get('mode');
  if (!mode) return (
    <div className="card play result">
      <h2>Choose a mode</h2>
      <p>Exam Mode is timed and scored. Practice Mode has no timer, shows each answer and earns no points.</p>
      <div className="row center">
        <Link className="btn" to="?mode=exam">Exam Mode</Link>
        <Link className="btn ghost" to="?mode=practice">Practice Mode</Link>
      </div>
    </div>
  );
  return mode === 'practice' ? <Start url={`/quizzes/${id}?mode=practice`} /> : <Exam key={id} id={id} />;
}

// Rules first; a saved session (refresh) goes straight back into the quiz
function Exam({ id }) {
  const { user, notify } = useApp();
  const store = `exam:${user.id}:${id}`;
  const [saved] = useState(() => loadExam(store));
  const [quiz, setQuiz] = useState(saved?.quiz);
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    await enterFullscreen();
    try { setQuiz((await api.get(`/quizzes/${id}?mode=exam`)).data); }
    catch (e) { notify(errorText(e), 'error'); setBusy(false); document.fullscreenElement && document.exitFullscreen(); }
  };
  return quiz ? <Game quiz={quiz} saved={saved} store={store} /> : <Rules busy={busy} onStart={start} />;
}

function Start({ url }) {
  const state = useFetch(url);
  return <Async state={state}>{(quiz) => <Game key={quiz.startToken} quiz={quiz} practice />}</Async>;
}

function Game({ quiz, practice, saved, store }) {
  const { notify } = useApp();
  const navigate = useNavigate();
  const [answers, setAnswers] = useState(() => saved?.answers ?? Array(quiz.total).fill(null));
  const [index, setIndex] = useState(saved?.index ?? 0);
  const [deadline] = useState(() => saved?.deadline ?? Date.now() + quiz.timeLimit * 1000);
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState({});
  const [removed, setRemoved] = useState(saved?.removed ?? null); // 50:50 result
  const [skipped, setSkipped] = useState(saved?.skipped ?? []);
  const [confirm, setConfirm] = useState(null);
  const sent = useRef(false);
  const [streak, setStreak] = useState(0);
  const [done, setDone] = useState(false);
  const pending = useRef(false);
  const token = { startToken: quiz.startToken };

  // One request at a time
  async function request(task) {
    if (pending.current) return;
    pending.current = true; setBusy(true);
    try { await task(); } catch (e) { notify(errorText(e), 'error'); }
    pending.current = false; setBusy(false);
  }
  const latest = useRef(submit);
  latest.current = submit;
  const proctor = useProctor({ active: !practice, token, saved, onLimit: () => latest.current(), onBack: () => setConfirm('back') });
  async function submit() {
    if (sent.current) return;
    sent.current = true; setBusy(true); setConfirm(null);
    proctor.stop();
    try {
      await proctor.flush();
      const { data } = await api.post('/attempts/submit', { ...token, answers });
      localStorage.removeItem(store);
      notify('Quiz submitted');
      navigate(`/result/${data.id}`, { replace: true });
    } catch (e) {
      notify(errorText(e), 'error'); sent.current = false; setBusy(false); proctor.resume();
    }
  }
  useEffect(() => {
    if (practice || sent.current) return;
    localStorage.setItem(store, JSON.stringify({ quiz, answers, index, deadline, removed, skipped, warnings: proctor.warnings }));
  }, [answers, index, removed, skipped, proctor.warnings]);

  useEffect(() => {
    if (practice) return;
    const t = setInterval(() => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 250);
    return () => clearInterval(t);
  }, [deadline, practice]);
  const [tried, setTried] = useState(false);
  useEffect(() => { if (left === 0 && !busy && !tried) { setTried(true); submit(); } }, [left, busy, tried]);

  const q = quiz.questions[index];
  const result = checked[index];
  const last = index === quiz.total - 1;
  const setAnswer = (value) => setAnswers((all) => all.map((a, i) => (i === index ? value : a)));

  const choose = (j) => {
    if (!practice) return setAnswer(j);
    request(async () => {
      const { data } = await api.post('/play/check', { ...token, index });
      const right = j === data.answer;
      setAnswer(j);
      setChecked((c) => ({ ...c, [index]: data }));
      setStreak((s) => (right ? s + 1 : 0));
      play(right ? 'right' : 'wrong');
    });
  };
  const fifty = () => request(async () => {
    const { data } = await api.post('/play/fifty', { ...token, index });
    setRemoved({ index, options: data.remove });
    if (data.remove.includes(answers[index])) setAnswer(null);
  });
  const skip = () => {
    setAnswer(null);
    setSkipped((s) => [...new Set([...s, index])]);
    setIndex((index + 1) % quiz.total);
  };
  const open = answers.filter((x) => x === null).length;

  if (done) return (
    <div className="card play result">
      <h2>Practice complete</h2>
      <p>{quiz.questions.filter((_, i) => answers[i] === checked[i]?.answer && checked[i]).length} of {quiz.total} correct</p>
      <Link className="btn" to="/quizzes">Back to quizzes</Link>
    </div>
  );

  const optionClass = (j) => result
    ? (j === result.answer ? 'right' : j === answers[index] ? 'wrong' : '')
    : '';
  const percent = Math.round(((index + 1) / quiz.total) * 100);
  // Portal: covers the whole viewport, outside the animated page wrapper
  return createPortal(
    <div className="arena">
      <div className="arena-inner">
        <header className="arena-top">
          <b className="arena-name">{quiz.title}</b>
          {practice
            ? <span className="pill">{streak >= 3 && <Icon name="fire" />} Streak {streak}</span>
            : <b className={`timer ${left <= 10 ? 'error pulse' : ''}`}><Icon name="timer" /> {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b>}
          <div className="row">
            {!practice && <span className={`pill ${proctor.warnings.length ? 'error' : ''}`}><Icon name="shield" /> Warnings {proctor.warnings.length}/3</span>}
            <SoundToggle />
            {practice && <Link className="btn ghost" to="/quizzes">Exit</Link>}
          </div>
        </header>
        <div className="bar"><progress value={index + 1} max={quiz.total} /><span>{percent}%</span></div>
        <section className="arena-body">
          <p>Question {index + 1} of {quiz.total} <span className={`badge ${q.difficulty}`}>{q.difficulty}</span></p>
          <h2 className="question">{q.text}</h2>
          <div className="options">
            {q.options.map((o, j) => (
              <button key={`${index}-${j}`} className={`option ${optionClass(j)}`} aria-pressed={!practice && answers[index] === j}
                disabled={busy || Boolean(result) || (!practice && left === 0) || (removed?.index === index && removed.options.includes(j))}
                onClick={() => choose(j)}><i>{'ABCD'[j]}</i>{o}</button>
            ))}
          </div>
          {result && <p>{result.explanation}</p>}
        </section>
        {practice ? (
          <footer className="arena-nav end">
            <button className="btn" disabled={!result} onClick={() => (last ? setDone(true) : setIndex(index + 1))}>{last ? 'Finish' : 'Next'}</button>
          </footer>
        ) : <>
          <footer className="arena-nav">
            <button className="btn ghost" disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous</button>
            <div className="row center">
              <button className="btn ghost" disabled={busy || Boolean(removed)} onClick={fifty}>50:50</button>
              <button className="btn ghost" onClick={skip}>Skip</button>
            </div>
            <button className="btn ghost" disabled={last} onClick={() => setIndex(index + 1)}>Next</button>
          </footer>
          <div className="arena-end">
            <div className="palette">{answers.map((a, i) => (
              <button key={i} aria-label={`Question ${i + 1}`} className={`dot ${a !== null ? 'done' : skipped.includes(i) ? 'skipped' : ''} ${i === index ? 'now' : ''}`} onClick={() => setIndex(i)}>{i + 1}</button>
            ))}</div>
            <button className="btn submit" disabled={busy} onClick={() => setConfirm('submit')}>{busy ? 'Please wait…' : 'Submit Quiz'}</button>
          </div>
        </>}
      </div>
      {proctor.modal}
      {confirm && !proctor.modal && (
        <Modal title={confirm === 'back' ? 'Leave the quiz?' : 'Submit your answers?'}>
          <p>{open ? `${open} unanswered. ` : ''}You cannot change answers after submitting.</p>
          <div className="row center">
            <button className="btn ghost" onClick={() => setConfirm(null)}>Stay in Quiz</button>
            <button className="btn" onClick={submit}>{confirm === 'back' ? 'Submit and Exit' : 'Submit'}</button>
          </div>
        </Modal>
      )}
    </div>, document.body);
}

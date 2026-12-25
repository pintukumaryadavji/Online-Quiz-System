import { useEffect, useState } from 'react';
import { play } from './sound';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { api, errorText, useApp, useDebounce, useFetch } from './lib';
import { Icon } from './icons';
import { Async, DailyCard, Empty, Pager, QuizCard, Stat, useCountUp } from './components';

export function Landing() {
  const quizzes = useFetch('/quizzes');
  const board = useFetch('/leaderboard');
  return <>
    <header className="hero">
      <h1>QuizVerse</h1>
      <p>Test what you know against the clock, then see exactly what you missed.</p>
      <div className="row center"><Link className="btn" to="/signup">Get Started</Link><Link className="btn ghost" to="/login">Login</Link></div>
    </header>
    <Async state={quizzes}>{(q) => <>
      <div className="grid">
        <Stat label="Quizzes" value={q.length} />
        <Stat label="Questions" value={q.reduce((n, x) => n + x.bank, 0)} />
        <Stat label="Points per correct answer" value="10+" />
      </div>
      <h2>Categories</h2>
      <div className="grid">{q.map((x) => <div key={x.id} className={`card stat cat-${x.category}`}><Icon name={x.category} className="icon" /><span>{x.category}</span></div>)}</div>
    </>}</Async>
    <h2>How it works</h2>
    <div className="grid">
      <Stat value={<Icon name="timer" />} label="Timed quizzes with auto submit" />
      <Stat value={<Icon name="book" />} label="Explanations for every answer" />
      <Stat value={<Icon name="trophy" />} label="Speed bonus and live rankings" />
    </div>
    <h2>Top players</h2>
    <Async state={board}>{({ items: b }) => b.length
      ? <div className="grid">{b.slice(0, 3).map((u, i) => <Stat key={u._id} value={<Icon name="trophy" className={`m${i}`} />} label={`${u.name}, ${u.points} points`} />)}</div>
      : <Empty>No scores yet. Take the first quiz.</Empty>}</Async>
  </>;
}

export function AuthPage({ signup }) {
  const { user, login, notify } = useApp();
  const from = useLocation().state?.from || '/dashboard';
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (user) return <Navigate to={from} replace />;

  const field = (key, label, type) => (
    <label>{label}<input required type={type} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></label>
  );
  async function submit(e) {
    e.preventDefault();
    if (form.password.length < 6) return setError('Password needs at least 6 characters');
    if (signup && form.password !== form.confirm) return setError('Passwords do not match');
    setBusy(true); setError('');
    try {
      const { data } = await api.post(`/auth/${signup ? 'signup' : 'login'}`, form);
      login(data);
      notify(signup ? 'Account created' : 'Logged in');
    } catch (err) {
      setError(errorText(err)); notify(errorText(err), 'error'); setBusy(false);
    }
  }
  return (
    <form className="card auth" onSubmit={submit}>
      <h2>{signup ? 'Create your account' : 'Welcome back'}</h2>
      {signup && field('name', 'Name', 'text')}
      {field('email', 'Email', 'email')}
      {field('password', 'Password', show ? 'text' : 'password')}
      {signup && field('confirm', 'Confirm password', show ? 'text' : 'password')}
      <button type="button" className="link" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'} password</button>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Sign up' : 'Log in'}</button>
      <Link to={signup ? '/login' : '/signup'}>{signup ? 'I already have an account' : 'Create an account'}</Link>
    </form>
  );
}

export function Quizzes() {
  const state = useFetch('/quizzes');
  const [f, setF] = useState({ search: '', category: '', difficulty: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const search = useDebounce(f.search).toLowerCase();
  return <Async state={state}>{(all) => {
    const shown = all.filter((q) => q.title.toLowerCase().includes(search)
      && (!f.category || q.category === f.category) && (!f.difficulty || q.difficulty === f.difficulty));
    return <>
      <h2>Quizzes</h2>
      <DailyCard />
      <div className="row">
        <input aria-label="Search quizzes" placeholder="Search by name" value={f.search} onChange={set('search')} />
        <select aria-label="Category" value={f.category} onChange={set('category')}>
          <option value="">All categories</option>{[...new Set(all.map((q) => q.category))].map((c) => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Difficulty" value={f.difficulty} onChange={set('difficulty')}>
          <option value="">All difficulties</option><option>Easy</option><option>Medium</option><option>Hard</option>
        </select>
      </div>
      {shown.length ? <div className="grid">{shown.map((q) => <QuizCard key={q.id} quiz={q} />)}</div> : <Empty>No quizzes match. Clear a filter and try again.</Empty>}
    </>;
  }}</Async>;
}

export function Leaderboard() {
  const { user } = useApp();
  const [page, setPage] = useState(1);
  const state = useFetch(`/leaderboard?page=${page}`);
  return <>
    <h2>Leaderboard</h2>
    <Async state={state}>{(data) => !data.items.length ? <Empty>No scores yet.</Empty> : <>
      <div className="grid">{data.page === 1 && data.items.slice(0, 3).map((u, i) => (
        <div key={u._id} className={`card stat medal m${i}`}><Icon name="trophy" /><h3>{u.name}</h3><span>{u.points} points</span></div>
      ))}</div>
      <div className="card scroll"><table>
        <thead><tr><th>Rank</th><th>Name</th><th>Points</th><th>Quizzes</th><th>Average</th></tr></thead>
        <tbody>{data.items.map((u, i) => (
          <tr key={u._id} className={u._id === user?.id ? 'me' : ''}><td>{(data.page - 1) * 10 + i + 1}</td><td>{u.name}</td><td>{u.points}</td><td>{u.played}</td><td>{u.average}%</td></tr>
        ))}</tbody>
      </table></div>
      <Pager data={data} onPage={setPage} />
    </>}</Async>
  </>;
}

function Score({ value }) {
  const shown = useCountUp(value);
  return <div className="circle" style={{ '--p': shown }}><b>{shown}%</b></div>;
}

function Celebrate({ percentage }) {
  useEffect(() => play(percentage >= 60 ? 'right' : 'wrong'), [percentage]);
  if (percentage < 70) return null;
  return <div className="confetti" aria-hidden="true">{Array.from({ length: 70 }, (_, i) => (
    <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 12) / 8}s`, background: `hsl(${(i * 47) % 360} 85% 62%)` }} />
  ))}</div>;
}

export function Result() {
  const { id } = useParams();
  const state = useFetch(`/attempts/${id}`);
  return <Async state={state}>{(r) => <>
    <Celebrate percentage={r.percentage} />
    <div className="card result">
      <Score value={r.percentage} />
      <h2>{r.percentage >= 60 ? 'Pass' : 'Try Again'}</h2>
      <p>{r.quizTitle}</p>
      {r.autoSubmitted && <span className="badge Hard">Auto Submitted - 3 Warnings</span>}
      <p><Icon name="shield" /> Warnings {r.warnings?.length ?? 0}/3</p>
      {r.warnings?.map((w) => <p key={w.at} className="error">{w.reason}, {new Date(w.at).toLocaleTimeString()}</p>)}
    </div>
    <div className="grid">
      <Stat label="Correct" value={r.correct} /><Stat label="Wrong" value={r.wrong} /><Stat label="Unattempted" value={r.unattempted} />
      <Stat label="Time taken" value={`${r.timeTaken}s`} /><Stat label="Points earned" value={r.points} />
      <Stat label="Best streak" value={<>{r.bestStreak >= 3 && <Icon name="fire" />} {r.bestStreak ?? 0}</>} />
      <Stat label="Combo bonus" value={r.combo ?? 0} />
    </div>
    <div className="row center">
      {r.canReplay && <Link className="btn" to={`/quiz/${r.quiz}`}>Play Again</Link>}
      <Link className="btn ghost" to="/dashboard">Go to Dashboard</Link>
      <Link className="btn ghost" to="/leaderboard">View Leaderboard</Link>
    </div>
    <h2>Review</h2>
    {r.review.map((q, i) => (
      <div className="card" key={i}>
        <h3>{i + 1}. {q.text}</h3>
        {q.options.map((o, j) => (
          <div key={j} className={`option ${j === q.answer ? 'right' : j === q.selected ? 'wrong' : ''}`}>
            {o}{j === q.selected && ' (your answer)'}
          </div>
        ))}
        <p>{q.explanation}</p>
      </div>
    ))}
  </>}</Async>;
}

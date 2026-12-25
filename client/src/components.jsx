import { Link, NavLink, Navigate, useLocation } from 'react-router-dom';
import { memo, useEffect, useState } from 'react';
import { Icon } from './icons';
import { useApp, useFetch } from './lib';
import { soundOn, setSound } from './sound';

export const Loader = () => (
  <div className="grid" role="status" aria-label="Loading">{[0, 1, 2].map((i) => <div key={i} className="skeleton" />)}</div>
);
export const Pager = ({ data, onPage }) => data.pages > 1 && (
  <div className="row center">
    <button className="btn ghost" disabled={data.page === 1} onClick={() => onPage(data.page - 1)}>Previous</button>
    <span>Page {data.page} of {data.pages}</span>
    <button className="btn ghost" disabled={data.page >= data.pages} onClick={() => onPage(data.page + 1)}>Next</button>
  </div>
);
export const Empty = ({ children }) => <div className="card empty">{children}</div>;
export const Async = ({ state, children }) =>
  state.loading ? <Loader /> : state.error ? <Empty>{state.error}</Empty> : children(state.data);
export function useCountUp(value) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let frame, begin;
    const step = (now) => {
      begin ??= now;
      const done = Math.min((now - begin) / 1000, 1);
      setShown(Math.round(value * done));
      if (done < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
}
export const Stat = ({ label, value }) => <div className="card stat"><b>{value}</b><span>{label}</span></div>;

export function Protected({ children }) {
  const { user } = useApp();
  const { pathname } = useLocation();
  return user ? children : <Navigate to="/login" state={{ from: pathname }} replace />;
}

export function SoundToggle() {
  const [on, setOn] = useState(soundOn);
  return <button className="btn ghost" aria-pressed={on} aria-label={`Sound ${on ? 'on' : 'off'}`} onClick={() => { setSound(!on); setOn(!on); }}><Icon name={on ? 'sound' : 'mute'} /></button>;
}

export function DailyCard() {
  const { data } = useFetch('/daily');
  if (!data) return null;
  return (
    <div className="card line">
      <div><h3>Daily Challenge</h3><p>{data.date}: 10 mixed questions, double points</p></div>
      {data.attempt
        ? <span className="row"><Link className="btn ghost" to={`/result/${data.attempt}`}>View result</Link><Link className="btn ghost" to="/quiz/daily?mode=practice">Practise it</Link></span>
        : <Link className="btn" to="/quiz/daily?mode=exam">Play today</Link>}
    </div>
  );
}

export function Navbar() {
  const { user, logout } = useApp();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <nav>
      <Link to="/" className="brand">QuizVerse</Link>
      <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="menu" /></button>
      <div className={`links ${open ? 'open' : ''}`} onClick={(e) => e.target.closest('a') && setOpen(false)}>
        <SoundToggle />
        {user ? <>
          <NavLink to="/dashboard">Dashboard</NavLink>
          <NavLink to="/quizzes">Quizzes</NavLink>
          <NavLink to="/leaderboard">Leaderboard</NavLink>
          <NavLink to="/history">History</NavLink>
          <NavLink to="/profile">Profile</NavLink>
          {user.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
          <span className="user"><i className="avatar">{user.name[0].toUpperCase()}</i>{user.name}</span>
          <button className="btn ghost" onClick={logout}>Logout</button>
        </> : <>
          <NavLink to="/leaderboard">Leaderboard</NavLink>
          <NavLink to="/login">Login</NavLink>
          <Link className="btn" to="/signup">Get Started</Link>
        </>}
      </div>
    </nav>
  );
}
export const Footer = () => <footer>QuizVerse. Built with React, Express and MongoDB.</footer>;

export const QuizCard = memo(({ quiz }) => (
  <article className={`card quiz cat-${quiz.category}`}>
    <Icon name={quiz.category} className="icon" />
    <h3>{quiz.title}</h3>
    <p>{quiz.total} questions, {Math.ceil(quiz.timeLimit / 60)} min</p>
    <span className={`badge ${quiz.difficulty}`}>{quiz.difficulty}</span>
    <Link className="btn" to={`/quiz/${quiz.id}`}>Start Quiz</Link>
  </article>
));

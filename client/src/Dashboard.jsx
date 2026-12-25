import { lazy, memo, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp, useFetch } from './lib';
import { Async, Empty, Loader, useCountUp } from './components';
import { Icon } from './icons';

const Chart = lazy(() => import('./Chart'));
const IST = 19800000; // the daily challenge resets at midnight India time

function Countdown() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return new Date(86400000 - ((now + IST) % 86400000)).toISOString().slice(11, 19);
}

const StatCard = memo(({ label, value, icon, glow, suffix = '' }) => (
  <div className="card stat" style={{ '--glow': glow }}>
    <Icon name={icon} /><b>{useCountUp(value)}{suffix}</b><span>{label}</span>
  </div>
));

const CategoryCard = memo(({ name, quizzes, best }) => (
  <div className={`card stat cat-${name}`}>
    <Icon name={name} className="icon" />
    <h3>{name}</h3>
    <p>{quizzes.reduce((n, q) => n + q.bank, 0)} questions</p>
    <p>{best === undefined ? 'Not played yet' : `My best ${best}%`}</p>
    <Link className="btn" to={quizzes.length === 1 ? `/quiz/${quizzes[0].id}` : '/quizzes'}>Play</Link>
  </div>
));

export default function Dashboard() {
  const { user } = useApp();
  const stats = useFetch('/attempts/stats');
  const quizzes = useFetch('/quizzes');
  const daily = useFetch('/daily');
  const recent = useFetch('/attempts/my?limit=5');
  const board = useFetch('/leaderboard?limit=5');

  return <Async state={stats}>{(s) => <>
    <div className="card banner">
      <div>
        <h1>Welcome back, {user.name}</h1>
        <p><span className="pill">Level {Math.floor(s.points / 100) + 1}</span> {100 - (s.points % 100)} points to the next level</p>
        <progress aria-label="Level progress" value={s.points % 100} max="100" />
      </div>
      {daily.data && <div>
        {daily.data.attempt
          ? <Link className="btn ghost" to={`/result/${daily.data.attempt}`}>View today’s result</Link>
          : <Link className="btn submit" to="/quiz/daily?mode=exam">Daily Challenge</Link>}
        <p>{daily.data.attempt ? 'Next challenge in' : 'Ends in'} <Countdown /></p>
      </div>}
    </div>

    <div className="grid cards">
      <StatCard label="Total Points" value={s.points} icon="trophy" glow="#e6c36a" />
      <StatCard label="Quizzes Played" value={s.count} icon="book" glow="#4a90e2" />
      <StatCard label="Average Score" value={s.average} suffix="%" icon="timer" glow="#4fd8f5" />
      <StatCard label="Best Score" value={s.best} suffix="%" icon="shield" glow="#5fd46a" />
      <StatCard label="Current Streak (days)" value={s.streak} icon="fire" glow="#ff9b45" />
    </div>

    <h2>Performance, last 7 attempts</h2>
    {s.last7.length ? <Suspense fallback={<Loader />}><Chart data={s.last7} /></Suspense> : <Empty>Play a quiz to see your graph.</Empty>}

    <h2>Categories</h2>
    <Async state={quizzes}>{(list) => <div className="grid cards">
      {[...new Set(list.map((q) => q.category))].map((c) => (
        <CategoryCard key={c} name={c} quizzes={list.filter((q) => q.category === c)} best={s.bestBy[c]} />
      ))}
    </div>}</Async>

    <div className="two">
      <section>
        <h2>Recent attempts</h2>
        <Async state={recent}>{({ items }) => items.length ? items.map((a) => (
          <Link className="card line" key={a._id} to={`/result/${a._id}`}>
            <b>{a.quizTitle}</b><span className="pill">{a.percentage}%</span><span>{new Date(a.createdAt).toLocaleDateString()}</span>
          </Link>
        )) : <Empty>No attempts yet.</Empty>}</Async>
      </section>
      <section>
        <h2>Top 5</h2>
        <Async state={board}>{({ items }) => <div className="card scroll">
          <table><tbody>{items.map((u, i) => (
            <tr key={u._id} className={u._id === user.id ? 'me' : ''}><td>{i + 1}</td><td>{u.name}</td><td>{u.points} points</td></tr>
          ))}</tbody></table>
          <p>{s.rank ? `Your rank: ${s.rank}` : 'Play a quiz to get a rank.'}</p>
          <Link className="btn ghost" to="/leaderboard">View Full</Link>
        </div>}</Async>
      </section>
    </div>

    <h2>Achievements</h2>
    <div className="grid cards">{Object.entries(s.badges).map(([name, earned]) => (
      <div key={name} className={`card stat ${earned ? 'earned' : 'locked'}`}>
        <Icon name={earned ? 'trophy' : 'lock'} className="icon" /><span>{name}</span>
      </div>
    ))}</div>
  </>}</Async>;
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorText, useApp, useFetch } from './lib';
import { Async, Empty, Pager, Stat } from './components';

export function History() {
  const [page, setPage] = useState(1);
  const state = useFetch(`/attempts/my?page=${page}`);
  return <>
    <h2>My history</h2>
    <Async state={state}>{(data) => data.items.length ? <>{data.items.map((a) => (
      <Link className="card line" key={a._id} to={`/result/${a._id}`}>
        <b>{a.quizTitle}</b>
        <span>{new Date(a.createdAt).toLocaleString()}</span>
        <span>Score {a.correct}/{a.correct + a.wrong + a.unattempted} ({a.percentage}%)</span>
        <span>{a.timeTaken}s</span>
        <span className={a.warnings?.length ? 'error' : ''}>Warnings {a.warnings?.length ?? 0}/3</span>
      </Link>
    ))}<Pager data={data} onPage={setPage} /></> : <Empty>No attempts yet. <Link to="/quizzes">Take a quiz</Link></Empty>}</Async>
  </>;
}

export function Profile() {
  const { user, setUser, notify } = useApp();
  const stats = useFetch('/attempts/stats');
  const [name, setName] = useState(user.name);
  const [pass, setPass] = useState({ oldPassword: '', newPassword: '' });

  const send = (url, body, done) => async (e) => {
    e.preventDefault();
    try { const { data } = await api.put(url, body); done(data); }
    catch (err) { notify(errorText(err), 'error'); }
  };
  const input = (key, label) => (
    <label>{label}<input type="password" required minLength={key === 'newPassword' ? 6 : undefined}
      value={pass[key]} onChange={(e) => setPass({ ...pass, [key]: e.target.value })} /></label>
  );

  return <>
    <h2>{user.name}</h2>
    <p>{user.email}, joined {new Date(user.createdAt).toLocaleDateString()}</p>
    <Async state={stats}>{(s) => <div className="grid">
      <Stat label="Total points" value={s.points} />
      <Stat label={`${100 - (s.points % 100)} points to next level`} value={`Level ${Math.floor(s.points / 100) + 1}`} />
      <Stat label="Quizzes played" value={s.count} />
      <Stat label="Average score" value={`${s.average}%`} />
      <Stat label="Best score" value={`${s.best}%`} />
    </div>}</Async>
    <div className="grid">
      <form className="card stack" onSubmit={send('/auth/profile', { name }, (u) => { setUser(u); notify('Name saved'); })}>
        <h3>Edit name</h3>
        <label>Name<input required maxLength="50" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <button className="btn">Save name</button>
      </form>
      <form className="card stack" onSubmit={send('/auth/change-password', pass, () => { setPass({ oldPassword: '', newPassword: '' }); notify('Password changed'); })}>
        <h3>Change password</h3>
        {input('oldPassword', 'Old password')}
        {input('newPassword', 'New password')}
        <button className="btn">Change password</button>
      </form>
    </div>
  </>;
}

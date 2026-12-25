import { useState } from 'react';
import { api, errorText, useApp, useFetch } from './lib';
import { Async, Empty, Pager } from './components';

const levels = ['Easy', 'Medium', 'Hard'];
const newQuestion = () => ({ text: '', options: ['', '', '', ''], answer: 0, explanation: '', difficulty: 'Easy' });
const newQuiz = () => ({ title: '', category: '', difficulty: 'Easy', timeLimit: 300, questions: [newQuestion()] });

export default function Admin() {
  const [version, setVersion] = useState(0);
  const [draft, setDraft] = useState(null);
  const { notify } = useApp();
  const state = useFetch(`/quizzes?v=${version}`);
  const refresh = () => { setDraft(null); setVersion(version + 1); };
  const run = async (task) => { try { await task(); } catch (e) { notify(errorText(e), 'error'); } };

  const edit = (id) => run(async () => setDraft((await api.get(`/quizzes/${id}/full`)).data));
  const remove = (q) => window.confirm(`Delete "${q.title}"?`) && run(async () => {
    await api.delete(`/quizzes/${q.id}`); notify('Quiz deleted'); refresh();
  });
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await (draft._id ? api.put(`/quizzes/${draft._id}`, draft) : api.post('/quizzes', draft));
      notify('Quiz saved'); refresh();
    });
  };

  if (draft) return <Editor quiz={draft} onChange={setDraft} onSave={save} onCancel={() => setDraft(null)} />;
  return <>
    <div className="line"><h2>Manage quizzes</h2><button className="btn" onClick={() => setDraft(newQuiz())}>Create quiz</button></div>
    <Async state={state}>{(list) => list.length ? list.map((q) => (
      <div className="card line" key={q.id}>
        <b>{q.title}</b><span>{q.bank} questions in bank, {q.difficulty}</span>
        <span className="row">
          <button className="btn ghost" onClick={() => edit(q.id)}>Edit</button>
          <button className="btn ghost" onClick={() => remove(q)}>Delete</button>
        </span>
      </div>
    )) : <Empty>No quizzes. Create the first one.</Empty>}</Async>
    <Attempts />
  </>;
}

function Attempts() {
  const [page, setPage] = useState(1);
  const state = useFetch(`/admin/attempts?page=${page}`);
  return <>
    <h2>Attempt warnings</h2>
    <Async state={state}>{(data) => <>
      <div className="card scroll"><table>
        <thead><tr><th>User</th><th>Quiz</th><th>Score</th><th>Warnings</th><th>Reasons</th></tr></thead>
        <tbody>{data.items.map((x) => (
          <tr key={x._id}><td title={x.user?.email}>{x.user?.name ?? 'Deleted'}</td><td>{x.quizTitle}</td><td>{x.percentage}%</td>
            <td className={x.warnings?.length ? 'error' : ''}>{x.warnings?.length ?? 0}/3{x.autoSubmitted && ' (auto submitted)'}</td>
            <td>{x.warnings?.map((w) => w.reason).join(', ')}</td></tr>
        ))}</tbody>
      </table></div>
      <Pager data={data} onPage={setPage} />
    </>}</Async>
  </>;
}

function Editor({ quiz, onChange, onSave, onCancel }) {
  const set = (patch) => onChange({ ...quiz, ...patch });
  const setQ = (i, patch) => set({ questions: quiz.questions.map((q, n) => (n === i ? { ...q, ...patch } : q)) });
  const field = (label, value, change, props) => (
    <label>{label}<input required value={value} onChange={(e) => change(e.target.value)} {...props} /></label>
  );
  return (
    <form className="stack" onSubmit={onSave}>
      <h2>{quiz._id ? 'Edit quiz' : 'Create quiz'}</h2>
      <div className="card stack">
        {field('Title', quiz.title, (title) => set({ title }))}
        {field('Category', quiz.category, (category) => set({ category }))}
        {field('Time limit in seconds', quiz.timeLimit, (timeLimit) => set({ timeLimit }), { type: 'number', min: 30 })}
        <label>Difficulty<select value={quiz.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
          {levels.map((l) => <option key={l}>{l}</option>)}</select></label>
      </div>
      {quiz.questions.map((q, i) => (
        <div className="card stack" key={i}>
          <h3>Question {i + 1}</h3>
          {field('Question', q.text, (text) => setQ(i, { text }))}
          {q.options.map((o, j) => <div key={j}>{field(`Option ${j + 1}`, o, (v) => setQ(i, { options: q.options.map((x, n) => (n === j ? v : x)) }))}</div>)}
          <label>Difficulty<select value={q.difficulty} onChange={(e) => setQ(i, { difficulty: e.target.value })}>
            {levels.map((l) => <option key={l}>{l}</option>)}</select></label>
          <label>Correct answer<select value={q.answer} onChange={(e) => setQ(i, { answer: Number(e.target.value) })}>
            {[0, 1, 2, 3].map((n) => <option key={n} value={n}>Option {n + 1}</option>)}</select></label>
          {field('Explanation', q.explanation || '', (explanation) => setQ(i, { explanation }))}
          {quiz.questions.length > 1 && <button type="button" className="btn ghost" onClick={() => set({ questions: quiz.questions.filter((_, n) => n !== i) })}>Remove question</button>}
        </div>
      ))}
      <div className="row">
        <button type="button" className="btn ghost" onClick={() => set({ questions: [...quiz.questions, newQuestion()] })}>Add question</button>
        <button className="btn">Save quiz</button>
        <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

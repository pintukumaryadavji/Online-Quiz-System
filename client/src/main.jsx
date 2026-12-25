import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './lib';
import { Footer, Loader, Navbar, Protected } from './components';
import Effects from './effects';
import './index.css';

const named = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const pages = () => import('./pages');
const account = () => import('./Account');
const Dashboard = lazy(() => import('./Dashboard'));
const [AuthPage, Landing, Leaderboard, Quizzes, Result] =
  ['AuthPage', 'Landing', 'Leaderboard', 'Quizzes', 'Result'].map((n) => named(pages, n));
const History = named(account, 'History');
const Profile = named(account, 'Profile');
const Play = lazy(() => import('./Play'));
const Admin = lazy(() => import('./Admin'));
import { play } from './sound';

document.addEventListener('click', (e) => e.target.closest('button, .btn') && play('click'));

function App() {
  const { ready, user } = useApp();
  const { pathname } = useLocation();
  if (!ready) return <Loader />;
  const guard = (page) => <Protected>{page}</Protected>;
  return <>
    <Effects />
    <Navbar />
    <main>
      <Suspense fallback={<Loader />}><div className="page" key={pathname}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<AuthPage key="login" />} />
        <Route path="/signup" element={<AuthPage key="signup" signup />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/dashboard" element={guard(<Dashboard />)} />
        <Route path="/quizzes" element={guard(<Quizzes />)} />
        <Route path="/quiz/:id" element={guard(<Play />)} />
        <Route path="/result/:id" element={guard(<Result />)} />
        <Route path="/history" element={guard(<History />)} />
        <Route path="/profile" element={guard(<Profile />)} />
        <Route path="/admin" element={guard(user?.role === 'admin' ? <Admin /> : <Navigate to="/dashboard" replace />)} />
        <Route path="*" element={<Landing />} />
      </Routes>
      </div></Suspense>
    </main>
    <Footer />
  </>;
}
createRoot(document.getElementById('root')).render(<BrowserRouter><AppProvider><App /></AppProvider></BrowserRouter>);

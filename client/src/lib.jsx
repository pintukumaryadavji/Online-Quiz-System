import axios from 'axios';
import { createContext, useContext, useEffect, useState } from 'react';

export const api = axios.create({ baseURL: '/api' });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
export const errorText = (e) => e.response?.data?.message || 'Cannot reach the server';

const Context = createContext();
export const useApp = () => useContext(Context);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!localStorage.getItem('token'));
  const [toast, setToast] = useState(null);
  const notify = (text, type = 'success') => setToast({ text, type });
  const logout = () => { localStorage.removeItem('token'); setUser(null); };
  const login = ({ token, user }) => { localStorage.setItem('token', token); setUser(user); };

  useEffect(() => {
    const id = api.interceptors.response.use(null, (e) => {
      if (e.response?.status === 401 && e.config.url !== '/auth/login') logout();
      return Promise.reject(e);
    });
    if (!ready) api.get('/auth/profile').then((r) => setUser(r.data)).catch((e) => notify(errorText(e), 'error')).finally(() => setReady(true));
    return () => api.interceptors.response.eject(id);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <Context.Provider value={{ user, setUser, ready, login, logout, notify }}>
      {children}
      {toast && <div role="status" className={`toast ${toast.type}`}>{toast.text}</div>}
    </Context.Provider>
  );
}

// The quiz list changes rarely: keep it for a minute
const cache = new Map();
const cached = (url) => {
  const hit = cache.get(url);
  return hit && Date.now() - hit.at < 60000 ? { data: hit.data } : null;
};
api.interceptors.response.use((res) => {
  if (res.config.method !== 'get' && res.config.url.startsWith('/quizzes')) cache.clear();
  return res;
});

export function useFetch(url) {
  const [state, setState] = useState(() => cached(url) || { loading: true });
  useEffect(() => {
    const hit = cached(url);
    if (hit) return setState(hit);
    let live = true;
    setState({ loading: true });
    api.get(url).then((r) => {
      if (url === '/quizzes') cache.set(url, { data: r.data, at: Date.now() });
      if (live) setState({ data: r.data });
    }).catch((e) => live && setState({ error: errorText(e) }));
    return () => { live = false; };
  }, [url]);
  return state;
}

export function useDebounce(value, delay = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return settled;
}

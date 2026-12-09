import { useQuery } from '@tanstack/react-query';
import { Navigate, Outlet, useLocation } from 'react-router';
import api from './lib/api.js';
import { usePhotosRealtime } from './lib/socket.js';
import Header from './components/Header.jsx';
import UserList from './components/UserList.jsx';

export default function App() {
  const location = useLocation();
  const isLoginRoute = location.pathname === '/login-register';
  const session = useQuery({ queryKey: ['session'], queryFn: async () => (await api.get('/admin/me')).data, retry: false });
  usePhotosRealtime(!isLoginRoute && Boolean(session.data));
  if (isLoginRoute) return <><Header user={null} /><Outlet /></>;
  if (session.isPending) return <div className="screen-state">Checking your session...</div>;
  if (session.isError) { console.warn('[frontend] Session restoration failed; redirecting to login.'); return <Navigate to="/login-register" replace />; }
  return <><Header user={session.data} /><div className="app-layout"><aside><UserList /></aside><main><Outlet /></main></div></>;
}

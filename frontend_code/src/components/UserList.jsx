import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router';
import api from '../lib/api.js';

export default function UserList() {
  const location = useLocation();
  const users = useQuery({ queryKey: ['users'], queryFn: async () => (await api.get('/user/list')).data });
  if (users.isPending) return <div className="side-state">Loading people...</div>;
  if (users.isError) { console.error('[frontend] User list query failed.', users.error.response?.data || users.error.message); return <div><p className="error-text">Unable to load users.</p><button className="retry-button" type="button" onClick={() => users.refetch()}>Try again</button></div>; }
  if (!Array.isArray(users.data)) { console.error('[frontend] User list response was not an array.', users.data); return <div><p className="error-text">The user directory returned an unexpected response.</p><button className="retry-button" type="button" onClick={() => users.refetch()}>Try again</button></div>; }
  return <nav aria-label="Users"><h2>People</h2>{users.data.map((user) => <Link className={`user-link${location.pathname.startsWith(`/users/${user._id}`) ? ' active' : ''}`} key={user._id} to={`/users/${user._id}`}>{user.first_name} {user.last_name}</Link>)}</nav>;
}

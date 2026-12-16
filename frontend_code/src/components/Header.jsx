import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import api from '../lib/api.js';
import AddPhotoDialog from './AddPhotoDialog.jsx';

export default function Header({ user }) {
  const [addPhotoOpen, setAddPhotoOpen] = useState(false);
  const navigate = useNavigate(); const queryClient = useQueryClient();
  const logout = useMutation({ mutationFn: () => api.post('/admin/logout'), onSuccess: () => { console.info('[frontend] Logout succeeded.'); queryClient.clear(); navigate('/login-register', { replace: true }); }, onError: (error) => { console.error('[frontend] Logout failed.', error.response?.data || error.message); queryClient.clear(); } });
  return <><header className="topbar"><Link className="brand" to={user ? '/' : '/login-register'}><span className="brand-mark">P</span> PhotoSharing</Link>{user ? <div className="account"><span>Hi {user.first_name}</span><button type="button" className="secondary-button" onClick={() => setAddPhotoOpen(true)}>Add photo</button><button type="button" onClick={() => logout.mutate()} disabled={logout.isPending}>{logout.isPending ? 'Logging out...' : 'Logout'}</button></div> : <span className="account-label">Sign in to continue</span>}</header>{user && <AddPhotoDialog user={user} open={addPhotoOpen} onClose={() => setAddPhotoOpen(false)} />}</>;
}

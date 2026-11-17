import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import api from '../lib/api.js';

const emptyRegistration = { login_name: '', password: '', first_name: '', last_name: '', location: '', description: '', occupation: '' };
function errorMessage(error) { return error.response?.data?.error || error.response?.data?.message || 'Something went wrong. Please try again.'; }

export default function LoginRegister() {
  const navigate = useNavigate(); const queryClient = useQueryClient(); const [login, setLogin] = useState({ login_name: '', password: '' }); const [registration, setRegistration] = useState(emptyRegistration); const [notice, setNotice] = useState('');
  const loginMutation = useMutation({ mutationFn: async () => (await api.post('/admin/login', login)).data, onSuccess: (user) => { queryClient.setQueryData(['session'], user); navigate(`/users/${user._id}`); }, onError: (error) => setNotice(errorMessage(error)) });
  const registrationMutation = useMutation({ mutationFn: async () => (await api.post('/user', registration)).data, onSuccess: () => { setNotice('Registration successful. Please log in.'); setRegistration(emptyRegistration); }, onError: (error) => setNotice(errorMessage(error)) });
  function update(setter) { return (event) => setter((current) => ({ ...current, [event.target.name]: event.target.value })); }
  return <main className="auth-shell"><section className="auth-card"><p className="eyebrow">PhotoSharing</p><h1>Welcome back</h1>{notice && <p className="form-error" role="alert">{notice}</p>}<form onSubmit={(event) => { event.preventDefault(); setNotice(''); loginMutation.mutate(); }}><h2>Log in</h2><label>Login name<input name="login_name" value={login.login_name} onChange={update(setLogin)} required /></label><label>Password<input name="password" type="password" value={login.password} onChange={update(setLogin)} required /></label><button type="submit" disabled={loginMutation.isPending}>{loginMutation.isPending ? 'Logging in...' : 'Log in'}</button></form><form className="register-form" onSubmit={(event) => { event.preventDefault(); setNotice(''); registrationMutation.mutate(); }}><h2>Create an account</h2>{[['login_name','Login name'],['password','Password'],['first_name','First name'],['last_name','Last name'],['location','Location'],['occupation','Occupation'],['description','Description']].map(([name, label]) => <label key={name}>{label}<input name={name} type={name === 'password' ? 'password' : 'text'} value={registration[name]} onChange={update(setRegistration)} required={['login_name','password','first_name','last_name'].includes(name)} /></label>)}<button className="secondary-button" type="submit" disabled={registrationMutation.isPending}>{registrationMutation.isPending ? 'Creating...' : 'Register'}</button></form></section></main>;
}

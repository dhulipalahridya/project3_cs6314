import React from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, RouterProvider } from 'react-router';
import App from './App.jsx';
import LoginRegister from './pages/LoginRegister.jsx';
import SearchPage from './pages/SearchPage.jsx';
import UserDetail from './pages/UserDetail.jsx';
import UserPhotos from './pages/UserPhotos.jsx';
import { queryClient } from './queryClient.js';
import './styles.css';

const router = createBrowserRouter([{ path: '/', element: <App />, children: [
  { path: 'login-register', element: <LoginRegister /> },
  { index: true, element: <SearchPage /> },
  { path: 'users', element: <SearchPage /> },
  { path: 'users/:userId', element: <UserDetail /> },
  { path: 'users/:userId/photos', element: <UserPhotos /> },
] }]);

createRoot(document.getElementById('root')).render(<React.StrictMode><QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider></React.StrictMode>);

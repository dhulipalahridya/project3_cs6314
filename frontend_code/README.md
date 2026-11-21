# Project 3 Frontend

This folder contains the React frontend for Project 3. It expects the Project 3 Express API to run at `http://localhost:3001` and the Vite frontend to run at `http://localhost:3000`.

## Run

From this folder:

```powershell
npm install
npm run dev
```

The frontend uses `GET /admin/me` to restore the server session. Seed login credentials are supplied by the backend loader; for example, `took` / `weak`.

The frontend uses TanStack Query for server state, Axios with credentials for session cookies, React Router for navigation, and cache invalidation after login, logout, registration, and comments.

## Browser diagnostics

The frontend logs API requests and failures in the browser console with a `[frontend]` prefix. This makes it easy to verify session restoration, authentication failures, photo loading, comment validation, and comment mutation errors during review.

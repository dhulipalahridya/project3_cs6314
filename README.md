# Project 3 PhotoSharing App

This project contains the Express/MongoDB backend at the repository root and the React/TanStack Query frontend in `frontend_code/`.

## Requirements

- Node.js 20.19+ or 22.12+
- MongoDB running locally on port 27017

## Environment

Copy `.env.example` to `.env` and replace the session secret:

```dotenv
MONGO_URL=mongodb://127.0.0.1:27017/project3
SESSION_SECRET=replace-with-a-long-random-local-secret
CLIENT_ORIGIN=http://localhost:3000
PORT=3001
VITE_API_URL=http://localhost:3001
```

The `.env` file is ignored by Git. Never commit real secrets.

## Install

From the project root:

```powershell
npm install
cd test
npm install
cd ..
```

## Load the database

Make sure MongoDB is running, then reset and seed the Project 3 database:

```powershell
node loadDatabase.js
```

Seed accounts use the lowercase last name as the login name and `weak` as the coursework password. For example:

```text
login_name: took
password: weak
```

## Start the application

Use separate terminals from the repository root.

Terminal 1 — backend:

```powershell
npm run server
```

Terminal 2 — frontend:

```powershell
npm run client
```

Open [http://localhost:3000](http://localhost:3000). The frontend calls the backend at `http://localhost:3001` with credentialed session requests.

You can also start both processes together:

```powershell
npm run dev
```

## Verification

From the project root:

```powershell
npm run lint
npm run build
```

Run the API tests while the backend is running:

```powershell
cd test
npm test
```

The application flow to verify is: logged-out redirect, login, profile/photo loading, browser refresh with the session preserved, posting a comment, and logout removing access to protected views.

## Frontend structure

The React app is in `frontend_code/` and uses:

- `src/lib/api.js` for the shared Axios client with `withCredentials: true`
- TanStack Query for session, user, photo, login, logout, registration, and comment server state
- React Router for login, profile, photo, and protected navigation
- `public/images/` for photo assets

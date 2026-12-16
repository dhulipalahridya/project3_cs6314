# Project 4 PhotoSharing App

This project contains the Express/MongoDB backend at the repository root and
the React/TanStack Query frontend in `frontend_code/`. It is the CS 6314 course
project: Project 3 built the authenticated photo-sharing app, and Project 4 adds
Mongo-backed sessions, Docker packaging, Cloudinary direct uploads, photo likes,
and Socket.IO photo notifications.

## Project links

| What | Link |
| --- | --- |
| Repository | https://github.com/dhulipalahridya/project3_cs6314 |
| Deployed frontend (Vercel) | `https://your-app.vercel.app` |
| Deployed backend (Render) | `https://your-render-service.onrender.com` |

The two deployment links are placeholders until the hosts are created; replace
them with the real Vercel and Render addresses once the deployments in
[Deploying the frontend to Vercel](#deploying-the-frontend-to-vercel) are live.

## Requirements

- Node.js 20.19+ or 22.12+
- MongoDB running locally on port 27017

## Environment

Copy `.env.example` to `.env` and replace the session secret:

```dotenv
MONGO_URL=mongodb://127.0.0.1:27017/project4
SESSION_SECRET=replace-with-a-long-random-local-secret
CLIENT_ORIGIN=http://localhost:3000
PORT=3001
VITE_API_URL=http://localhost:3001
CLOUDINARY_CLOUD_NAME=your-cloud-name
VITE_CLOUDINARY_CLOUD_NAME=your-cloud-name
VITE_CLOUDINARY_PRESET=your-unsigned-upload-preset
VITE_SOCKET_URL=http://localhost:3001
```

The Cloudinary and Socket.IO variables are explained in
[Cloudinary direct upload](#cloudinary-direct-upload) and
[Likes and real-time updates](#likes-and-real-time-updates).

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

Make sure MongoDB is running, then reset and seed the Project 4 database
(`project4` by default):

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

The application flow to verify is: logged-out redirect, login, profile/photo loading, browser refresh with the session preserved, posting a comment, uploading a photo, liking it in a second browser and watching the count update through the Socket.IO refresh, and logout removing access to protected views.

## Frontend structure

The React app is in `frontend_code/` and uses:

- `src/lib/api.js` for the shared Axios client with `withCredentials: true`
- TanStack Query for session, user, photo, login, logout, registration, and comment server state
- React Router for login, profile, photo, and protected navigation
- `public/images/` for photo assets

## Project 4 platform setup

Project 4 adds Mongo-backed sessions, Docker, Socket.IO photo notifications,
and authenticated like/unlike requests. Add the following variables to a local
`.env` file, using real local, Atlas, or deployment values as appropriate:

```text
MONGO_URL=
SESSION_SECRET=
CLIENT_ORIGIN=http://localhost:3000
PORT=3001
VITE_API_URL=http://localhost:3001
CLOUDINARY_CLOUD_NAME=
VITE_CLOUDINARY_CLOUD_NAME=
VITE_CLOUDINARY_PRESET=
VITE_SOCKET_URL=http://localhost:3001
```

The backend exposes `GET /health`, `POST /photos/:photoId/like`, and Socket.IO
`photosChanged` notifications. The notification carries no photo or user data;
clients refetch their photo queries after receiving it.

## Docker verification

The Dockerfile builds the Express backend from the repository root. MongoDB and
all secrets are supplied at runtime rather than baked into the image:

```powershell
docker build -t photo-app-backend .
docker run --rm -p 3001:3001 --env-file .env photo-app-backend
```

With the container running, verify readiness at
`http://localhost:3001/health`. The frontend can still run separately with
`npm run client`.

## Continuous integration

`.github/workflows/main.yml` runs on pull requests targeting `main` and pushes
to `main`. It installs both dependency sets with `npm ci`, runs lint and build,
seeds an isolated MongoDB service, starts the backend, and runs the complete
Mocha integration suite. Do not merge a pull request while this check is
failing.

Atlas and deployment credentials must be configured in the hosting platform or
GitHub Actions secrets. Never commit `.env`, passwords, Cloudinary secrets, or
session secrets.

## Cloudinary direct upload

The browser uploads photos straight to Cloudinary; the image bytes never pass
through Express. Create a free Cloudinary account, then under **Settings →
Upload → Upload presets** add an **unsigned** preset that allows JPEG, PNG, and
WebP files up to 5 MB. Set these variables in `.env`:

```text
CLOUDINARY_CLOUD_NAME=your-cloud-name
VITE_CLOUDINARY_CLOUD_NAME=your-cloud-name
VITE_CLOUDINARY_PRESET=your-unsigned-upload-preset
```

`CLOUDINARY_CLOUD_NAME` is read by the server to validate upload URLs;
`VITE_` values are baked into the frontend at build time, so restart
`npm run client` (or rebuild) after changing them.

Flow: the **Add photo** button in the top bar opens a dialog that checks the
file type and the 5 MB limit, posts the file to
`https://api.cloudinary.com/v1_1/<cloud>/image/upload` with the preset, then
sends the returned `secure_url` to `POST /photos`.

`POST /photos` (authenticated) accepts `{ "url": "<Cloudinary URL>" }` and
returns `201` with the created photo (`_id`, `user_id`, `file_name`,
`date_time`, `comments`, `likes`). The owner always comes from the session and
is never taken from the request body. `401` means no session; `400` means the
URL is missing or not an HTTPS URL on this app's own Cloudinary cloud under
`/image/upload/` with a `.jpg`, `.jpeg`, `.png`, or `.webp` file. Invalid
uploads are rejected so the photo grid can never be pointed at arbitrary
external content.

The Mocha upload tests (`test/photoApiTest.js`) need the same
`CLOUDINARY_CLOUD_NAME`. They read it from the environment or from the root
`.env`, so the CI workflow must provide it as an environment variable for the
seed, server, and test steps.

## Likes and real-time updates

Each photo in the user's album shows a like button with its current count.
Clicking it sends `POST /photos/:photoId/like`, which toggles the current
user's id in the photo's `likes` array. The button is disabled while its
request is pending and shows the server's error message if the request fails.

The frontend connects to `VITE_SOCKET_URL` with `socket.io-client` while a
session is active. The server emits `photosChanged` (no payload) after likes,
comments, and uploads; the client invalidates the `['photos']` queries, and it
does so again after every reconnect so events missed while offline still
arrive.

## Deploying the frontend to Vercel

`vercel.json` at the repository root proxies `/api/*` to the backend before
the single-page-app fallback, so browser requests and the session cookie stay
same-origin and deep links such as `/users/<id>/photos` load correctly.

1. Import the repository into Vercel with the **Root Directory** left at the
   repository root. The build command is `npm run build` and the output
   directory is `frontend_code/dist`; both are set in `vercel.json`.
2. Replace `YOUR-RENDER-SERVICE.onrender.com` in the `/api/:path*` rewrite
   destination with the deployed Render hostname, then redeploy.
3. Add these environment variables in Vercel (Production and Preview) before
   building:

   ```text
   VITE_API_URL=/api
   VITE_CLOUDINARY_CLOUD_NAME=your-cloud-name
   VITE_CLOUDINARY_PRESET=your-unsigned-upload-preset
   VITE_SOCKET_URL=https://your-render-service.onrender.com
   ```

   `VITE_API_URL=/api` is important: it sends API calls through the Vercel
   proxy instead of calling Render directly, which avoids third-party cookie
   rules. Only `VITE_` variables reach the browser; never put the session
   secret there.
4. On the backend host, set `NODE_ENV=production` (secure session cookies),
   `CLIENT_ORIGIN=https://your-app.vercel.app`, `MONGO_URL`, `SESSION_SECRET`,
   and `CLOUDINARY_CLOUD_NAME`.
5. Verify the deployment: open a deep link directly, log in, refresh, upload a
   photo, like it in two browsers and watch the count update, then log out.

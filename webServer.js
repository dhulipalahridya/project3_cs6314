import 'dotenv/config';
import express from 'express';
import session from 'express-session';
import cors from 'cors';
import mongoose from 'mongoose';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import MongoStore from 'connect-mongo';

// Route modules — logic lives in controllers, not here
import adminRoutes from './routes/admin.js';
import userRoutes from './routes/user.js';
import photoRoutes from './routes/photos.js';
import commentRoutes from './routes/comments.js';

const app = express();
const httpServer = createServer(app);
const port = process.env.PORT || 3001;
const mongoUrl = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/project4';
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:3000';

function databaseLogTarget(connectionString) {
  try {
    const parsed = new URL(connectionString);
    return `${parsed.hostname}${parsed.pathname || ''}`;
  } catch {
    return 'configured MongoDB connection';
  }
}

app.set('trust proxy', process.env.NODE_ENV === 'production' ? 1 : 0);

// ── CORS ─────────────────────────────────────────────────────────────────────
// The React frontend is at a different origin (port 3000).
// A wildcard '*' is not allowed with credentialed requests, so we use the
// explicit CLIENT_ORIGIN from the environment.
app.use(cors({
  origin: clientOrigin,
  credentials: true,
}));

// ── Body parsing ──────────────────────────────────────────────────────────────
app.use(express.json());

// ── Session configuration ─────────────────────────────────────────────────────
// Sessions are stored server-side; the browser only receives a signed cookie
// containing the session ID.  httpOnly prevents JavaScript from reading it.
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-fallback-change-me',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl }),
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    // Use secure:true only in production (HTTPS); local HTTP dev needs it off.
    secure: process.env.NODE_ENV === 'production',
  },
}));

const io = new Server(httpServer, {
  cors: { origin: clientOrigin, credentials: true },
  allowRequest: (req, callback) => {
    const requestOrigin = req.headers.origin;
    callback(null, !requestOrigin || requestOrigin === clientOrigin);
  },
});
io.on('connection', () => {
  console.log('Socket.IO client connected');
});
app.set('io', io);

app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/admin', adminRoutes);   // login, logout, /me
app.use('/user', userRoutes);    // registration (public) + list/detail (protected)
app.use('/photosOfUser', photoRoutes);   // photos (protected)
app.use('/photos', photoRoutes);         // like/unlike (protected)
app.use('/commentsOfPhoto', commentRoutes); // add comment (protected)

// ── Database + server start ───────────────────────────────────────────────────
async function startServer() {
  try {
    await mongoose.connect(mongoUrl);
    console.log(`Connected to MongoDB at ${databaseLogTarget(mongoUrl)}`);
    httpServer.listen(port, () => console.log(`Server running on port ${port}`));
  } catch (err) {
    console.error('Could not connect to MongoDB:', err);
    process.exitCode = 1;
  }
}

startServer();

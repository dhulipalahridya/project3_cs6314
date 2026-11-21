import 'dotenv/config';
import express from 'express';
import session from 'express-session';
import cors from 'cors';
import mongoose from 'mongoose';

// Route modules — logic lives in controllers, not here
import adminRoutes from './routes/admin.js';
import userRoutes from './routes/user.js';
import photoRoutes from './routes/photos.js';
import commentRoutes from './routes/comments.js';

const app = express();
const port = process.env.PORT || 3001;
const mongoUrl = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/project3';

// ── CORS ─────────────────────────────────────────────────────────────────────
// The React frontend is at a different origin (port 3000).
// A wildcard '*' is not allowed with credentialed requests, so we use the
// explicit CLIENT_ORIGIN from the environment.
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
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
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    // Use secure:true only in production (HTTPS); local HTTP dev needs it off.
    secure: process.env.NODE_ENV === 'production',
  },
}));

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/admin', adminRoutes);   // login, logout, /me
app.use('/user', userRoutes);    // registration (public) + list/detail (protected)
app.use('/photosOfUser', photoRoutes);   // photos (protected)
app.use('/commentsOfPhoto', commentRoutes); // add comment (protected)

// ── Database + server start ───────────────────────────────────────────────────
async function startServer() {
  try {
    await mongoose.connect(mongoUrl);
    console.log(`Connected to MongoDB at ${mongoUrl}`);
    app.listen(port, () => console.log(`Server running on port ${port}`));
  } catch (err) {
    console.error('Could not connect to MongoDB:', err);
    process.exitCode = 1;
  }
}

startServer();

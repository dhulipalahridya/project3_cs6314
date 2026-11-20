import bcrypt from 'bcrypt';
import User from '../schema/user.js';

/**
 * Shape returned by all auth-related endpoints.
 * Never includes password_digest or password.
 * Includes login_name as required by the P3 spec for auth responses.
 */
function safeUser(user) {
  const result = {
    _id:        user._id,
    login_name: user.login_name,
    first_name: user.first_name,
    last_name:  user.last_name,
  };
  // Optional fields — only include when non-empty to keep shape exact
  if (user.location)    result.location    = user.location;
  if (user.description) result.description = user.description;
  if (user.occupation)  result.occupation  = user.occupation;
  return result;
}

/**
 * POST /admin/login
 * Accepts { login_name, password }.
 * On success: regenerates the session, stores userId, returns 200 with safeUser.
 * On failure: returns 400 (deliberately ambiguous — does not reveal which field failed).
 */
export async function login(req, res) {
  const { login_name, password } = req.body;
  if (!login_name || !password) {
    return res.status(400).json({ error: 'Invalid login: login_name and password are required.' });
  }

  try {
    const user = await User.findOne({ login_name: String(login_name).trim() });

    // Always call bcrypt.compare to prevent timing-based user enumeration
    const dummyHash = '$2b$10$invalidhashforunfounduserthatpreventsearlyreturn123456';
    const hash = user ? user.password_digest : dummyHash;
    const match = await bcrypt.compare(password, hash);

    if (!match || !user) {
      return res.status(400).json({ error: 'Invalid login: incorrect login name or password.' });
    }

    // Regenerate session ID before writing authenticated state (session fixation prevention)
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ error: 'Session error.' });
      req.session.userId = user._id.toString();
      req.session.save((saveErr) => {
        if (saveErr) return res.status(500).json({ error: 'Session save error.' });
        return res.status(200).json(safeUser(user));
      });
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
}

/**
 * POST /admin/logout
 * Destroys the session and clears its cookie.
 * Returns 400 if no user is logged in.
 */
export async function logout(req, res) {
  if (!req.session?.userId) {
    return res.status(400).json({ error: 'Anonymous logout: no active session.' });
  }

  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: 'Could not destroy session.' });
    res.clearCookie('connect.sid');
    return res.status(200).json({ message: 'Logged out' });
  });
}

/**
 * GET /admin/me
 * Returns the current authenticated user (from session), or 401 if not logged in.
 */
export async function me(req, res) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: 'Unauthorized. Please log in.' });
  }

  try {
    const user = await User.findById(req.session.userId);
    if (!user) {
      // Session references a deleted user — invalidate it
      req.session.destroy(() => {});
      return res.status(401).json({ error: 'User not found.' });
    }
    return res.status(200).json(safeUser(user));
  } catch (err) {
    console.error('GET /admin/me error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
}

/**
 * POST /user
 * Public registration endpoint.
 * Accepts { login_name, password, first_name, last_name, location?, description?, occupation? }.
 * Hashes the password, creates the user, returns 201 with safeUser.
 * Does NOT log the user in.
 */
export async function register(req, res) {
  const { login_name, password, first_name, last_name, location, description, occupation } = req.body;

  // Validate required fields — must be non-empty after trimming whitespace
  const requiredFields = { login_name, password, first_name, last_name };
  for (const [field, value] of Object.entries(requiredFields)) {
    if (!value || !String(value).trim()) {
      return res.status(400).json({ error: `Blank ${field}: ${field} is required and cannot be blank.` });
    }
  }

  try {
    const password_digest = await bcrypt.hash(password, 10);

    const user = new User({
      login_name:  login_name.trim(),
      password_digest,
      first_name:  first_name.trim(),
      last_name:   last_name.trim(),
      location:    location?.trim()    || '',
      description: description?.trim() || '',
      occupation:  occupation?.trim()  || '',
    });

    await user.save();
    return res.status(201).json(safeUser(user));
  } catch (err) {
    if (err.code === 11000) {
      // MongoDB duplicate key error — login_name already taken
      return res.status(400).json({ error: 'Duplicate login_name: that login name is already taken.' });
    }
    console.error('Registration error:', err);
    return res.status(400).json({ error: err.message || 'Registration failed.' });
  }
}

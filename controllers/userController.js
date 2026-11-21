import mongoose from 'mongoose';
import User from '../schema/user.js';

/**
 * GET /user/list
 * Returns _id, first_name, last_name for all users.
 * Requires authentication (enforced by router-level middleware).
 */
export async function listUsers(_req, res) {
  try {
    const users = await User.find({}, '_id first_name last_name').lean();
    return res.status(200).json(
      users.map(({ _id, first_name, last_name }) => ({ _id, first_name, last_name }))
    );
  } catch (err) {
    console.error('GET /user/list error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
}

/**
 * GET /user/:id
 * Returns the full profile of a single user.
 * Preserves the exact P2 response shape — no login_name or password_digest.
 * Requires authentication (enforced by router-level middleware).
 */
export async function getUser(req, res) {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Malformed user id: id is not a valid ObjectId.' });
  }

  try {
    const user = await User
      .findById(id, '_id first_name last_name location description occupation')
      .lean();

    if (!user) {
      return res.status(404).json({ error: 'Missing user: no user found with that id.' });
    }

    const { _id, first_name, last_name, location, description, occupation } = user;
    return res.status(200).json({ _id, first_name, last_name, location, description, occupation });
  } catch (err) {
    console.error('GET /user/:id error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
}

import mongoose from 'mongoose';

/**
 * Mongoose schema for a User document.
 * P3 additions: login_name (unique, required) and password_digest (bcrypt hash).
 * Never store a plain-text password in password_digest.
 */
const userSchema = new mongoose.Schema({
  first_name:      { type: String },
  last_name:       { type: String },
  location:        { type: String },
  description:     { type: String },
  occupation:      { type: String },
  // P3 auth fields
  login_name:      { type: String, required: true, unique: true },
  password_digest: { type: String, required: true },
});

const User = mongoose.model('User', userSchema);

export default User;

/**
 * Reset and seed the P4 database using the P3 fixture and Cloudinary image URLs.
 *
 * Based on the Fall 2026 P3 async/await loader. Students must have already
 * added login_name and password_digest to schema/user.js in P3.
 *
 * By default, seeded accounts use the coursework password "weak". For a
 * public deployment, set SEED_PASSWORD to a strong, private password before
 * the initial seed. NEVER reset a database containing real user content.
 */
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import models from './modelData/photoApp.js';
import User from './schema/user.js';
import Photo from './schema/photo.js';
import SchemaInfo from './schema/schemaInfo.js';

// Load .env before reading process.env. (Calling dotenv.config() instead of
// importing 'dotenv/config' keeps eslint-plugin-import's resolver happy.)
dotenv.config();

// Prefer P3's MONGO_URL; accept MONGODB_URI for compatibility with older P4 setups.
const mongoUrl = process.env.MONGO_URL || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/project4';
const COURSEWORK_PASSWORD_DIGEST = '$2b$10$mY3x4wONMoZP8Mh3DRA7xuggg88zE8HaGgeW8iFnHAwdDwue.gZUC';

// These are the instructor-provided seeded photos. They are intentionally
// served from a shared Cloudinary account, independent of each team's own
// upload preset/cloud name.
const cloudinaryUrls = {
  "kenobi1.jpg": "https://res.cloudinary.com/megamukil/image/upload/v1776568710/photoapp-seed/kenobi1.jpg",
  "kenobi2.jpg": "https://res.cloudinary.com/megamukil/image/upload/v1776568711/photoapp-seed/kenobi2.jpg",
  "kenobi3.jpg": "https://res.cloudinary.com/megamukil/image/upload/v1776568711/photoapp-seed/kenobi3.jpg",
  "kenobi4.jpg": "https://res.cloudinary.com/megamukil/image/upload/v1776568712/photoapp-seed/kenobi4.jpg",
  "ludgate1.jpg": "https://res.cloudinary.com/megamukil/image/upload/v1776568712/photoapp-seed/ludgate1.jpg",
  "malcolm1.jpg": "https://res.cloudinary.com/megamukil/image/upload/v1776568713/photoapp-seed/malcolm1.jpg",
  "malcolm2.jpg": "https://res.cloudinary.com/megamukil/image/upload/v1776568713/photoapp-seed/malcolm2.jpg",
  "ouster.jpg": "https://res.cloudinary.com/megamukil/image/upload/v1776568714/photoapp-seed/ouster.jpg",
  "ripley1.jpg": "https://res.cloudinary.com/megamukil/image/upload/v1776568714/photoapp-seed/ripley1.jpg",
  "ripley2.jpg": "https://res.cloudinary.com/megamukil/image/upload/v1776568715/photoapp-seed/ripley2.jpg",
  "took1.jpg": "https://res.cloudinary.com/megamukil/image/upload/v1776568715/photoapp-seed/took1.jpg",
  "took2.jpg": "https://res.cloudinary.com/megamukil/image/upload/v1776568716/photoapp-seed/took2.jpg",
};

async function loadDatabase() {
  try {
    // Without the P3 schema changes, Mongoose would silently discard the
    // new user fields and seed accounts that cannot log in.
    if (!User.schema.path('login_name') || !User.schema.path('password_digest')) {
      throw new Error('First add login_name and password_digest to schema/user.js (P3 Problem 1).');
    }

    const customSeedPassword = process.env.SEED_PASSWORD;
    if (process.env.NODE_ENV === 'production'
      && (!customSeedPassword || customSeedPassword.length < 12 || customSeedPassword === 'weak')) {
      throw new Error('Set a strong SEED_PASSWORD before seeding a production database.');
    }
    if (customSeedPassword !== undefined && !customSeedPassword.trim()) {
      throw new Error('SEED_PASSWORD must not be blank.');
    }
    const seededPasswordDigest = customSeedPassword
      ? await bcrypt.hash(customSeedPassword, 10)
      : COURSEWORK_PASSWORD_DIGEST;

    await mongoose.connect(mongoUrl);
    console.log('Connected to MongoDB');

    // Running the loader replaces the seeded collections, including any
    // registrations and comments added during testing.
    await Promise.all([
      User.deleteMany({}),
      Photo.deleteMany({}),
      SchemaInfo.deleteMany({}),
    ]);

    // The supplied P1 IDs are temporary lookup keys. Always create actual
    // MongoDB ObjectIds and remap references as in the P2 loader.
    // insertMany keeps the fixture order and returns the saved documents in
    // that same order, so seeded users always appear in a predictable order.
    const modelUsers = models.userListModel();
    const savedUsers = await User.insertMany(modelUsers.map((user) => ({
      first_name: user.first_name,
      last_name: user.last_name,
      location: user.location,
      description: user.description,
      occupation: user.occupation,
      login_name: user.last_name.toLowerCase(),
      password_digest: seededPasswordDigest,
    })));
    const idMap = new Map(modelUsers.map((user, i) => [user._id, savedUsers[i]._id]));
    modelUsers.forEach((user) => console.log(`Added user: ${user.first_name} ${user.last_name}`));

    const photoDocs = modelUsers
      .flatMap((originalUser) => models.photoOfUserModel(originalUser._id))
      .map((photo) => {
        // Some fixture photos have no comments property at all.
        const savedComments = (photo.comments || []).map((comment) => ({
          comment: comment.comment,
          date_time: comment.date_time,
          user_id: idMap.get(comment.user._id),
        }));
        if (savedComments.some((comment) => !comment.user_id)) {
          throw new Error(`Unknown comment author on photo ${photo.file_name}`);
        }
        const seededPhotoUrl = cloudinaryUrls[photo.file_name];
        if (!seededPhotoUrl) {
          throw new Error(`Missing Cloudinary URL mapping for seeded photo '${photo.file_name}'`);
        }
        return {
          file_name: seededPhotoUrl,
          date_time: photo.date_time,
          user_id: idMap.get(photo.user_id),
          comments: savedComments,
          likes: [],
        };
      });
    await Photo.insertMany(photoDocs);
    const photoCount = photoDocs.length;
    const commentCount = photoDocs.reduce((sum, photo) => sum + photo.comments.length, 0);

    await SchemaInfo.create({
      ...models.schemaInfo2(),
      loaded_from: 'loadDatabase.js',
    });
    console.log(`Loaded ${idMap.size} users, ${photoCount} photos, ${commentCount} comments.`);
  } catch (err) {
    console.error('Database load failed:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

loadDatabase();

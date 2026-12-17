import mongoose from 'mongoose';
import Photo from '../schema/photo.js';
import User from '../schema/user.js';

const CLOUDINARY_HOST = 'res.cloudinary.com';
const ALLOWED_IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);
const MAX_URL_LENGTH = 2048;

/**
 * Validate a browser-uploaded Cloudinary URL.
 * Only HTTPS URLs on this app's own Cloudinary cloud and under
 * /image/upload/ are accepted, so a client cannot make the photo grid load
 * arbitrary third-party content. Returns an error string, or null when valid.
 */
export function validateCloudinaryImageUrl(rawUrl, cloudName) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return 'Invalid photo URL: url is required.';
  }
  if (rawUrl.trim().length > MAX_URL_LENGTH) {
    return 'Invalid photo URL: url is too long.';
  }
  if (!cloudName) {
    return 'Server misconfiguration: CLOUDINARY_CLOUD_NAME is not set.';
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return 'Invalid photo URL: url is not a valid URL.';
  }

  if (parsed.protocol !== 'https:') {
    return 'Invalid photo URL: only HTTPS URLs are accepted.';
  }
  if (parsed.hostname !== CLOUDINARY_HOST) {
    return `Invalid photo URL: images must be hosted on ${CLOUDINARY_HOST}.`;
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  const [urlCloudName, resourceType, uploadType, ...publicPath] = segments;
  if (resourceType !== 'image' || uploadType !== 'upload' || publicPath.length === 0) {
    return `Invalid photo URL: expected the /${cloudName}/image/upload/ path.`;
  }
  if (urlCloudName !== cloudName) {
    return 'Invalid photo URL: image does not belong to this app\'s Cloudinary cloud.';
  }

  const fileName = publicPath[publicPath.length - 1];
  const extension = fileName.includes('.') ? fileName.split('.').pop().toLowerCase() : '';
  if (!ALLOWED_IMAGE_EXTENSIONS.has(extension)) {
    return 'Invalid photo URL: images must be JPEG, PNG, or WebP files.';
  }

  return null;
}

async function buildPhotoResponse(photo) {
  const comments = photo.comments || [];
  const authorIds = [...new Set(comments.map((comment) => String(comment.user_id)))];
  const authors = await User.find(
    { _id: { $in: authorIds } },
    '_id first_name last_name',
  ).lean();
  const authorMap = new Map(authors.map((author) => [
    String(author._id), {
      _id: String(author._id),
      first_name: author.first_name,
      last_name: author.last_name,
    },
  ]));

  return {
    _id: String(photo._id),
    user_id: String(photo.user_id),
    file_name: photo.file_name,
    date_time: photo.date_time,
    comments: comments.map((comment) => ({
      _id: String(comment._id),
      comment: comment.comment,
      date_time: comment.date_time,
      user: authorMap.get(String(comment.user_id)),
    })),
    likes: (photo.likes || []).map((userId) => String(userId)),
  };
}

/**
 * GET /photosOfUser/:id
 * Returns all photos for a user, with embedded comments including author summaries.
 * Preserves the exact P2 response shape.
 * Requires authentication (enforced by router-level middleware).
 */
export async function getPhotosOfUser(req, res) {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Malformed photo user id: id is not a valid ObjectId.' });
  }

  try {
    // Check user exists before fetching photos
    const userExists = await User.exists({ _id: id });
    if (!userExists) {
      return res.status(404).json({ error: 'Missing photo user: no user found with that id.' });
    }

    const photos = await Photo.find({ user_id: id }).lean();

    const response = await Promise.all(photos.map(buildPhotoResponse));

    return res.status(200).json(response);
  } catch (err) {
    console.error('GET /photosOfUser/:id error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
}

/**
 * POST /photos/:photoId/like
 * Toggles the current user's like using atomic MongoDB update operators.
 */
export async function toggleLike(req, res) {
  const { photoId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(photoId)) {
    return res.status(400).json({ error: 'Malformed photo ID: photoId is not a valid ObjectId.' });
  }

  try {
    const userId = req.session.userId;
    const photo = await Photo.findById(photoId).select('_id user_id file_name date_time comments likes');
    if (!photo) {
      return res.status(404).json({ error: 'Missing photo: no photo found with that id.' });
    }

    const alreadyLiked = photo.likes.some((likeId) => String(likeId) === String(userId));
    const update = alreadyLiked
      ? { $pull: { likes: userId } }
      : { $addToSet: { likes: userId } };
    const updatedPhoto = await Photo.findByIdAndUpdate(photoId, update, { new: true });
    const result = await buildPhotoResponse(updatedPhoto);
    const socket = req.app.get('io');
    if (socket) socket.emit('photosChanged');
    return res.status(200).json(result);
  } catch (err) {
    console.error('POST /photos/:photoId/like error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
}

/**
 * POST /photos
 * Records a photo the browser uploaded directly to Cloudinary.
 * The client sends { url } and the owner comes from the session, never the body.
 * Requires authentication (enforced by router-level middleware).
 */
export async function createPhoto(req, res) {
  const rawUrl = req.body?.url;
  const validationError = validateCloudinaryImageUrl(rawUrl, process.env.CLOUDINARY_CLOUD_NAME?.trim());
  if (validationError) {
    const status = validationError.startsWith('Server misconfiguration') ? 500 : 400;
    return res.status(status).json({ error: validationError });
  }

  try {
    const photo = await Photo.create({
      file_name: rawUrl.trim(),
      date_time: new Date(),
      user_id:   req.session.userId,
      comments:  [],
      likes:     [],
    });

    const result = await buildPhotoResponse(photo);

    // Other open clients refresh their photo queries (same event as likes).
    const socket = req.app.get('io');
    if (socket) socket.emit('photosChanged');

    return res.status(201).json(result);
  } catch (err) {
    console.error('POST /photos error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
}

/**
 * POST /commentsOfPhoto/:photoId
 * Adds a comment to a photo.
 * Author comes from req.session.userId — never from the request body.
 * Requires authentication (enforced by router-level middleware).
 */
export async function addComment(req, res) {
  const { photoId } = req.params;

  // Validate photo ID format before any DB work
  if (!mongoose.Types.ObjectId.isValid(photoId)) {
    return res.status(400).json({ error: 'Malformed photo ID: photoId is not a valid ObjectId.' });
  }

  const { comment } = req.body;
  if (comment === undefined || comment === null || !String(comment).trim()) {
    return res.status(400).json({ error: 'Invalid comment: comment text is required and cannot be blank.' });
  }

  try {
    const photo = await Photo.findById(photoId);
    if (!photo) {
      return res.status(404).json({ error: 'Missing photo: no photo found with that id.' });
    }

    // Author comes from the authenticated session, not from req.body.user_id
    photo.comments.push({
      comment:   comment.trim(),
      date_time: new Date(),
      user_id:   req.session.userId,
    });
    await photo.save();

    const addedComment = photo.comments[photo.comments.length - 1];
    const author = await User.findById(req.session.userId, '_id first_name last_name').lean();

    return res.status(200).json({
      _id:       addedComment._id,
      comment:   addedComment.comment,
      date_time: addedComment.date_time,
      user: {
        _id:        author._id,
        first_name: author.first_name,
        last_name:  author.last_name,
      },
    });
  } catch (err) {
    console.error('POST /commentsOfPhoto/:photoId error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
}

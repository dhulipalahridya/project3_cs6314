import mongoose from 'mongoose';
import Photo from '../schema/photo.js';
import User from '../schema/user.js';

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

    // Collect all unique commenter user IDs across every photo in one round-trip
    const authorIds = [
      ...new Set(
        photos.flatMap((photo) => photo.comments.map((c) => String(c.user_id)))
      ),
    ];

    const authors = await User.find(
      { _id: { $in: authorIds } },
      '_id first_name last_name'
    ).lean();
    const authorMap = new Map(
      authors.map(({ _id, first_name, last_name }) => [
        String(_id),
        { _id, first_name, last_name },
      ])
    );

    const response = photos.map((photo) => ({
      _id:       photo._id,
      user_id:   photo.user_id,
      file_name: photo.file_name,
      date_time: photo.date_time,
      comments:  photo.comments.map((comment) => ({
        _id:       comment._id,
        comment:   comment.comment,
        date_time: comment.date_time,
        user:      authorMap.get(String(comment.user_id)),
      })),
    }));

    return res.status(200).json(response);
  } catch (err) {
    console.error('GET /photosOfUser/:id error:', err);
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

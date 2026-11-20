import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { addComment } from '../controllers/photoController.js';

const router = Router();

// Comments are only available to users with a valid server-side session.
router.post('/:photoId', requireAuth, addComment);

export default router;

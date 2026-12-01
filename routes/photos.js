import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getPhotosOfUser, toggleLike } from '../controllers/photoController.js';

const router = Router();

/** All photo routes require authentication */
router.use(requireAuth);

/** GET /photosOfUser/:id */
router.get('/:id', getPhotosOfUser);
router.post('/:photoId/like', toggleLike);

export default router;

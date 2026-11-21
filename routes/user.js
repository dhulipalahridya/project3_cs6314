import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { register } from '../controllers/adminController.js';
import { listUsers, getUser } from '../controllers/userController.js';

const router = Router();

/** POST /user — public registration (no auth required) */
router.post('/', register);

/** All routes below require an authenticated session */
router.use(requireAuth);

/** GET /user/list */
router.get('/list', listUsers);

/** GET /user/:id */
router.get('/:id', getUser);

export default router;

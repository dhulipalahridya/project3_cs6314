import { Router } from 'express';
import { login, logout, me } from '../controllers/adminController.js';

const router = Router();

/** POST /admin/login — public */
router.post('/login', login);

/** POST /admin/logout — controller validates session internally */
router.post('/logout', logout);

/** GET /admin/me — returns current session user or 401 */
router.get('/me', me);

export default router;

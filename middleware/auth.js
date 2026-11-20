/**
 * requireAuth middleware
 * Rejects the request with 401 Unauthorized if no authenticated session exists.
 * Attach to any route that must require login before ID validation or DB work.
 */
export function requireAuth(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: 'Unauthorized. Please log in.' });
  }
  return next();
}

/**
 * Student-authored integration tests for Project 3.
 *
 * Problem 1 (2 pts): GET /admin/me returns 401 → 200 → 401 across the session lifecycle.
 * Problem 3 (2 pts): An authenticated request with a whitespace-only comment is rejected with 400.
 *
 * Run from the test/ directory after resetting the DB and starting the server:
 *   node loadDatabase.js    (from project3/)
 *   npm run server          (from project3/)
 *   npm test                (from project3/test/)
 */
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { request, login } from './helpers/http.js';

// ── Problem 1 Student Test ─────────────────────────────────────────────────────

describe('Student test – Problem 1: GET /admin/me session lifecycle', function () {
  it('returns 401 before login, 200 after login, and 401 again after logout', async function () {
    // 1. Without a session → 401
    const before = await request('/admin/me');
    assert.equal(before.status, 401, `Expected 401 before login, got ${before.status}: ${before.text}`);

    // 2. Log in with a seeded account
    const auth = await login('took');
    assert.equal(auth.status, 200, `Login should return 200; got ${auth.status}: ${auth.text}`);
    assert.ok(auth.cookie, 'Successful login must set a session cookie');

    // 3. With a valid session → 200 and the authenticated user
    const during = await request('/admin/me', { cookie: auth.cookie });
    assert.equal(during.status, 200, `Expected 200 from /admin/me after login, got ${during.status}`);
    assert.ok(during.data._id,         '/admin/me must return _id');
    assert.ok(during.data.login_name,  '/admin/me must return login_name');
    assert.equal(during.data.login_name, 'took', 'Must return the correct logged-in user');
    assert.ok(!Object.hasOwn(during.data, 'password_digest'), 'Must never expose password_digest');

    // 4. Log out
    const logoutRes = await request('/admin/logout', { method: 'POST', body: {}, cookie: auth.cookie });
    assert.equal(logoutRes.status, 200, `Logout should return 200; got ${logoutRes.status}`);
    assert.deepEqual(logoutRes.data, { message: 'Logged out' });

    // 5. After logout → 401 again (session is gone)
    const after = await request('/admin/me', { cookie: auth.cookie });
    assert.equal(after.status, 401, `Expected 401 after logout, got ${after.status}: ${after.text}`);
  });
});

// ── Problem 3 Student Test ─────────────────────────────────────────────────────

describe('Student test – Problem 3: whitespace-only comment is rejected with 400', function () {
  it('returns 400 Bad Request for a whitespace-only comment body', async function () {
    // Log in to get an authenticated session
    const auth = await login('took');
    assert.equal(auth.status, 200);

    // Get a photo to comment on
    const photos = await request(`/photosOfUser/${auth.data._id}`, { cookie: auth.cookie });
    assert.equal(photos.status, 200);
    assert.ok(photos.data.length > 0, 'Need at least one seeded photo for Took');
    const photoId = photos.data[0]._id;

    // Every whitespace-only variant must be rejected with 400
    const whitespaceVariants = ['   ', '\t', '\n', '  \t  \n  '];
    for (const ws of whitespaceVariants) {
      const result = await request(`/commentsOfPhoto/${photoId}`, {
        method: 'POST',
        body:   { comment: ws },
        cookie: auth.cookie,
      });
      assert.equal(
        result.status,
        400,
        `Expected 400 for whitespace comment ${JSON.stringify(ws)}, got ${result.status}: ${result.text}`
      );
    }
  });
});

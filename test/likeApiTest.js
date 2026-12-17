import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { login, request, assertErrorMessage, validId } from './helpers/http.js';

describe('Project 4 like endpoint', function () {
  it('adds a like, does not duplicate it, and removes it on the next request', async function () {
    const auth = await login('took');
    const photos = await request(`/photosOfUser/${auth.data._id}`, { cookie: auth.cookie });
    assert.equal(photos.status, 200);
    assert.ok(photos.data.length > 0, 'Expected a seeded photo');
    const photoId = photos.data[0]._id;
    const initiallyLiked = photos.data[0].likes.includes(auth.data._id);

    const first = await request(`/photos/${photoId}/like`, {
      method: 'POST',
      body: {},
      cookie: auth.cookie,
    });
    assert.equal(first.status, 200, first.text);
    validId(first.data._id, 'liked photo');
    const firstHasLike = first.data.likes.includes(auth.data._id);
    assert.equal(firstHasLike, !initiallyLiked, 'First request must toggle the like');
    assert.equal(new Set(first.data.likes).size, first.data.likes.length);

    const duplicateAttempt = await request(`/photos/${photoId}/like`, {
      method: 'POST',
      body: {},
      cookie: auth.cookie,
    });
    assert.equal(duplicateAttempt.status, 200, duplicateAttempt.text);
    assert.equal(duplicateAttempt.data.likes.includes(auth.data._id), initiallyLiked);
    assert.equal(
      duplicateAttempt.data.likes.filter((id) => id === auth.data._id).length,
      initiallyLiked ? 1 : 0,
    );
  });

  it('rejects unauthenticated, malformed, and missing photo requests', async function () {
    const anonymous = await request('/photos/not-an-objectid/like', { method: 'POST', body: {} });
    assert.equal(anonymous.status, 401);
    assertErrorMessage(anonymous, 'anonymous like');

    const auth = await login('took');
    const malformed = await request('/photos/not-an-objectid/like', {
      method: 'POST', body: {}, cookie: auth.cookie,
    });
    assert.equal(malformed.status, 400);
    assertErrorMessage(malformed, 'malformed like');

    const missing = await request('/photos/000000000000000000000000/like', {
      method: 'POST', body: {}, cookie: auth.cookie,
    });
    assert.equal(missing.status, 404);
    assertErrorMessage(missing, 'missing like photo');
  });
});

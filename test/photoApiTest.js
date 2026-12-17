/**
 * Project 4 upload tests for POST /photos.
 *
 * The browser uploads the file directly to Cloudinary and then sends the
 * resulting URL here, so these tests cover URL validation, ownership from the
 * session, and the created photo's response shape.
 *
 * Requires the server's CLOUDINARY_CLOUD_NAME. When it is not exported, the
 * value is read from the project's local .env so `cd test && npm test` works
 * against a normal local setup.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, it, before } from 'mocha';
import {
  request, login, exactFields, validId, assertErrorMessage,
} from './helpers/http.js';

const photoKeys = ['_id', 'user_id', 'file_name', 'date_time', 'comments', 'likes'];
const allowedExtensions = ['jpg', 'png', 'webp'];

function readCloudNameFromEnvFile() {
  try {
    const envPath = fileURLToPath(new URL('../.env', import.meta.url));
    const line = readFileSync(envPath, 'utf8')
      .split(/\r?\n/)
      .find((entry) => entry.startsWith('CLOUDINARY_CLOUD_NAME='));
    return line ? line.slice('CLOUDINARY_CLOUD_NAME='.length).trim() : '';
  } catch {
    return '';
  }
}

const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || readCloudNameFromEnvFile()).trim();

function photoUrl(extension = 'jpg', cloud = cloudName) {
  return `https://res.cloudinary.com/${cloud}/image/upload/v1776568710/photoapp-upload/${randomUUID()}.${extension}`;
}

describe('Project 4: POST /photos', function () {
  let cookie;
  let currentUser;

  before(async function () {
    assert.ok(
      cloudName,
      'CLOUDINARY_CLOUD_NAME must be set (or present in the root .env) to test accepted upload URLs.',
    );
    const auth = await login();
    cookie = auth.cookie;
    const me = await request('/admin/me', { cookie });
    assert.equal(me.status, 200, me.text);
    currentUser = me.data;
  });

  it('rejects anonymous uploads with 401 before validating the URL', async function () {
    const result = await request('/photos', {
      method: 'POST',
      body: { url: photoUrl() },
    });
    assert.equal(result.status, 401);
    assertErrorMessage(result, 'anonymous upload');
  });

  it('creates a photo owned by the session user and returns the P4 photo shape', async function () {
    const url = photoUrl();
    const before = Date.now();
    const result = await request('/photos', { method: 'POST', body: { url }, cookie });

    assert.equal(result.status, 201, result.text);
    exactFields(result.data, photoKeys, 'created photo');
    validId(result.data._id, 'created photo');
    validId(result.data.user_id, 'created photo owner');
    assert.equal(result.data.user_id, currentUser._id, 'Owner must come from the session');
    assert.equal(result.data.file_name, url, 'file_name must be the uploaded image URL');
    assert.ok(Array.isArray(result.data.comments), 'New photos start with no comments');
    assert.deepEqual(result.data.comments, []);
    assert.deepEqual(result.data.likes, [], 'New photos start with no likes');

    const createdAt = new Date(result.data.date_time).getTime();
    assert.ok(Number.isFinite(createdAt), 'date_time must be a valid date');
    assert.ok(createdAt >= before - 1000 && createdAt <= Date.now() + 1000,
      'date_time must be the server time of the upload');

    const list = await request(`/photosOfUser/${currentUser._id}`, { cookie });
    assert.equal(list.status, 200, list.text);
    assert.ok(
      list.data.some((photo) => photo._id === result.data._id),
      'The new photo must appear in the owner\'s photo list',
    );
  });

  it('ignores client-supplied owner, likes, and timestamps', async function () {
    const forgedOwnerId = '000000000000000000000000';
    const result = await request('/photos', {
      method: 'POST',
      cookie,
      body: {
        url: photoUrl('png'),
        user_id: forgedOwnerId,
        date_time: '2000-01-01T00:00:00.000Z',
        likes: [forgedOwnerId],
        comments: [{ comment: 'forged', user_id: forgedOwnerId }],
      },
    });

    assert.equal(result.status, 201, result.text);
    assert.equal(result.data.user_id, currentUser._id);
    assert.deepEqual(result.data.likes, []);
    assert.deepEqual(result.data.comments, []);
    assert.notEqual(new Date(result.data.date_time).getUTCFullYear(), 2000);
  });

  it('accepts each allowed image extension', async function () {
    for (const extension of allowedExtensions) {
      const result = await request('/photos', {
        method: 'POST',
        cookie,
        body: { url: photoUrl(extension) },
      });
      assert.equal(result.status, 201, `${extension}: ${result.text}`);
    }
  });

  it('rejects missing, blank, and non-string URLs with 400', async function () {
    for (const body of [{}, { url: '' }, { url: '   ' }, { url: 42 }, { url: null }]) {
      const result = await request('/photos', { method: 'POST', cookie, body });
      assert.equal(result.status, 400, `Body ${JSON.stringify(body)} must be rejected`);
      assertErrorMessage(result, 'missing photo URL');
    }
  });

  it('rejects malformed, non-HTTPS, and non-Cloudinary URLs with 400', async function () {
    const invalidUrls = [
      'not-a-url',
      `http://res.cloudinary.com/${cloudName}/image/upload/v1/a.jpg`,
      `https://example.com/${cloudName}/image/upload/v1/a.jpg`,
      `https://res.cloudinary.com.evil.example/${cloudName}/image/upload/v1/a.jpg`,
    ];

    for (const url of invalidUrls) {
      const result = await request('/photos', { method: 'POST', cookie, body: { url } });
      assert.equal(result.status, 400, `${url} must be rejected`);
      assertErrorMessage(result, 'invalid host or protocol');
    }
  });

  it('rejects URLs from another Cloudinary cloud with 400', async function () {
    const otherCloud = cloudName === 'some-other-cloud' ? 'megamukil' : 'some-other-cloud';
    const result = await request('/photos', {
      method: 'POST',
      cookie,
      body: { url: photoUrl('jpg', otherCloud) },
    });
    assert.equal(result.status, 400, result.text);
    assertErrorMessage(result, 'foreign cloud');
  });

  it('rejects non-image paths and unsupported extensions with 400', async function () {
    const invalidUrls = [
      `https://res.cloudinary.com/${cloudName}/raw/upload/v1/a.jpg`,
      `https://res.cloudinary.com/${cloudName}/image/upload/`,
      `https://res.cloudinary.com/${cloudName}/image/upload/v1/photoapp-upload/a.gif`,
      `https://res.cloudinary.com/${cloudName}/image/upload/v1/photoapp-upload/a.svg`,
      `https://res.cloudinary.com/${cloudName}/image/upload/v1/photoapp-upload/no-extension`,
    ];

    for (const url of invalidUrls) {
      const result = await request('/photos', { method: 'POST', cookie, body: { url } });
      assert.equal(result.status, 400, `${url} must be rejected`);
      assertErrorMessage(result, 'invalid image path');
    }
  });
});

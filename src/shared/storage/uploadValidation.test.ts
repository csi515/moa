import assert from 'node:assert/strict';
import {
  buildAcceptAttribute,
  DEFAULT_DOCUMENT_MAX_BYTES,
  DOCUMENT_UPLOAD_ALLOWED_MIMES,
  validateUploadFile,
} from './uploadValidation';

const constraint = {
  allowedMimes: DOCUMENT_UPLOAD_ALLOWED_MIMES,
  maxBytes: DEFAULT_DOCUMENT_MAX_BYTES,
};

assert.equal(validateUploadFile({ type: 'image/jpeg', size: 1024 }, constraint), null);
assert.equal(validateUploadFile({ type: 'APPLICATION/PDF', size: 2048 }, constraint), null);
assert.ok(validateUploadFile({ type: 'image/svg+xml', size: 512 }, constraint));
assert.ok(validateUploadFile({ type: 'image/png', size: 0 }, constraint));
assert.ok(validateUploadFile({ type: 'image/png', size: DEFAULT_DOCUMENT_MAX_BYTES + 1 }, constraint));
assert.equal(
  buildAcceptAttribute(DOCUMENT_UPLOAD_ALLOWED_MIMES),
  'image/jpeg,image/png,image/webp,application/pdf'
);

console.log('uploadValidation.test.ts: ok');

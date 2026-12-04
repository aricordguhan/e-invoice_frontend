// Run with: node --test (through tsx). See src/features/documentDetail/documentView.test.ts.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { loginAddressFor, safeReturnTo } from './returnTo';

describe('safeReturnTo', () => {
  it('keeps an internal path, with its query', () => {
    assert.equal(safeReturnTo('/documents/abc?status=READY'), '/documents/abc?status=READY');
    assert.equal(safeReturnTo('/'), '/');
  });

  it('refuses anything that leaves the app', () => {
    for (const bad of [
      'https://evil.example/',
      '//evil.example',
      '/\\evil.example',
      'javascript:alert(1)',
      'evil.example',
      '/documents\\..\\x',
      '/a\nb',
      '',
      null,
      undefined,
    ]) {
      assert.equal(safeReturnTo(bad), '/', `expected refusal of ${JSON.stringify(bad)}`);
    }
  });

  it('never returns to the login page, and refuses a path that is too long', () => {
    assert.equal(safeReturnTo('/login?returnTo=%2F'), '/');
    assert.equal(safeReturnTo('/' + 'a'.repeat(600)), '/');
  });
});

describe('loginAddressFor', () => {
  it('carries the page and the expired flag, encoded', () => {
    assert.equal(
      loginAddressFor('/documents/x?a=1&b=2'),
      '/login?returnTo=%2Fdocuments%2Fx%3Fa%3D1%26b%3D2&expired=1',
    );
  });
});

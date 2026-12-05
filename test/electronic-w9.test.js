import assert from 'node:assert/strict';
import test from 'node:test';
import { W9_CERTIFICATION, W9_REVISION, validateElectronicW9, renderElectronicW9Pdf } from '../lib/electronic-w9.js';

const input = {
  name: 'Démo Signer', businessName: 'Example Research LLC',
  classification: 'llc', llcClass: 'P', foreignOwners: true, exemptPayeeCode: '',
  fatcaCode: '', address: '1000 Example Blvd', city: 'Example City', state: 'XX', postalCode: '00000',
  accountNumbers: '', tinType: 'EIN', tin: '00-0000001', backupWithholding: false,
  certify: true, signature: '  Démo Signer  ',
};
const isValidationError = error => error.statusCode === 400;

test('accepts a completed electronically signed W-9 and only normalizes expected fields', () => {
  const w9 = validateElectronicW9({ ...input, unrecognized: 'value' });
  assert.equal(w9.revision, W9_REVISION);
  assert.equal(w9.signature, 'Démo Signer');
  assert.equal(w9.tin, '000000001');
  assert.equal(w9.foreignOwners, true);
  assert.equal(Object.hasOwn(w9, 'unrecognized'), false);
  assert.equal(W9_CERTIFICATION.clauses.length, 4);
});

test('requires the explicit certification and a separately entered printable signature', () => {
  for (const invalid of [
    { certify: false }, { certify: 'true' }, { signature: '' }, { signature: '田中' }, { signature: 'replace\u0000me' },
    { backupWithholding: undefined }, { foreignOwners: false, llcClass: '' }, { classification: 'c_corp' },
    { exemptPayeeCode: '14' }, { fatcaCode: 'N' }, { tin: '000000000' }, { tin: '000-00-0001' },
  ]) {
    assert.throws(() => validateElectronicW9({ ...input, ...invalid }), isValidationError);
  }
});

test('produces a one-page printable PDF with exact certification text and explicit item 2 exception when applicable', () => {
  const render = backupWithholding => renderElectronicW9Pdf(validateElectronicW9({ ...input, backupWithholding }), {
    signedAt: '2026-12-05T12:00:00.000Z', recordId: 'synthetic-test',
  });
  const standard = render(false).toString('ascii');
  const withheld = render(true).toString('ascii');
  assert.match(standard, /^%PDF-1\.4/);
  assert.match(standard, /\/Count 1/);
  assert.doesNotMatch(standard, /0\.7 w/);
  assert.match(withheld, /0\.7 w/);
  assert.ok(withheld.includes(Buffer.from('Item 2 crossed out:').toString('hex')));
  assert.ok(standard.includes(Buffer.from('Under penalties of perjury, I certify that:').toString('hex')));
  assert.ok(standard.includes(Buffer.from('Démo Signer', 'latin1').toString('hex')));
});

test('longest supported form content renders without leaving the printable area', () => {
  const fill = limit => 'A'.repeat(limit);
  const w9 = validateElectronicW9({
    ...input, classification: 'other', foreignOwners: false, otherClass: fill(70),
    name: fill(100), businessName: fill(100), address: fill(100), city: fill(65), state: fill(50),
    postalCode: fill(15), accountNumbers: fill(70), signature: fill(100), backupWithholding: true,
  });
  assert.doesNotThrow(() => renderElectronicW9Pdf(w9, { recordId: fill(36), signedAt: Date.now() }));
});

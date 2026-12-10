import test from 'node:test';
import assert from 'node:assert/strict';
import { promoterOnboarding } from '../lib/promoter-onboarding.js';

function fixture(accountId, account = {}) {
  const org = {id: 'promoter', stripeAccountId: accountId, profile: {businessEmail: 'owner@example.test'}};
  const store = {organizations: [org]};
  const links = [], creations = [];
  const stripe = {
    accounts: {
      retrieve: async id => { assert.equal(id, accountId); return account; },
      create: async (...args) => { creations.push(args); return {id: 'acct_new'}; }
    },
    accountLinks: {create: async params => { links.push(params); return {url: 'https://example.test/setup'}; }}
  };
  const run = statusOnly => promoterOnboarding({stripe, org, baseUrl: 'https://example.test', readStore: () => store, writeStore: updated => assert.equal(updated, store), statusOnly});
  return {run, org, links, creations};
}

test('setup saves the account before issuing a link and preserves organization on return and refresh', async () => {
  const f = fixture();
  await f.run(false);
  assert.equal(f.org.stripeAccountId, 'acct_new');
  assert.equal(f.creations[0][0].email, 'owner@example.test');
  assert.equal(f.creations[0][1].idempotencyKey, 'kv-tix-connect-promoter');
  assert.equal(f.links[0].account, 'acct_new');
  for (const [key, mode] of [['return_url', 'complete'], ['refresh_url', 'refresh']]) {
    const url = new URL(f.links[0][key]);
    assert.equal(url.searchParams.get('organization'), 'promoter');
    assert.equal(url.searchParams.get('connect'), mode);
  }
});

test('status checks never create accounts or links and require charges and payouts', async () => {
  for (const [id, charges_enabled, payouts_enabled, ready] of [
    [null, false, false, false], ['acct_test', true, false, false],
    ['acct_test', false, true, false], ['acct_test', true, true, true]
  ]) {
    const f = fixture(id, {charges_enabled, payouts_enabled});
    assert.deepEqual(await f.run(true), {ready});
    assert.equal(f.links.length + f.creations.length, 0);
  }
});

test('resuming incomplete onboarding issues a fresh link for the existing account', async () => {
  const f = fixture('acct_existing');
  await f.run(false);
  await f.run(false);
  assert.deepEqual(f.links.map(link => link.account), ['acct_existing', 'acct_existing']);
  assert.equal(f.creations.length, 0);
});

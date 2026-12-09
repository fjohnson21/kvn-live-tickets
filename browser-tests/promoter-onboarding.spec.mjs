import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fixture} from './fixture.mjs';

test('promoter return on mobile verifies the account and offers a fresh setup link', async t => {
  const site = await fixture();
  t.after(() => site.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({viewport: {width: 390, height: 844}});
  const application = await page.request.post(site.base + '/api/organizations/apply', {
    data: {name: 'Test promoter', email: 'promoter@example.test'}
  });
  assert.equal(application.status(), 201);
  const {organization} = await application.json();
  const endpoint = '/api/organizations/' + organization.id + '/connect';
  assert.equal((await page.request.post(site.base + endpoint)).status(), 401);
  await page.goto(site.base + '/dashboard.html');
  await page.locator('#ownerEmail').fill('owner@example.test');
  await page.locator('#ownerPassword').fill('synthetic mobile password');
  await page.locator('#ownerLogin button[type=submit]').click();
  await page.locator('#dashboard').waitFor({state: 'visible'});
  assert.equal((await page.request.post(site.base + endpoint)).status(), 503);
  await page.route('**' + endpoint, route => {
    const statusOnly = route.request().postDataJSON().statusOnly;
    return route.fulfill({json: statusOnly ? {ready: false} : {url: site.base + '/mock-stripe'}});
  });
  await page.route('**/mock-stripe', route => route.fulfill({body: 'Synthetic Stripe setup'}));
  await page.goto(site.base + '/dashboard.html?connect=complete&organization=' + organization.id);
  await page.getByRole('button', {name: 'Stripe Payouts · Continue setup'}).click();
  await page.waitForURL(site.base + '/mock-stripe');
});

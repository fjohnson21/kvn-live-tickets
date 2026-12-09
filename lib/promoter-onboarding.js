export async function promoterOnboarding({stripe, org, baseUrl, readStore, writeStore, statusOnly}) {
  let accountId = org.stripeAccountId;
  if (accountId) {
    const account = await stripe.accounts.retrieve(accountId);
    if (account.charges_enabled && account.payouts_enabled) return {ready: true};
  }
  if (statusOnly) return {ready: false};
  if (!accountId) {
    const account = await stripe.accounts.create({
      type: 'express', country: 'US', email: org.profile?.businessEmail || undefined,
      metadata: {organization_id: org.id},
      capabilities: {card_payments: {requested: true}, transfers: {requested: true}}
    }, {idempotencyKey: 'kv-tix-connect-' + org.id});
    const latest = readStore();
    const current = latest.organizations.find(item => item.id === org.id);
    if (!current) throw new Error('Organization no longer exists');
    current.stripeAccountId ||= account.id;
    accountId = current.stripeAccountId;
    writeStore(latest);
  }
  const dashboard = new URL('/dashboard.html', baseUrl);
  dashboard.searchParams.set('organization', org.id);
  dashboard.searchParams.set('connect', 'refresh');
  const refresh_url = dashboard.href;
  dashboard.searchParams.set('connect', 'complete');
  const link = await stripe.accountLinks.create({account: accountId, type: 'account_onboarding', refresh_url, return_url: dashboard.href});
  return {ready: false, url: link.url};
}

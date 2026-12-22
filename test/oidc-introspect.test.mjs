// Security Agent only introspects for a caller that names itself. Without client_id
// every session reads as inactive and sign-in loops forever.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createOidcRelyingParty } from '../integration/os/src/oidc-client.mjs';

test('introspection names the calling client', async () => {
  let sent;
  const rp = createOidcRelyingParty(
    { productId: 'fast', securityAgentUrl: 'http://127.0.0.1:8801', productOrigin: 'http://127.0.0.1:8787' },
    { fetchImpl: async (_url, init) => {
      sent = new URLSearchParams(init.body);
      return new Response(JSON.stringify({ active: sent.get('client_id') === 'fast' }), { headers: { 'content-type': 'application/json' } });
    } },
  );
  const result = await rp.introspectToken('token-value');
  assert.equal(sent.get('token'), 'token-value');
  assert.equal(result.active, true);
});

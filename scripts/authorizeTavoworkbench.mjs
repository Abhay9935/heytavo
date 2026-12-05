import assert from 'node:assert/strict';
import { GoogleAuth } from 'google-auth-library';

const project = 'devblueprint-ai-abk-1022';
const host = 'tavoworkbench.web.app';
const path = `https://identitytoolkit.googleapis.com/v2/projects/${project}/config`;
const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });

let operation = 'read';
try {
  const client = await auth.getClient();
  const read = async () => {
    const { data, headers } = await client.request({ url: path, method: 'GET' });
    assert.ok(Array.isArray(data.authorizedDomains), 'Firebase did not return its authorized domains');
    return { domains: data.authorizedDomains, etag: headers.get('etag') };
  };
  const { domains, etag } = await read();
  if (!domains.includes(host)) {
    operation = 'update';
    await client.request({
      url: `${path}?updateMask=authorizedDomains`,
      method: 'PATCH',
      data: { authorizedDomains: [...domains, host] },
      headers: etag ? { 'If-Match': etag } : undefined,
      retry: false,
    });
  }

  operation = 'verify';
  const { domains: verified } = await read();
  assert.ok(verified.includes(host) && domains.every((existing) => verified.includes(existing)));
  console.log(`::notice title=Verified Firebase Authentication domain::${host} is authorized in ${project}. All previous authorized domains remain present.`);
} catch (error) {
  const status = Number(error.response?.status);
  const detail = error.response?.data?.error?.status;
  const safeDetail = typeof detail === 'string' && /^[A-Z_]+$/.test(detail) ? ` ${detail}` : '';
  const reason = Number.isInteger(status) ? `HTTP ${status}${safeDetail}` : 'credentials or Auth configuration could not be verified';
  console.error(`::error title=Firebase Authentication update blocked::Could not ${operation} authorized domains for ${project} (${reason}).`);
  process.exitCode = 1;
}

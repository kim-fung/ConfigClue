const unknown = '::warning::Public npm metadata unverified; check registry access and publishing rights separately.';

async function metadata(url, signal) {
  const response = await fetch(url, { method: 'GET', credentials: 'omit', redirect: 'error', signal });
  if (response.redirected || !/^application\/json(?:;|$)/i.test(response.headers.get('content-type') ?? '')) {
    throw new Error('Unexpected registry response');
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > 1024 * 1024) throw new Error('Registry response exceeds limit');
    chunks.push(chunk);
  }
  const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  return { status: response.status, data };
}

export async function npmNameSignal() {
  const signal = AbortSignal.timeout(8000);
  try {
    const control = await metadata('https://registry.npmjs.org/npm/latest', signal);
    if (control.status !== 200 || control.data?.name !== 'npm' || Object.hasOwn(control.data, 'error') ||
        typeof control.data.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(control.data.version)) return unknown;
    const { status, data } = await metadata('https://registry.npmjs.org/configclue', signal);
    if (status === 404 && data?.error === 'Not found' && Object.keys(data).length === 1) {
      return 'configclue: no public record observed; not ownership/clearance.';
    }
    if (status === 200 && data?.name === 'configclue' && !Object.hasOwn(data, 'error')) {
      return 'configclue: record exists, verify rights.';
    }
    return unknown;
  } catch {
    // Registry errors and response bodies are untrusted. Only fixed messages reach the workflow log.
    return unknown;
  }
}

if (import.meta.main) console.log(await npmNameSignal());

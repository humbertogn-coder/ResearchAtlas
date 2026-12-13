import { baseUrl, demoPassword } from '../support/env';

/* eslint-disable @typescript-eslint/no-explicit-any -- test helper: response bodies are asserted field by field in the tests */

/** Minimal HTTP client with a cookie jar, standing in for a browser session. */
export class ApiClient {
  readonly cookies = new Map<string, string>();
  readonly origin = baseUrl();

  async request(
    method: string,
    path: string,
    options: { body?: unknown; origin?: string | null; headers?: Record<string, string> } = {},
  ): Promise<{ status: number; headers: Headers; json: any }> {
    const headers: Record<string, string> = { ...options.headers };
    if (this.cookies.size) headers.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    // Browsers attach Origin to state-changing requests; tests can override or drop it.
    const origin = options.origin === undefined ? (method === 'GET' ? null : this.origin) : options.origin;
    if (origin) headers.origin = origin;
    if (options.body !== undefined) headers['content-type'] = 'application/json';

    const response = await fetch(`${this.origin}${path}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : typeof options.body === 'string' ? options.body : JSON.stringify(options.body),
      redirect: 'manual',
    });
    for (const header of response.headers.getSetCookie()) {
      const [pair] = header.split(';');
      const index = pair!.indexOf('=');
      const name = pair!.slice(0, index);
      const value = pair!.slice(index + 1);
      if (value === '' || /max-age=0/i.test(header)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const text = await response.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: response.status, headers: response.headers, json };
  }

  get = (path: string, options?: Parameters<ApiClient['request']>[2]) => this.request('GET', path, options);
  post = (path: string, body?: unknown, options?: Parameters<ApiClient['request']>[2]) => this.request('POST', path, { ...options, body });
  put = (path: string, body?: unknown, options?: Parameters<ApiClient['request']>[2]) => this.request('PUT', path, { ...options, body });

  async login(email: string, password = demoPassword()) {
    return this.post('/api/v1/auth/login', { email, password });
  }
}

export async function signedIn(email: string): Promise<ApiClient> {
  const client = new ApiClient();
  const response = await client.login(email);
  if (response.status !== 200) throw new Error(`Could not sign in as ${email}: ${response.status} ${JSON.stringify(response.json)}`);
  return client;
}

import { describe, expect, it } from 'vitest';
import { readJson } from '../../src/providers/http.js';
import { ProviderError } from '../../src/providers/errors.js';

const respond = (body: string, type = 'application/json') => new Response(body, { status: 200, headers: { 'Content-Type': type } });

describe('readJson', () => {
  it('reads a plain JSON body', async () => {
    await expect(readJson(respond('{"ok":true}'))).resolves.toEqual({ ok: true });
  });

  it('reads a body with an SSE terminator glued to it', async () => {
    // Seen live on 9router: `{...chat.completion...}data: [DONE]\n\n` served as application/json.
    const body = '{"id":"x","choices":[{"message":{"content":"halo"}}]}data: [DONE]\n\n';
    await expect(readJson(respond(body, 'text/event-stream'))).resolves.toMatchObject({ id: 'x' });
  });

  it('reads the first document when two are concatenated and keeps braces inside strings intact', async () => {
    const body = '{"a":{"b":"}not-a-brace{"},"c":1}{"second":true}';
    await expect(readJson(respond(body))).resolves.toEqual({ a: { b: '}not-a-brace{' }, c: 1 });
  });

  it('still refuses a body that is not JSON at all', async () => {
    await expect(readJson(respond('<html>502</html>', 'text/html'))).rejects.toBeInstanceOf(ProviderError);
  });
});

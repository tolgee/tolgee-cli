import { Command } from 'commander';
import push from '#cli/commands/push.js';
import { createTolgeeClient } from '#cli/client/TolgeeClient.js';

async function pushAgainst(response: Response) {
  vi.stubGlobal('fetch', async () => response);
  const command: Command = push({
    push: {
      files: [{ path: './package.json', language: 'en' }],
      forceMode: 'OVERRIDE',
    },
  });
  command.setOptionValue(
    'client',
    createTolgeeClient({ baseUrl: 'http://tolgee.test', projectId: 1 })
  );
  await command.parseAsync([], { from: 'user' });
}

describe('push', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['with Content-Length: 0', { 'Content-Length': '0' }],
    ['without Content-Length', {}],
  ])(
    'fails when the import fails with an empty body (%s)',
    async (_, headers) => {
      const response = new Response('', { status: 429, headers });

      await expect(pushAgainst(response)).rejects.toThrow(/rate limited/);
    }
  );
});

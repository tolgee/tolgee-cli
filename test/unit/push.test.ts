import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Command } from 'commander';
import push from '#cli/commands/push.js';
import type { Schema } from '#cli/schema.js';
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

describe('push from a path with glob characters', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'tolgee-push-'));
    await mkdir(join(dir, 'app (old)'));
    await writeFile(join(dir, 'app (old)', 'en.json'), '{}');
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await rm(dir, { recursive: true, force: true });
  });

  async function pushedLanguages(config: Schema) {
    const languages: (string | undefined)[] = [];
    vi.stubGlobal('fetch', async (request: Request) => {
      const form = await request.formData();
      const params = JSON.parse(form.get('params') as string);
      languages.push(...params.fileMappings.map((m: any) => m.languageTag));
      return new Response('{}', {
        headers: { 'Content-Type': 'application/json' },
      });
    });
    const command: Command = push(config);
    command.setOptionValue(
      'client',
      createTolgeeClient({ baseUrl: 'http://tolgee.test', projectId: 1 })
    );
    await command.parseAsync([], { from: 'user' });
    return languages;
  }

  const root = () => dir.replace(/\\/g, '/');

  it('reads a file listed in push.files', async () => {
    const path = `${root()}/app (old)/en.json`;

    await expect(
      pushedLanguages({ push: { files: [{ path, language: 'en' }] } })
    ).resolves.toEqual(['en']);
  });

  it('finds files by a files template', async () => {
    const filesTemplate = [`${root()}/app (old)/{languageTag}.json`];

    await expect(pushedLanguages({ push: { filesTemplate } })).resolves.toEqual(
      ['en']
    );
  });
});

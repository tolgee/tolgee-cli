import { Command } from 'commander';
import pull from '#cli/commands/pull.js';
import { createTolgeeClient } from '#cli/client/TolgeeClient.js';
import { getETag } from '#cli/utils/eTagStorage.js';
import { prepareDir } from '#cli/utils/prepareDir.js';

vi.mock('#cli/utils/eTagStorage.js', () => ({
  getETag: vi.fn(),
  setETag: vi.fn(),
}));
vi.mock('#cli/utils/prepareDir.js', () => ({ prepareDir: vi.fn() }));

async function pullAgainst(status: number) {
  vi.stubGlobal('fetch', async () => new Response(null, { status }));
  const command: Command = pull({ pull: { path: './nonexistent' } });
  command.setOptionValue(
    'client',
    createTolgeeClient({ baseUrl: 'http://tolgee.test', projectId: 1 })
  );
  await command.parseAsync([], { from: 'user' });
}

describe('pull', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.mocked(getETag).mockReset();
    vi.mocked(prepareDir).mockReset();
  });

  it('fails before touching the directory on an error with an empty body', async () => {
    await expect(pullAgainst(429)).rejects.toThrow(/rate limited/);
    expect(prepareDir).not.toHaveBeenCalled();
  });

  it.each([412, 304])(
    'keeps the files when a conditional request returns %i',
    async (status) => {
      vi.mocked(getETag).mockReturnValue('"etag"');

      await pullAgainst(status);
      expect(prepareDir).not.toHaveBeenCalled();
    }
  );

  it('fails when an unconditional request returns 412', async () => {
    vi.mocked(getETag).mockReturnValue(undefined);

    await expect(pullAgainst(412)).rejects.toThrow(/status: 412/);
  });
});

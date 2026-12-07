import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const isNativePlatform = vi.fn();
const writeFile = vi.fn();
const share = vi.fn();

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => isNativePlatform() } }));
vi.mock('@capacitor/filesystem', () => ({
  Filesystem: { writeFile: (options: unknown) => writeFile(options) },
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
}));
vi.mock('@capacitor/share', () => ({ Share: { share: (options: unknown) => share(options) } }));

import { downloadText, saveExport } from './fileExport';

describe('saveExport on Android', () => {
  beforeEach(() => {
    isNativePlatform.mockReturnValue(true);
    writeFile.mockResolvedValue({ uri: 'file:///cache/training-export.json' });
    share.mockResolvedValue({ activityType: 'x' });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('writes the file to the cache folder, then opens the share sheet with its uri', async () => {
    const result = await saveExport('training-export.json', '{}\n', 'Training export');

    expect(result).toBe('shared');
    expect(writeFile).toHaveBeenCalledWith({
      path: 'training-export.json',
      data: '{}\n',
      directory: 'CACHE',
      encoding: 'utf8',
    });
    expect(share).toHaveBeenCalledWith({
      files: ['file:///cache/training-export.json'],
      dialogTitle: 'Training export',
    });
  });

  it('resolves cancelled, not an error, when the user closes the share sheet', async () => {
    share.mockRejectedValue(new Error('Share canceled'));
    await expect(saveExport('a.json', '{}\n')).resolves.toBe('cancelled');
  });

  it('rethrows a share failure that is not a cancel', async () => {
    share.mockRejectedValue(new Error('Activity not found'));
    await expect(saveExport('a.json', '{}\n')).rejects.toThrow('Activity not found');
  });

  it('does not share when the file could not be written', async () => {
    writeFile.mockRejectedValue(new Error('disk full'));
    await expect(saveExport('a.json', '{}\n')).rejects.toThrow('disk full');
    expect(share).not.toHaveBeenCalled();
  });
});

describe('saveExport on the web', () => {
  const clicks: { download: string; href: string }[] = [];

  beforeEach(() => {
    vi.useFakeTimers();
    isNativePlatform.mockReturnValue(false);
    clicks.length = 0;
    const anchor = {
      href: '',
      download: '',
      style: { display: '' },
      click() {
        clicks.push({ download: this.download, href: this.href });
      },
      remove() {},
    };
    vi.stubGlobal('document', {
      createElement: () => anchor,
      body: { appendChild: () => anchor },
    });
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:training'),
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('downloads through an anchor with the file name and revokes the object url afterwards', async () => {
    const result = await saveExport('training-export.json', '{}\n');

    expect(result).toBe('downloaded');
    expect(clicks).toEqual([{ download: 'training-export.json', href: 'blob:training' }]);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:training');
    expect(writeFile).not.toHaveBeenCalled();
  });

  it('types the download Blob with the given MIME type, JSON by default', async () => {
    const OriginalBlob = Blob;
    const types: string[] = [];
    vi.stubGlobal(
      'Blob',
      class extends OriginalBlob {
        constructor(parts?: BlobPart[], options?: BlobPropertyBag) {
          super(parts, options);
          types.push(options?.type ?? '');
        }
      },
    );

    await saveExport('SKILL.md', '# skill\n', 'Training AI skill', 'text/markdown');
    await saveExport('training-export.json', '{}\n');

    expect(types).toEqual(['text/markdown', 'application/json']);
  });

  it('exposes downloadText for the web snapshot', () => {
    downloadText('snapshot.json', '{}\n');
    expect(clicks).toHaveLength(1);
  });
});

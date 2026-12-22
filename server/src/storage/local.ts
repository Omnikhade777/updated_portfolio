import { createReadStream } from 'node:fs';
import { mkdir, rm, rmdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { assertSafeKey, type StorageProvider } from './types.js';

export class LocalStorage implements StorageProvider {
  constructor(private root: string) {
    this.root = path.resolve(root);
  }
  private abs(key: string) {
    assertSafeKey(key);
    const p = path.resolve(this.root, key);
    if (!p.startsWith(this.root + path.sep)) throw new Error('Unsafe storage key');
    return p;
  }
  async put(key: string, body: Buffer) {
    const p = this.abs(key);
    await mkdir(path.dirname(p), { recursive: true });
    await writeFile(p, body);
  }
  async delete(key: string) {
    const p = this.abs(key);
    await rm(p, { force: true });
    await rmdir(path.dirname(p)).catch(() => {}); // drop the per-media folder once empty
  }
  async read(key: string) {
    const p = this.abs(key);
    try {
      const s = await stat(p);
      return { stream: createReadStream(p), size: s.size };
    } catch {
      return null;
    }
  }
  publicUrl() {
    return null;
  }
}

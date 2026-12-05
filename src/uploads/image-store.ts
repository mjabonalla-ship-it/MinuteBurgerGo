import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Injectable, UnsupportedMediaTypeException } from '@nestjs/common';
import { imagesFolder } from '../configure-app.js';
import { imageType } from './image-type.js';

/**
 * Saves uploaded photos in public/images under a random name (u-<uuid>.<ext>)
 * and returns the path the app loads them from: /images/<name>.
 */
@Injectable()
export class ImageStore {
  async save(data: Buffer): Promise<string> {
    const ext = imageType(data);
    if (!ext)
      throw new UnsupportedMediaTypeException(
        'Upload a PNG, JPG or WebP photo',
      );
    const name = `u-${randomUUID()}.${ext}`;
    const folder = imagesFolder();
    await mkdir(folder, { recursive: true });
    await writeFile(join(folder, name), data, { flag: 'wx' });
    return `/images/${name}`;
  }
}

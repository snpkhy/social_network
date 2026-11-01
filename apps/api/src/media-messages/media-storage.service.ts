import { BadRequestException, Injectable } from '@nestjs/common';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import type { MemoryUploadedFile } from '../users/uploaded-file.type';
import { randomUUID } from 'crypto';
import { getExtensionForMime } from 'src/common/utils/mime.utils';

/**
 * Responsible solely for persisting media files to disk and producing
 * its public path relative to the API (`/uploads/media/...`); clients
 * resolve it against their own API URL.
 *
 * MIME-type classification (isImage, extensionByMime) has been moved to
 * src/common/utils/mime.utils.ts so that each class has a single reason
 * to change (SRP).
 */
@Injectable()
export class MediaStorageService {
  async storeMedia(chatId: string, file: MemoryUploadedFile): Promise<string> {
    const extension = this.getExtension(file.mimetype);
    const directory = join(process.cwd(), 'uploads', 'media', chatId);

    await mkdir(directory, { recursive: true });

    const filename = `${randomUUID()}-${Date.now()}${extension}`;
    await writeFile(join(directory, filename), file.buffer);

    return `/uploads/media/${chatId}/${filename}`;
  }

  private getExtension(mimeType: string): string {
    const extension = getExtensionForMime(mimeType);
    if (!extension) {
      throw new BadRequestException(`Unsupported file format: ${mimeType}`);
    }
    return extension;
  }
}

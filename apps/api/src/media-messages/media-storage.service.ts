import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import type { MemoryUploadedFile } from '../users/uploaded-file.type';
import { randomUUID } from 'crypto';
import { getExtensionForMime } from 'src/common/utils/mime.utils';

/**
 * Responsible solely for persisting media files to disk and producing
 * a public URL for the stored file.
 *
 * MIME-type classification (isImage, extensionByMime) has been moved to
 * src/common/utils/mime.utils.ts so that each class has a single reason
 * to change (SRP).
 */
@Injectable()
export class MediaStorageService {
  constructor(private readonly configService: ConfigService) {}

  async storeMedia(chatId: string, file: MemoryUploadedFile): Promise<string> {
    const extension = this.getExtension(file.mimetype);
    const directory = join(process.cwd(), 'uploads', 'media', chatId);

    await mkdir(directory, { recursive: true });

    const filename = `${randomUUID()}-${Date.now()}${extension}`;
    await writeFile(join(directory, filename), file.buffer);

    return `${this.getBaseUrl()}/uploads/media/${chatId}/${filename}`;
  }

  private getExtension(mimeType: string): string {
    const extension = getExtensionForMime(mimeType);
    if (!extension) {
      throw new BadRequestException(`Unsupported file format: ${mimeType}`);
    }
    return extension;
  }

  private getBaseUrl(): string {
    const configuredUrl = this.configService
      .get<string>('APP_URL')
      ?.replace(/\/$/, '');
    if (configuredUrl) {
      return configuredUrl;
    }

    const port = this.configService.get<string>('PORT') ?? '8000';
    return `http://localhost:${port}`;
  }
}

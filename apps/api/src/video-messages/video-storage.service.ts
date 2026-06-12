import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import type { MemoryUploadedFile } from '../users/uploaded-file.type';
import { randomUUID } from 'crypto';

@Injectable()
export class VideoStorageService {
  private readonly extensionByMime = new Map<string, string>([
    ['video/webm', '.webm'],
    ['video/webm;codecs=vp8,opus', '.webm'],
    ['video/webm;codecs=vp9,opus', '.webm'],
    ['video/mp4', '.mp4'],
    ['video/x-matroska', '.mkv'],
    ['application/octet-stream', '.bin'], // E2EE-encrypted blob
  ]);

  constructor(private readonly configService: ConfigService) {}

  async storeVideoMessage(
    chatId: string,
    file: MemoryUploadedFile,
  ): Promise<string> {
    const extension = this.getExtension(file.mimetype);
    const directory = join(process.cwd(), 'uploads', 'video', chatId);

    await mkdir(directory, { recursive: true });

    const filename = `${randomUUID()}-${Date.now()}${extension}`;
    await writeFile(join(directory, filename), file.buffer);

    return `${this.getBaseUrl()}/uploads/video/${chatId}/${filename}`;
  }

  private getExtension(mimeType: string): string {
    const baseMimeType = mimeType.split(';')[0].trim();
    const extension =
      this.extensionByMime.get(baseMimeType) ||
      this.extensionByMime.get(mimeType);

    if (!extension) {
      throw new BadRequestException(
        `Unsupported video format: ${mimeType}. Allowed: WebM, MP4, encrypted (octet-stream)`,
      );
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

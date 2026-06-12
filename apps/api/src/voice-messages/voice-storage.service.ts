import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import type { MemoryUploadedFile } from '../users/uploaded-file.type';
import { randomUUID } from 'crypto';

@Injectable()
export class VoiceStorageService {
  private readonly extensionByMime = new Map<string, string>([
    ['audio/webm', '.webm'],
    ['audio/webm;codecs=opus', '.webm'],
    ['audio/ogg', '.ogg'],
    ['audio/mp4', '.m4a'],
    ['audio/mpeg', '.mp3'],
    ['audio/x-matroska', '.mkv'],
    ['application/octet-stream', '.bin'], // E2EE-encrypted blob
  ]);

  constructor(private readonly configService: ConfigService) {}

  async storeVoiceMessage(
    chatId: string,
    file: MemoryUploadedFile,
  ): Promise<string> {
    const extension = this.getExtension(file.mimetype);
    const directory = join(process.cwd(), 'uploads', 'voice', chatId);

    await mkdir(directory, { recursive: true });

    const filename = `${randomUUID()}-${Date.now()}${extension}`;
    await writeFile(join(directory, filename), file.buffer);

    return `${this.getBaseUrl()}/uploads/voice/${chatId}/${filename}`;
  }

  private getExtension(mimeType: string): string {
    const baseMimeType = mimeType.split(';')[0].trim();
    const extension =
      this.extensionByMime.get(baseMimeType) ||
      this.extensionByMime.get(mimeType);

    if (!extension) {
      throw new BadRequestException(
        `Unsupported audio format: ${mimeType}. Allowed: WebM, OGG, MP4, MP3`,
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

import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import type { MemoryUploadedFile } from './uploaded-file.type';

@Injectable()
export class AvatarStorageService {
  private readonly extensionByMime = new Map<string, string>([
    ['image/jpeg', '.jpg'],
    ['image/png', '.png'],
    ['image/gif', '.gif'],
    ['image/webp', '.webp'],
  ]);

  constructor(private readonly configService: ConfigService) {}

  async storeAvatar(userId: string, file: MemoryUploadedFile): Promise<string> {
    const extension = this.getExtension(file.mimetype);
    const directory = join(process.cwd(), 'uploads', 'avatars');

    await mkdir(directory, { recursive: true });

    const filename = `${userId}-${Date.now()}${extension}`;
    await writeFile(join(directory, filename), file.buffer);

    return `${this.getBaseUrl()}/uploads/avatars/${filename}`;
  }

  private getExtension(mimeType: string): string {
    const extension = this.extensionByMime.get(mimeType);
    if (!extension) {
      throw new BadRequestException(
        'Only JPEG, PNG, GIF, or WebP avatars are allowed',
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

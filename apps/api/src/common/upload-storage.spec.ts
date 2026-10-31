import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { AvatarStorageService } from 'src/users/avatar-storage.service';
import type { MemoryUploadedFile } from 'src/users/uploaded-file.type';
import { MediaStorageService } from 'src/media-messages/media-storage.service';
import { VideoStorageService } from 'src/video-messages/video-storage.service';
import { VoiceStorageService } from 'src/voice-messages/voice-storage.service';

jest.mock('fs/promises', () => ({
  mkdir: jest.fn().mockResolvedValue(undefined),
  writeFile: jest.fn().mockResolvedValue(undefined),
}));

const chatId = '6f1c2a4e-0d1b-4c3e-9a8f-2b7d5e4c1a90';
const userId = '0b9e3d27-5c6a-4f18-8e2d-7a4b1c9f3e65';

const file = (mimetype: string): MemoryUploadedFile =>
  ({ mimetype, buffer: Buffer.from('x') }) as MemoryUploadedFile;

// Шляхи зберігаються відносно API: клієнт сам додає свій API URL (A9).
describe('upload storage services', () => {
  const cases: Array<{
    name: string;
    store: () => Promise<string>;
    path: RegExp;
    directory: string[];
  }> = [
    {
      name: 'avatar',
      store: () =>
        new AvatarStorageService().storeAvatar(userId, file('image/png')),
      path: new RegExp(`^/uploads/avatars/${userId}-\\d+\\.png$`),
      directory: ['avatars'],
    },
    {
      name: 'media',
      store: () =>
        new MediaStorageService().storeMedia(chatId, file('image/jpeg')),
      path: new RegExp(`^/uploads/media/${chatId}/[0-9a-f-]{36}-\\d+\\.jpg$`),
      directory: ['media', chatId],
    },
    {
      name: 'voice',
      store: () =>
        new VoiceStorageService().storeVoiceMessage(
          chatId,
          file('audio/webm;codecs=opus'),
        ),
      path: new RegExp(`^/uploads/voice/${chatId}/[0-9a-f-]{36}-\\d+\\.webm$`),
      directory: ['voice', chatId],
    },
    {
      name: 'video',
      store: () =>
        new VideoStorageService().storeVideoMessage(
          chatId,
          file('application/octet-stream'),
        ),
      path: new RegExp(`^/uploads/video/${chatId}/[0-9a-f-]{36}-\\d+\\.bin$`),
      directory: ['video', chatId],
    },
  ];

  beforeEach(() => jest.clearAllMocks());

  it.each(cases)(
    '$name: returns a path relative to the API, not an absolute URL',
    async ({ store, path, directory }) => {
      const stored = await store();

      expect(stored).toMatch(path);

      const uploadsDir = join(process.cwd(), 'uploads', ...directory);
      expect(mkdir).toHaveBeenCalledWith(uploadsDir, { recursive: true });
      // Файл на диску лежить саме там, куди вказує збережений шлях.
      expect(writeFile).toHaveBeenCalledWith(
        join(uploadsDir, stored.split('/').pop()!),
        expect.any(Buffer),
      );
    },
  );
});

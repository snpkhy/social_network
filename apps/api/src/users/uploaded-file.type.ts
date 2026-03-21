/** Результат FileInterceptor (memory storage). */
export type MemoryUploadedFile = {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
};

import type { UploadAdapter } from "./types";

/** Web: a `File` keeps its own name unless `fileName` is given. */
export const blobUploads: UploadAdapter<Blob> = {
  append(form, field, file, fileName) {
    if (fileName === undefined) {
      form.append(field, file);
    } else {
      form.append(field, file, fileName);
    }
  },
};

/** A file on the phone (cache directory, camera, picker). */
export interface NativeUploadFile {
  uri: string;
  name: string;
  /** MIME type. */
  type: string;
}

/** iOS / Android: React Native's `FormData` reads `{ uri, name, type }` from disk itself. */
export const nativeFileUploads: UploadAdapter<NativeUploadFile> = {
  append(form, field, file, fileName) {
    const part = {
      uri: file.uri,
      name: fileName ?? file.name,
      type: file.type,
    };
    form.append(field, part as unknown as Blob);
  },
};

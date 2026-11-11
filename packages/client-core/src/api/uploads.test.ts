import { describe, expect, it, vi } from "vitest";

import { blobUploads, nativeFileUploads } from "./uploads";

describe("upload adapters", () => {
  it("web appends a Blob under the given name or the file's own", () => {
    const form = new FormData();
    blobUploads.append(form, "file", new Blob(["a"]), "voice.m4a");
    blobUploads.append(form, "other", new File(["b"], "photo.png"));

    expect((form.get("file") as File).name).toBe("voice.m4a");
    expect((form.get("other") as File).name).toBe("photo.png");
  });

  it("phones append { uri, name, type } for React Native's FormData", () => {
    const append = vi.fn();
    const form = { append } as unknown as FormData;
    const file = {
      uri: "file:///cache/a.bin",
      name: "a.bin",
      type: "application/octet-stream",
    };

    nativeFileUploads.append(form, "file", file);
    nativeFileUploads.append(form, "file", file, "voice.m4a");

    expect(append).toHaveBeenNthCalledWith(1, "file", file);
    expect(append).toHaveBeenNthCalledWith(2, "file", {
      ...file,
      name: "voice.m4a",
    });
  });
});

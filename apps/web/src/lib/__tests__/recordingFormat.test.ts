import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  isMp4MimeType,
  isUnsupportedMediaError,
  pickRecordingMimeType,
  recordingFileName,
} from '../recordingFormat';

const supports =
  (...types: string[]) =>
  (mimeType: string) =>
    types.includes(mimeType);

describe('pickRecordingMimeType', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('prefers AAC in MP4 for voice when the browser records it (Chrome 126+, Safari)', () => {
    expect(
      pickRecordingMimeType(
        'voice',
        supports('audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus'),
      ),
    ).toBe('audio/mp4;codecs=mp4a.40.2');
  });

  it('takes plain audio/mp4 when the browser does not accept codec parameters', () => {
    expect(
      pickRecordingMimeType('voice', supports('audio/mp4', 'audio/webm;codecs=opus')),
    ).toBe('audio/mp4');
  });

  it('falls back to WebM Opus for voice when MP4 is not supported (Firefox)', () => {
    expect(
      pickRecordingMimeType(
        'voice',
        supports('audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'),
      ),
    ).toBe('audio/webm;codecs=opus');
  });

  it('falls back to Ogg Opus for voice as the last resort', () => {
    expect(pickRecordingMimeType('voice', supports('audio/ogg;codecs=opus'))).toBe(
      'audio/ogg;codecs=opus',
    );
  });

  it('prefers H.264 + AAC in MP4 for video', () => {
    expect(
      pickRecordingMimeType(
        'video',
        supports('video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus'),
      ),
    ).toBe('video/mp4;codecs=avc1,mp4a.40.2');
  });

  it('accepts a full H.264 profile string when the short form is rejected', () => {
    expect(
      pickRecordingMimeType(
        'video',
        supports('video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm'),
      ),
    ).toBe('video/mp4;codecs=avc1.42E01E,mp4a.40.2');
  });

  it('falls back to WebM VP9, then VP8, for video', () => {
    expect(
      pickRecordingMimeType(
        'video',
        supports('video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus'),
      ),
    ).toBe('video/webm;codecs=vp9,opus');
    expect(pickRecordingMimeType('video', supports('video/webm;codecs=vp8,opus'))).toBe(
      'video/webm;codecs=vp8,opus',
    );
  });

  it('returns undefined when nothing is supported so the browser picks its default', () => {
    expect(pickRecordingMimeType('voice', supports())).toBeUndefined();
    expect(pickRecordingMimeType('video', supports())).toBeUndefined();
  });

  it('skips candidates whose check throws', () => {
    const isTypeSupported = (mimeType: string) => {
      if (mimeType.includes('codecs=')) throw new Error('bad type');
      return mimeType === 'audio/mp4';
    };
    expect(pickRecordingMimeType('voice', isTypeSupported)).toBe('audio/mp4');
  });

  it('uses MediaRecorder.isTypeSupported by default', () => {
    const isTypeSupported = vi.fn((mimeType: string) => mimeType === 'video/mp4');
    vi.stubGlobal('MediaRecorder', { isTypeSupported });
    expect(pickRecordingMimeType('video')).toBe('video/mp4');
    expect(isTypeSupported).toHaveBeenCalledWith('video/mp4;codecs=avc1,mp4a.40.2');
  });

  it('returns undefined without MediaRecorder', () => {
    vi.stubGlobal('MediaRecorder', undefined);
    expect(pickRecordingMimeType('voice')).toBeUndefined();
  });
});

describe('isMp4MimeType', () => {
  it.each([
    ['audio/mp4', true],
    ['audio/mp4;codecs=mp4a.40.2', true],
    ['video/mp4; codecs="avc1,mp4a.40.2"', true],
    ['audio/webm;codecs=opus', false],
    ['video/webm', false],
    ['', false],
    [undefined, false],
  ])('%s → %s', (mimeType, expected) => {
    expect(isMp4MimeType(mimeType)).toBe(expected);
  });
});

describe('recordingFileName', () => {
  it.each([
    ['voice', 'audio/mp4;codecs=mp4a.40.2', 'voice.m4a'],
    ['voice', 'audio/mp4', 'voice.m4a'],
    ['voice', 'audio/webm;codecs=opus', 'voice.webm'],
    ['voice', 'audio/ogg;codecs=opus', 'voice.ogg'],
    ['voice', '', 'voice.webm'],
    ['video', 'video/mp4;codecs=avc1,mp4a.40.2', 'video.mp4'],
    ['video', 'video/webm;codecs=vp9,opus', 'video.webm'],
    ['video', undefined, 'video.webm'],
  ] as const)('%s %s → %s', (kind, mimeType, expected) => {
    expect(recordingFileName(kind, mimeType)).toBe(expected);
  });
});

describe('isUnsupportedMediaError', () => {
  const mediaError = (code: number) => ({ code }) as MediaError;

  it('treats decode and unsupported-source errors as "cannot play here"', () => {
    expect(isUnsupportedMediaError(mediaError(3))).toBe(true);
    expect(isUnsupportedMediaError(mediaError(4))).toBe(true);
  });

  it('ignores aborted and network errors', () => {
    expect(isUnsupportedMediaError(mediaError(1))).toBe(false);
    expect(isUnsupportedMediaError(mediaError(2))).toBe(false);
    expect(isUnsupportedMediaError(null)).toBe(false);
  });
});

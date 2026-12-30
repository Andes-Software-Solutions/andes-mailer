import { formatBytes } from './format-bytes';

describe('formatBytes', () => {
  it.each([
    [10, '1 KB'],
    [184_320, '180 KB'],
    [4_404_019, '4.2 MB'],
    [26_214_400, '25 MB'],
  ])('writes %i bytes as %s', (bytes, text) => {
    expect(formatBytes(bytes)).toBe(text);
  });
});

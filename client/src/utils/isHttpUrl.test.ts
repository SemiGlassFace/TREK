import { describe, expect, it } from 'vitest';
import { isHttpUrl } from './isHttpUrl';

describe('isHttpUrl', () => {
  it('accepts http and https links', () => {
    expect(isHttpUrl('https://photos.example/a')).toBe(true);
    expect(isHttpUrl('http://photos.example/a')).toBe(true);
  });
  it('refuses other schemes and text that is no URL', () => {
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpUrl('ftp://x.example')).toBe(false);
    expect(isHttpUrl('not a url')).toBe(false);
  });
});

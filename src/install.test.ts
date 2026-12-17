import { describe, expect, it } from 'vitest';
import { installKind, type InstallContext } from './install';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36';
const FIREFOX = 'Mozilla/5.0 (Android 14; Mobile; rv:127.0) Gecko/127.0 Firefox/127.0';

const kind = (patch: Partial<InstallContext>) =>
  installKind({ userAgent: ANDROID, phone: true, installed: false, canPrompt: false, ...patch });

describe('installKind', () => {
  it('uses the browser dialog where it is offered', () => {
    expect(kind({ canPrompt: true })).toBe('prompt');
  });

  it('gives instructions where there is no dialog', () => {
    expect(kind({ userAgent: IPHONE })).toBe('ios');
    expect(kind({ userAgent: `${IPHONE} Instagram 300.0` })).toBe('ios-in-app');
    expect(kind({ userAgent: FIREFOX })).toBe('menu');
  });

  it('offers nothing on a computer, or once installed', () => {
    expect(kind({ canPrompt: true, phone: false })).toBeNull();
    expect(kind({ userAgent: IPHONE, installed: true })).toBeNull();
  });

  it('waits for Chrome to offer', () => {
    expect(kind({})).toBeNull();
  });
});

import { tokenStorage } from './tokenStorage.ts';

describe('tokenStorage', () => {
  it('stores, reads and clears the token', () => {
    expect(tokenStorage.get()).toBeNull();

    tokenStorage.set('abc.def.ghi');
    expect(tokenStorage.get()).toBe('abc.def.ghi');

    tokenStorage.clear();
    expect(tokenStorage.get()).toBeNull();
  });

  it('treats unavailable storage (e.g. blocked by privacy settings) as logged out', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });

    expect(tokenStorage.get()).toBeNull();
  });

  it('does not crash when the token cannot be saved', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });

    expect(() => tokenStorage.set('abc')).not.toThrow();
  });
});

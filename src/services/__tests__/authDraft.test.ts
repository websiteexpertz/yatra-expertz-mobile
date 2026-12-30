import { clearAuthDraft, getAuthDraft, hasLiveGrant, setAuthDraft } from '@/services/authDraft';

afterEach(() => clearAuthDraft());

describe('authDraft verification grants', () => {
  it('stores and returns a live grant', () => {
    setAuthDraft({ email: 'a@b.com', purpose: 'signup', verificationGrant: 'g1', grantExpiresAt: Date.now() + 60_000 });
    expect(hasLiveGrant(getAuthDraft())).toBe(true);
  });

  it('rejects an expired grant', () => {
    setAuthDraft({ email: 'a@b.com', verificationGrant: 'g1', grantExpiresAt: Date.now() - 1 });
    expect(hasLiveGrant(getAuthDraft())).toBe(false);
  });

  it('rejects a missing grant', () => {
    setAuthDraft({ email: 'a@b.com', purpose: 'signup' });
    expect(hasLiveGrant(getAuthDraft())).toBe(false);
  });

  it('clears the grant entirely', () => {
    setAuthDraft({ email: 'a@b.com', verificationGrant: 'g1' });
    clearAuthDraft();
    expect(getAuthDraft()).toBeNull();
  });
});

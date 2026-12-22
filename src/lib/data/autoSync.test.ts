import { beforeEach, describe, expect, it, vi } from 'vitest';

const syncNow = vi.fn(async () => {});
let signedIn = true;
vi.mock('./cloud', () => ({ syncNow: () => syncNow(), hasSavedSignIn: () => signedIn, cloudError: String }));
vi.mock('./push', () => ({ saveReminderPlan: async () => {} }));

const settle = () => new Promise((r) => setTimeout(r, 0));

describe('syncing by itself (the owner, 2026-12-22)', () => {
  const answer = async () => (await import('@/store/progress')).useProgressStore.getState().recordResult('a', `q${Math.random()}`, true);
  beforeEach(() => {
    vi.resetModules();
    syncNow.mockReset();
    syncNow.mockResolvedValue(undefined);
    signedIn = true;
  });

  it('sends a sitting when it is left, even seconds after the last sync, and not again with nothing new', async () => {
    const { startAutoSync, syncAfterStudy } = await import('./autoSync');
    startAutoSync();
    await settle();
    expect(syncNow).toHaveBeenCalledTimes(1);
    await answer();
    syncAfterStudy();
    await settle();
    expect(syncNow).toHaveBeenCalledTimes(2);
    syncAfterStudy();
    await settle();
    expect(syncNow).toHaveBeenCalledTimes(2);
  });

  it('sends what was answered while a sync ran, once that one is done', async () => {
    const { syncAfterStudy } = await import('./autoSync');
    let done = () => {};
    syncNow.mockImplementationOnce(() => new Promise<void>((r) => (done = r)));
    await answer();
    syncAfterStudy();
    await answer();
    syncAfterStudy();
    expect(syncNow).toHaveBeenCalledTimes(1);
    done();
    await settle();
    await settle();
    expect(syncNow).toHaveBeenCalledTimes(2);
  });

  it('tries again next time after a sync that failed, and does nothing signed out', async () => {
    const { syncAfterStudy } = await import('./autoSync');
    syncNow.mockRejectedValueOnce(new Error('offline'));
    await answer();
    syncAfterStudy();
    await settle();
    syncAfterStudy();
    await settle();
    expect(syncNow).toHaveBeenCalledTimes(2);
    signedIn = false;
    await answer();
    syncAfterStudy();
    expect(syncNow).toHaveBeenCalledTimes(2);
  });
});

import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { IPublicClientApplication } from '@azure/msal-browser';
import { provideTestAppConfig, testApiScope, testAppConfig } from '@testing/app-config';
import {
  fakeAccount,
  fakeAuthResult,
  provideFakeMsal,
  signedInMsal,
  signedOutMsal,
} from '@testing/msal';
import { vi } from 'vitest';
import { buildInterceptorConfig } from './msal-config';
import { TOKEN_REFRESH_INTERVAL_MS } from './token-refresh';

describe('keepTokensFresh', () => {
  const acquireTokenSilent = vi.fn<IPublicClientApplication['acquireTokenSilent']>();
  const acquireTokenRedirect = vi.fn<IPublicClientApplication['acquireTokenRedirect']>();

  async function start(instance: IPublicClientApplication): Promise<void> {
    TestBed.configureTestingModule({
      providers: [provideTestAppConfig(), provideFakeMsal(instance)],
    });

    await TestBed.inject(ApplicationInitStatus).donePromise;
    await vi.advanceTimersByTimeAsync(0);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    acquireTokenSilent.mockReset().mockImplementation(() => Promise.resolve(fakeAuthResult()));
    acquireTokenRedirect.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks for a token every 5 minutes, renewing the refresh token ahead of its 24 hours', async () => {
    await start(signedInMsal({ acquireTokenSilent }));
    expect(acquireTokenSilent).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(5 * 60 * 1000);

    expect(acquireTokenSilent).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        account: fakeAccount(),
        scopes: [testApiScope, 'openid'],
        refreshTokenExpirationOffsetSeconds: 7200,
      }),
    );

    await vi.advanceTimersByTimeAsync(5 * 60 * 1000);

    expect(acquireTokenSilent).toHaveBeenCalledTimes(2);
  });

  it('skips the cache on the first run and then hourly, so API traffic cannot hide an old refresh token', async () => {
    await start(signedInMsal({ acquireTokenSilent }));

    await vi.advanceTimersByTimeAsync(25 * TOKEN_REFRESH_INTERVAL_MS);

    const forcedRuns = acquireTokenSilent.mock.calls.flatMap(([request], run) =>
      request.forceRefresh ? [run] : [],
    );
    expect(acquireTokenSilent).toHaveBeenCalledTimes(25);
    expect(forcedRuns).toEqual([0, 12, 24]);
  });

  it("differs from an API call's token request, which MSAL would otherwise merge with it", async () => {
    await start(signedInMsal({ acquireTokenSilent }));
    await vi.advanceTimersByTimeAsync(2 * TOKEN_REFRESH_INTERVAL_MS);

    const [apiScopes] = buildInterceptorConfig(testAppConfig).protectedResourceMap.values();

    const [, [cachedRun]] = acquireTokenSilent.mock.calls;
    expect(cachedRun.forceRefresh).toBe(false);
    expect(cachedRun.scopes).not.toEqual(apiScopes);
  });

  it('does nothing while nobody is signed in', async () => {
    await start(signedOutMsal({ acquireTokenSilent }));

    await vi.advanceTimersByTimeAsync(TOKEN_REFRESH_INTERVAL_MS);

    expect(acquireTokenSilent).not.toHaveBeenCalled();
  });

  it('keeps trying after a failure and never redirects', async () => {
    acquireTokenSilent.mockRejectedValueOnce(new Error('interaction_required'));
    await start(signedInMsal({ acquireTokenSilent, acquireTokenRedirect }));

    await vi.advanceTimersByTimeAsync(2 * TOKEN_REFRESH_INTERVAL_MS);

    expect(acquireTokenSilent).toHaveBeenCalledTimes(2);
    expect(acquireTokenRedirect).not.toHaveBeenCalled();
  });

  it('does not start a run while the last one is unfinished', async () => {
    acquireTokenSilent.mockReturnValue(new Promise(() => undefined));
    await start(signedInMsal({ acquireTokenSilent }));

    await vi.advanceTimersByTimeAsync(3 * TOKEN_REFRESH_INTERVAL_MS);

    expect(acquireTokenSilent).toHaveBeenCalledTimes(1);
  });

  it('stops with the app', async () => {
    await start(signedInMsal({ acquireTokenSilent }));

    TestBed.resetTestingModule();
    await vi.advanceTimersByTimeAsync(TOKEN_REFRESH_INTERVAL_MS);

    expect(acquireTokenSilent).not.toHaveBeenCalled();
  });
});

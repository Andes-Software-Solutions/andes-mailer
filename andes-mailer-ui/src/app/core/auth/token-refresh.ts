import { DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MsalService } from '@azure/msal-angular';
import { APP_CONFIG } from '@core/config/app-config-token';
import { EMPTY, catchError, exhaustMap, interval } from 'rxjs';

export const TOKEN_REFRESH_INTERVAL_MS = 5 * 60 * 1000;

/**
 * One run in this many, an hour apart, skips MSAL's cache. MSAL looks at the refresh token's age
 * only when it has no usable access token, and API calls can keep renewing that ahead of this timer.
 */
const RUNS_PER_FORCED_REFRESH = 12;

/**
 * Entra ends a single-page app's refresh token 24 hours after sign-in, however often it is used.
 * With this much of it left, MSAL starts a new 24 hours through its hidden iframe instead. Keep it
 * longer than the time between forced runs, so that at least one falls inside the window.
 */
const REFRESH_TOKEN_RENEWAL_OFFSET_SECONDS = 2 * 60 * 60;

/**
 * Keeps the session alive while the app is open. MSAL answers from its cache until the access
 * token nears expiry (`tokenRenewalOffsetSeconds`), so most runs never reach Entra. The first run
 * is a forced one, so that reloading the page often does not keep putting it off.
 */
export function keepTokensFresh(): void {
  const msal = inject(MsalService);
  // MSAL merges identical requests in flight, and its comparison ignores the offset below. `openid`,
  // which MSAL adds to every request anyway, keeps this one apart from authInterceptor's; merged, a
  // failure here would reach a waiting API call and make it redirect.
  const scopes = [...inject(APP_CONFIG).auth.apiScopes, 'openid'];

  interval(TOKEN_REFRESH_INTERVAL_MS)
    .pipe(
      exhaustMap((run) => {
        const account = msal.instance.getActiveAccount();

        if (!account) {
          return EMPTY;
        }

        return msal
          .acquireTokenSilent({
            account,
            scopes,
            forceRefresh: run % RUNS_PER_FORCED_REFRESH === 0,
            refreshTokenExpirationOffsetSeconds: REFRESH_TOKEN_RENEWAL_OFFSET_SECONDS,
          })
          .pipe(
            // Never a redirect from here: it would reload the page under someone's work. The next
            // request renews the token, or redirects, through authInterceptor.
            catchError(() => EMPTY),
          );
      }),
      takeUntilDestroyed(inject(DestroyRef)),
    )
    .subscribe();
}

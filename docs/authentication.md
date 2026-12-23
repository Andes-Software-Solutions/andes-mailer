# Authentication

Both apps sign users in with Microsoft Entra ID. The UI has no login form: a user who is not signed in goes straight to Microsoft, and the API accepts only tokens that carry the `access_as_user` scope. The UI also has no sign-out, by design. This page explains how the pieces fit, which screens cover each sign-in state (including accounts with no access), why there is no sign-out and what that means on a shared computer, what the Entra app registration and the host must provide, and what is still missing.

## How sign-in works

The UI uses [`@azure/msal-angular`](https://learn.microsoft.com/en-us/entra/msal/angular/) (6.3.3) on top of `@azure/msal-browser` (5.30.0), wired the way Microsoft documents it for standalone Angular apps. That keeps the app on a path Microsoft maintains and tests, instead of a hand-written layer that had to track MSAL's internals.

`provideMsal()` (`src/app/core/auth/provide-msal.ts`) is the one place that sets it up, and `app.config.ts` spreads it into the providers. It registers:

- `MSAL_INSTANCE`, a factory that builds the `PublicClientApplication` from `config.json` and the page's base URI (`src/app/core/auth/msal-config.ts`). Tokens live in `sessionStorage`, so they do not outlive the tab. MSAL's logger writes warnings and errors to the console; PII logging stays off.
- `MSAL_GUARD_CONFIG`: redirect interaction, the API scopes from `config.json`, and `loginFailedRoute` set to `/login-failed`.
- `MSAL_INTERCEPTOR_CONFIG`: redirect interaction and a `protectedResourceMap` that holds `/api/*` only, with `strictMatching: true`.
- `MsalService`, `MsalGuard`, `MsalBroadcastService`, and `MsalInterceptor`.
- Two app initializers: one handles the redirect response (see [What the initializer does](#what-the-initializer-does)), and one renews tokens in the background (see [Token renewal](#token-renewal)).

The sequence for a user who is not signed in:

1. The user opens a guarded route. `authGuard` (`src/app/core/auth/auth-guard.ts`), a functional wrapper around `MsalGuard`, finds no account and starts an MSAL `loginRedirect` to Entra. The router stays put while the browser leaves, and the [sign-in splash](#sign-in-states) covers the page.
2. Entra returns the browser to `<origin>/auth`. That path has no Angular route.
3. `src/main.ts` checks the URL before Angular boots. On `/auth` it runs MSAL's redirect bridge (`broadcastResponseToMainFrame`), which sends the browser back to the page that started the sign-in. The same code serves the hidden iframe of a silent token renewal, where the bridge posts the response to the waiting main frame. If `/auth` carries no response (for example, someone opened it directly), the app logs the error and navigates to `/login-failed`.
4. On the starting page, `main.ts` applies the saved theme, loads `config.json`, and boots Angular. It does not create or initialize MSAL; MSAL Angular initializes the instance on first use. The app initializer processes the response, the guard sees the account, `accessGuard` loads `GET /api/users/me`, and the route loads.
5. `authInterceptor` (`src/app/core/auth/auth-interceptor.ts`), a functional wrapper around `MsalInterceptor`, adds `Authorization: Bearer <token>` to requests that match `protectedResourceMap`, which means URLs under `/api/`. Requests to `config.json` or any other host never get a token. If Entra needs interaction, MSAL starts `acquireTokenRedirect`.

Why the bridge still runs first: the router could rewrite the hash the bridge reads, and a hidden renewal iframe has no use for the rest of the app.

### What the initializer does

The redirect initializer in `provideMsal()` is what Microsoft puts in a standalone app's root component. Angular does not await it, so it never holds up bootstrap. It does three things:

- It subscribes to `handleRedirectObservable()` so the redirect response is processed on every page load. A failure is logged with `console.error`. `MsalGuard` awaits the same response and sends the user to `/login-failed`.
- It selects the active account on `LOGIN_SUCCESS` and `ACQUIRE_TOKEN_SUCCESS`.
- It selects the first cached account when `inProgress$` reaches `None` and none is active, such as on a reload of a signed-in tab.

### Sign-in states

There is no login form, but the person is not left on a blank page. A sign-in splash and two pages cover every state between "not signed in" and "using the app". They share one card layout (`SignInLayout`, `src/app/shared/sign-in-layout/`), and `SessionStore` (`src/app/core/auth/session-store.ts`) decides which one shows.

| State | Where | What the person sees |
| --- | --- | --- |
| Going to Microsoft | Splash over the app | "Taking you to Microsoft to sign in…" with a progress bar. Under it, "Not redirected? **Continue to Microsoft**" restarts the sign-in if the browser did not leave. |
| Back from Microsoft | Splash over the app | "Signing you in… Getting your teams ready" while the response is processed and `GET /api/users/me` loads. |
| The account did not load | Splash over the app | "We couldn't load your account" with **Try again**. The retry reloads the account and resumes the page the person was opening. |
| Sign-in failed | `/login-failed` | "We couldn't sign you in." **Try again** calls `loginRedirect` and lands on the home page. |
| No access | `/no-access` | "This account can't use Andes Mailer yet", with the account's address and **Use a different account**. |

**The splash.** `SignInStatus` (`src/app/core/layout/sign-in-status.ts`) sits over the router outlet in `app.html` whenever `SessionStore.signInPhase()` is not `none`, and the routed content behind it (a wrapper around the `<router-outlet>`) is `inert`, so keyboard and screen-reader users cannot reach the page under the splash. The phase comes from MSAL's interaction status (`MsalBroadcastService.inProgress$` as a signal) and the account load's status. MSAL v5 reports a redirect as `AcquireToken`, which maps to "redirecting"; `Startup` and `HandleRedirect` map to "signing in"; a failed account load maps to the error state. Silent token renewal raises no status, so it never flashes the splash.

**Why the retry is in the store.** When `GET /api/users/me` fails, `accessGuard` cancels the navigation, and the router resets the URL, so the page the person wanted is gone. The guard hands that URL to `SessionStore.holdForRetry`, and **Try again** navigates to it with `onSameUrlNavigation: 'reload'`, so the guards run again.

**`/login-failed`.** The guard sends users here when sign-in fails, and the redirect bridge does the same for a bare `/auth`. **Try again** goes through `SessionStore.signIn()`, which calls `MsalService.loginRedirect`. If that call rejects, the page shows "We couldn't reach Microsoft. Check your connection and try again. If it keeps failing, reload this page." in an always-present `role="status"` region, so screen readers announce it, and moves focus to the message. **Try again** stays available; if the failure repeats, reload the page, because MSAL has no API to release its redirect lock. `/no-access` handles a failed **Use a different account** redirect the same way.

**Unguarded routes.** `login-failed` is the only route without `authGuard`; keep every other route behind it. A guard on it would send a person whose sign-in just failed straight back to Entra. An old bookmark to a route that no longer exists, such as `/signed-out`, matches the `**` wildcard and goes home, where `authGuard` takes over.

### No sign-out

The UI never offers sign-out, by design. The account menu holds only **My profile** and the **Theme** choice (Light, Dark, Same as system). There is no sign-out button, no `logoutRedirect` call, and no `/signed-out` page or redirect URI. Do not add them without a new product decision.

People who need another account use **Use a different account** on the [no-access page](#accounts-with-no-access), which shows Entra's account picker (`prompt=select_account`). A failed sign-in has **Try again** on `/login-failed`. Neither ends the Entra session.

Where this matters: a shared computer. An open tab also keeps itself signed in (see [Token renewal](#token-renewal)), so close it when you finish. Closing the tab drops the tokens the UI holds, because they live in `sessionStorage`. But the Entra session cookie stays in the browser, so the next person who opens the app in that browser can be signed in as the previous one without a prompt. On a shared computer, use a private browser window and close it when you finish, or end the Microsoft session yourself, for example by signing out of your Microsoft account at `https://myaccount.microsoft.com`.

Telemetry follows the same rule: it clears the user when MSAL reports no account. The `LOGOUT_SUCCESS` listener in `provide-telemetry.ts` is dormant; see [UI telemetry](telemetry/ui.md#the-signed-in-user).

### Accounts with no access

Entra proves who someone is; the API's user table decides whether they may use the app (see [Users and permissions](users-and-permissions.md)). An account with a valid token and no active `[Core].[User]` row gets `isActive: false` from `GET /api/users/me`, with empty roles, permissions, and teams.

For that account, `accessGuard` on the shell redirects every route to `/no-access`. The page names the account and offers **Use a different account**, which calls `loginRedirect` with `prompt=select_account` so Entra shows its account picker instead of signing in silently as the same account. `/no-access` is behind `authGuard` and `noAccessGuard`: an account that does have access and opens it by hand goes home. Both are `canActivateChild` guards on purpose: guards in one `canActivate` array run concurrently, and the account load needs the token that `authGuard` obtains first, so a child guard runs only after `authGuard` has finished.

### Back from the Microsoft page

MSAL Angular has no limit on automatic sign-in attempts. The UI used to count one attempt per trip with a `sessionStorage` flag; that flag was removed to follow Microsoft's behavior. The consequences:

- A user who abandons the Entra page and presses Back can be sent to Entra again.
- If the browser restores the page from its back-forward cache, `loginRedirect` rejects with `user_cancelled` and the guard sends the user to `/login-failed`.

Neither case loops, but expect the second Entra visit.

## Token renewal

Access tokens live for about an hour, and Entra ends a single-page app's refresh token 24 hours after sign-in. The UI renews ahead of both, so that someone who leaves the app open is not sent to Entra in the middle of their work.

Renewal happens in two places:

- **On a request.** Every request that passes through `authInterceptor` asks MSAL for a token with `acquireTokenSilent`. MSAL returns the cached token until it has under 10 minutes left (`tokenRenewalOffsetSeconds: 600` in `msal-config.ts`; MSAL's default is 300), then renews it with the refresh token. If Entra needs the user, the interceptor starts `acquireTokenRedirect`.
- **In the background.** `keepTokensFresh` (`src/app/core/auth/token-refresh.ts`), the second app initializer in `provideMsal()`, calls `acquireTokenSilent` for the active account every 5 minutes. Most runs are answered from the cache and never reach Entra; the first and then every 12th skip it (see **Starting a new 24 hours**). The 10-minute offset is twice this interval, so an access token does not expire between two runs; keep it longer than the interval if you change either.

**Starting a new 24 hours.** Using a refresh token does not extend it ([Microsoft Learn: refresh token lifetime](https://learn.microsoft.com/en-us/entra/identity-platform/refresh-tokens)). The background request therefore passes `refreshTokenExpirationOffsetSeconds: 7200`: with 2 hours or less left on the refresh token, MSAL signs in again through its hidden iframe instead of using it, which starts a new 24 hours.

MSAL checks its cached access token before it looks at that offset. Ordinary API calls can renew the access token first, which could make every background run a cache hit and skip the early sign-in renewal. So the first run, 5 minutes after the page loads, and then every 12th run (hourly) pass `forceRefresh: true`, which skips the cached access token. The first is forced so that reloading often does not keep putting it off. Keep the 2-hour window longer than the hour between forced runs, so that one falls inside it. Outside the window, a forced run is one ordinary refresh-token exchange per hour for each open tab.

**A failed background run changes nothing on screen.** The error is swallowed, and the run never redirects, because a redirect reloads the page and loses unsaved work. The next request renews the token, or redirects, through `authInterceptor`.

**Why the background request adds `openid`.** MSAL merges identical silent requests that are in flight together, and its comparison ignores the refresh-token offset. Merged with the interceptor's request, a background failure would reach a waiting API call and make it redirect. `openid`, which MSAL adds to every request anyway, keeps the two apart.

A 401 from the API reaches the caller as it is: there is no retry with a fresh token. A 403 never was retried either, because a new token carries the same scopes.

### Why a redirect can still happen

The 24-hour limit is fixed by Entra. The only way past it is the silent iframe sign-in, which needs a live Entra session and a browser that allows Entra's cookies in an iframe. Safari, and the strict or private modes of other browsers, block them. There, the first request after 24 hours redirects to Entra. The same happens when the Entra session has ended. The redirect reloads the page, so any unsaved state is lost. A future compose form must save its draft before it can be interrupted this way.

The background timer also needs the app to be running: it does nothing while the tab is closed or the computer is asleep.

## How the API validates tokens

`AddAndesMailerAuthentication` (`Andes.Mailer.Api/Configuration/AuthenticationConfiguration.cs`) registers JWT bearer authentication through `Microsoft.Identity.Web` (`AddMicrosoftIdentityWebApi`) and one policy: authenticated user plus the `access_as_user` scope (`ApiScopes.AccessAsUser`). The policy is both the default and the fallback policy, so every endpoint requires it even without `RequireAuthorization()`. An endpoint is public only if it calls `.AllowAnonymous()`. Today those are `/health/live`, `/health/ready`, and, in Development, the OpenAPI document and the `/scalar` page. Scalar itself loads without a token, but the endpoints it calls do not; see [Calling the API from Scalar](#calling-the-api-from-scalar). `EndpointAuthorizationIntegrationTests` enforces that list: it fails if any other mapped endpoint carries `IAllowAnonymous`. A contributor who adds an anonymous route must update the test's allow-list on purpose.

`Program.cs` calls `UseAuthentication()` and `UseAuthorization()` explicitly, after `UseStatusCodePages()`. The auto-added pair would run before it and leave 401 and 403 responses with empty bodies.

Because the fallback policy also covers unmatched routes, an anonymous request to an unknown route now returns 401 instead of 404. An authenticated caller with the scope still gets 404.

`GET /api/users/me` returns the caller's profile, global roles and permissions, and teams with their permissions; the UI loads it once after sign-in and builds its navigation from it. A valid token proves who the caller is; what they may do is decided by roles and permissions, described in [Users and permissions](users-and-permissions.md#get-the-signed-in-user).

Besides validating tokens, the API acts as itself when it calls Microsoft Graph (to look up a directory account when someone adds a user). That app-only call uses the same registration and needs its own credential; see [Configuration](#configuration).

## Calling the API from Scalar

In Development, `/scalar` is the API reference, and you can call protected endpoints from it. The OpenAPI document declares an OAuth2 security scheme named `Entra` (authorization code flow) and marks every operation that is not `.AllowAnonymous()` as requiring the `api://<ClientId>/access_as_user` scope, which mirrors the fallback policy. Scalar preselects that scheme, so you sign in as yourself instead of pasting a token.

1. Add the two Scalar redirect URIs described in [Entra app registration requirements](#entra-app-registration-requirements).
2. From `andes-mailer-api/`, start the API on the `https` profile: `dotnet run --launch-profile https --project Andes.Mailer.Api`.
3. Open `https://localhost:7093/scalar/` (with the trailing slash).
4. Open **Authentication**, choose **Entra**, and select **Authorize**.
5. Sign in to Microsoft in the popup. Scalar receives the token when the popup closes.
6. Pick an endpoint, for example `GET /api/users/me`, and select **Try It**.

Without steps 4 and 5, a protected endpoint returns 401.

How it works, and what to expect:

- Scalar uses the same registration as the UI (`AzureAd:ClientId`) as a public client: authorization code with PKCE (SHA-256) and no client secret. There is no Scalar proxy, so the browser redeems the code with Entra directly, which Entra allows only for a single-page application redirect URI.
- Authentication is not persisted: `EnablePersistentAuthentication()` is off, so Scalar never writes the token to `localStorage`. Expect to sign in again after a reload.
- The redirect URI ends in a slash (`<origin>/scalar/`) on purpose. Scalar.AspNetCore redirects `/scalar` to `/scalar/` and drops the query string, so a redirect URI without the slash loses the authorization code (`?code=...`) on the way back from Entra. The symptom is a popup that stays open showing Scalar instead of closing, while the main Scalar tab never receives a token. `OpenApiConfiguration` builds the URI with the slash, so keep the registration in step with it.
- The scheme exists only in Development, where Scalar is mapped. Token validation in the API did not change.

## Configuration

The Entra values (`Instance`, `TenantId`, `ClientId`, `clientId`, `authority`, `apiScopes`) are public identifiers. The UI holds no secret. The API holds a client secret for Microsoft Graph in `AzureAd:ClientSecret`, and that value is a secret: keep it out of `appsettings.json` and the repository.

| App | File | Section |
| --- | --- | --- |
| API | `andes-mailer-api/Andes.Mailer.Api/appsettings.json` | `AzureAd`: `Instance`, `TenantId`, `ClientId` |
| API | User secrets | `AzureAd:ClientSecret` |
| UI | `andes-mailer-ui/public/config.json` | `auth`: `clientId`, `authority`, `apiScopes` |

- The API validates `AzureAd` on startup and refuses to start if `Instance` is not an absolute https URL or `TenantId` or `ClientId` is not a GUID. `appsettings.sample.json` shows the shape, including `ClientSecret`. The startup check does not look at `ClientSecret`: a missing secret surfaces only when something calls Graph.
- `ClientSecret` needs the Graph application permission `User.Read.All` with admin consent. [Users and permissions](users-and-permissions.md#microsoft-graph-setup) has the steps and the `dotnet user-secrets` commands.
- The UI fetches `config.json` at startup (`cache: 'no-store'`, 10-second timeout) and rejects a bad `clientId`, a non-https `authority`, or an empty `apiScopes`. On failure the page shows "Andes Mailer could not start."
- `config.json` is not baked into the bundle, so each environment can replace it and one build can be promoted. Keep both files pointed at the same registration.

## Entra app registration requirements

- **Redirect URI.** `http://localhost:4200/auth` must be registered as a **single-page application** redirect URI, so serve the UI on port 4200. If it is missing, sign-in fails with `AADSTS50011`. Entra matches the URI exactly.
- **Exposed scope.** The registration exposes `access_as_user`, and `apiScopes` in `config.json` requests `api://<clientId>/access_as_user`.
- **Graph permission.** The registration needs the Microsoft Graph **application** permission `User.Read.All`, with admin consent granted, and a credential (a client secret for local work). See [Users and permissions](users-and-permissions.md#microsoft-graph-setup).
- **Scalar redirect URIs.** Register `https://localhost:7093/scalar/` and `http://localhost:5145/scalar/` as **single-page application** redirect URIs (the `https` and `http` launch profiles), trailing slash included. Scalar sends `<request origin>/scalar/` as the redirect URI, and Entra matches it exactly. If one is missing, is registered without the slash, or is registered under the Web platform, sign-in fails with `AADSTS50011`. Earlier versions used the no-slash form; remove those registrations once you have added the new ones. See [Calling the API from Scalar](#calling-the-api-from-scalar) for why the slash matters.
- **Other environments.** Each deployed environment needs its own `<origin>/auth` registered and its own `config.json` with the right values.

## Production host requirements

No deployment configuration exists in this repository yet. Whatever hosts the UI must:

- Serve `/auth` as `index.html`. The app has no separate bridge page; `main.ts` detects the path, so `/auth` must fall through to the SPA entry point. `/login-failed` and `/no-access` are ordinary Angular routes, so the host's SPA fallback must serve them too.
- Send `Cache-Control: no-store` on `/auth`, so caches never keep a URL that carries an authorization response.
- Send no `Cross-Origin-Opener-Policy` header on `/auth`, because it breaks the channel back to the main app.

Both header rules come from MSAL's [redirect bridge documentation](https://raw.githubusercontent.com/AzureAD/microsoft-authentication-library-for-js/dev/lib/msal-browser/docs/redirect-bridge.md).

## Known limitations

- **No sign-out.** The UI offers none, so on a shared computer the Entra session outlives the tab, and the API accepts a token that was already issued until it expires. See [No sign-out](#no-sign-out).
- **A session can still be interrupted at 24 hours.** Where the browser blocks the silent sign-in, the redirect reloads the page and unsaved work is lost; see [Why a redirect can still happen](#why-a-redirect-can-still-happen).
- **No 401 retry.** A 401 from the API reaches the caller as it is; see [Token renewal](#token-renewal).
- **Background renewal is untested against Entra.** It has unit tests with a fake MSAL instance only, so check a session that runs past 24 hours before you rely on it.
- **Shared app registration.** Both apps currently use the registration that `enterprise-gpt` uses, so a token issued for one app is accepted by the other's API. andes-mailer needs its own registration before production.
- **The API needs a secret.** The API cannot start Graph lookups without `AzureAd:ClientSecret`, which lives in user secrets, never in committed configuration. Because the registration is shared with `enterprise-gpt`, the secret and the `User.Read.All` consent apply to that app too, one more reason to give andes-mailer its own registration.

## Testing

- **UI specs** run the app's real `provideMsal()` wiring around a fake MSAL instance: `provideFakeMsal(instance)` in `src/testing/msal.ts` swaps only `MSAL_INSTANCE`, so the guard, interceptor, and initializers under test are the production ones. Build the instance with `signedInMsal`, `signedOutMsal`, or `fakeMsalInstance`, which spread msal-browser's `stubbedPublicClientApplication` so a call you did not stub rejects with a named MSAL error; `eventCallbacks()` captures what MSAL Angular registers so a spec can raise events. Add `provideTestAppConfig()` from `src/testing/app-config.ts`, which `provideMsal()` reads. jsdom cannot run a real MSAL instance.
- **API integration tests** create the host with `new AndesMailerApiFactory(connectionString, useTestAuthentication: true)`, which swaps in `TestAuthHandler`. Send the `X-Test-Scopes` header with the scopes to grant, for example `access_as_user`. Without the header the request is anonymous. Without `useTestAuthentication`, the real JWT bearer handler runs and any request without a token gets 401.
- **OpenAPI document test.** `OpenApiDocumentIntegrationTests` (`test/Andes.Mailer.Integration.Test/Endpoints/`) reads the generated document from the keyed `IOpenApiDocumentProvider` (`"v1"`) and checks that the `Entra` scheme has the tenant's authorize and token URLs and the `access_as_user` scope, and that a protected operation requires it. `EntraSecuritySchemeDocumentTransformer` and `EntraOAuthEndpoints` have unit tests too. None of these tests drive the Scalar sign-in popup; try that by hand after changing the redirect URI or the client settings.
- **Endpoint authorization test.** `EndpointAuthorizationIntegrationTests` (`test/Andes.Mailer.Integration.Test/Endpoints/`) guards the rule that every API endpoint needs a token, using the real JWT bearer handler. It checks three things. Among all mapped endpoints, only `/health/live` and `/health/ready` may carry `IAllowAnonymous`; the Development-only `/openapi/v1.json` and `/scalar` are not mapped under the Testing environment. Every `/api/` endpoint must have authorization metadata, meaning its group calls `RequireAuthorization()`. And an anonymous request to every `/api/` endpoint and HTTP method must return 401, with route values chosen to satisfy each route constraint so the request reaches the endpoint; a constraint the test does not know makes it fail, asking you to add a value. Adding an anonymous route means updating the test's allow-list.

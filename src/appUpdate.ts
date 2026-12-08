/**
 * App updates. The service worker (main.tsx) checks for a new version when the app comes back to the
 * screen; Settings › App version can also check on demand.
 */
let registration: ServiceWorkerRegistration | undefined;

export function setRegistration(r: ServiceWorkerRegistration): void {
  registration = r;
}

export type UpdateResult = 'reloading' | 'current' | 'offline';

/** Looks for a new version; if there is one, waits for it to take over and reloads. */
export async function checkForUpdate(): Promise<UpdateResult> {
  if (!navigator.onLine) return 'offline';
  if (!registration) {
    location.reload();
    return 'reloading';
  }
  await registration.update();
  const next = registration.installing ?? registration.waiting;
  if (!next) return 'current';
  // skipWaiting is on, so the new version takes over by itself; reload once it has (or after 10 s).
  await new Promise<void>((resolve) => {
    if (next.state === 'activated') return resolve();
    next.addEventListener('statechange', () => next.state === 'activated' && resolve());
    setTimeout(resolve, 10_000);
  });
  location.reload();
  return 'reloading';
}

export const appBuild = __APP_BUILD__;
export const appBuiltAt = new Date(__APP_BUILT_AT__);

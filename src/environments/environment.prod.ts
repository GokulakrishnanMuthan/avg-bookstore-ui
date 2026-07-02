/**
 * Production environment.
 * During the strangler phase the SPA is served same-origin from the Boot app
 * (static/), so "/app" resolves against the same host — the shared JSESSIONID
 * cookie keeps Angular and remaining JSP screens on one session.
 */
export const environment = {
  production: true,
  apiBase: '/app',
};

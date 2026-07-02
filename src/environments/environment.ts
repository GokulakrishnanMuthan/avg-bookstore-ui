/**
 * Development environment.
 * `apiBase` is the prefix for every backend call. In dev it stays relative ("/app")
 * so proxy.conf.json forwards it to the Spring Boot server at :8080/AVG — cookies
 * (JSESSIONID) pass through, so the session works with no CORS config.
 */
export const environment = {
  production: false,
  apiBase: '/app',
};

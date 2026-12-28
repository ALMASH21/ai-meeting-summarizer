/**
 * Session cookie helpers shared by login/register/Google and logout.
 *
 * Production may be served cross-site (Vercel frontend -> Render API), where
 * browsers only attach cookies to fetch(credentials: 'include') when the
 * cookie is SameSite=None and Secure. Local development stays SameSite=Lax
 * over HTTP so http://localhost:5173 keeps working.
 */
const config = require('../config/env');

const SESSION_COOKIE_NAME = 'meetly_token';
const SESSION_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'none' : 'lax',
    path: '/',
  };
}

function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    ...sessionCookieOptions(),
    maxAge: SESSION_COOKIE_MAX_AGE_MS,
  });
}

function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions());
}

module.exports = {
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_MAX_AGE_MS,
  sessionCookieOptions,
  setSessionCookie,
  clearSessionCookie,
};

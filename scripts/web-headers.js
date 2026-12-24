/** Headers for the web app, by path. See docs/DEPLOY.md. */

/** @param origins - the servers the app may talk to */
function headersFor(origins) {
  const policy = {
    "base-uri": "'none'",
    "connect-src": ["'self'", ...new Set(origins)].join(" "),
    "default-src": "'none'",
    "font-src": "'self'",
    "form-action": "'none'",
    "frame-ancestors": "'none'",
    "img-src": "'self' data: blob:",
    "manifest-src": "'self'",
    "media-src": "'self'",
    // SQLite runs as WebAssembly.
    "script-src": "'self' 'wasm-unsafe-eval'",
    // React Native for the web writes its styles into the page.
    "style-src": "'self' 'unsafe-inline'",
    "worker-src": "'self'",
  };
  return {
    // Names contain a hash of the contents, so these never change.
    "/_expo/static/*": { "Cache-Control": "public, max-age=31536000, immutable" },
    "/assets/*": { "Cache-Control": "public, max-age=31536000, immutable" },
    "/*": {
      "Cache-Control": "no-cache",
      "Content-Security-Policy": Object.entries(policy)
        .map(([name, value]) => `${name} ${value}`)
        .join("; "),
      "Cross-Origin-Opener-Policy": "same-origin",
      // The microphone is for speaking instead of typing. Browsers ask first,
      // and the speech is understood on the device.
      "Permissions-Policy": "camera=(), geolocation=(), microphone=(self), payment=()",
      "Referrer-Policy": "no-referrer",
      "Strict-Transport-Security": "max-age=31536000",
      "X-Content-Type-Options": "nosniff",
    },
  };
}

module.exports = { headersFor };

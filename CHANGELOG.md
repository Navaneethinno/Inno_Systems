# Changelog: System Console

## Unreleased

- Portal Versions (System → Portal Versions): which build every signed-in portal tab and app runs, Send update (forced reload, with an optional message) and each web portal's minimum build.
- The console reports its own build (X-App-Build: SYSTEM@commit@time), sends a heartbeat every 2 minutes, and reloads on a forced update or a 426; a bar offers to reload when a new build is deployed.
- Content-Security-Policy written at build time; public/.htaccess sends the caching and security headers.
- Dependencies past their high-severity advisories (axios, follow-redirects, react-router, zod).

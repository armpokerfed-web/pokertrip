# TRIP OPEN CUP

Deploy this repository as a Netlify site. Netlify Functions and Blobs provide the shared registration, tournament and staff data used by `/td`, `/tv` and `/admin`.

In the Netlify site settings, add an environment variable named `TD_ADMIN_PASSWORD` with a unique value of at least 16 characters, then redeploy. The same value protects both TD and Admin; it is checked by the server and is not included in the site files. Authentication and public registration requests are rate-limited. Registration and the TV display are public.

Concurrent updates use Netlify Blobs conditional writes; stale TD/Admin screens are refreshed instead of overwriting newer changes. The TV/API read path advances expired tournament levels and breaks from their saved deadlines.

The original `grafik.html` staff schedule is kept separate and unchanged.

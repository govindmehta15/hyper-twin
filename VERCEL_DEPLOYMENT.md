# Vercel deployment

App root: `hyper-twin` relative to personal_projects; set the equivalent Root Directory relative to the imported Git repository.

Dependencies and builds run on Vercel. No local install is required. Use a Preview deployment first; cloud compilation has not yet been verified.

Frontend only. Set VITE_SERVER_URL to a deployed compatible Socket.IO server and configure its allowed origins. The current server maintains shared runtime state; it needs a separate hosting or state-sharing adaptation, even where Vercel WebSocket support is available. Configure TURN variables for calls.

Environment variable names referenced in source (not all are required):

- `VITE_MAPTILER_KEY`
- `VITE_SERVER_URL`
- `VITE_TURN_CREDENTIAL`
- `VITE_TURN_URL`
- `VITE_TURN_USERNAME`

Set Node.js 22.x for Node apps. For nested workspace apps, retain their workspace lockfile and allow source access outside the app root. Do not place server secrets in client-prefixed variables.

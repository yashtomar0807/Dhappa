# Vercel frontend and Render backend

The deployment uses Vercel for the built React frontend and a free Render Node web service for `/api`. Question updates connect directly to Render using authenticated HTTP streaming. No camera, microphone, or screen data is uploaded.

## Build settings

| Service | Root | Install/build | Output/start |
| --- | --- | --- | --- |
| Vercel | Repository root | `npm ci`, then `npm run build` | `client/dist` |
| Render | Repository root | `npm ci --omit=dev --workspace @aegisproctor/server` | `npm start` |

Use Node 22.22.1 (`.node-version`). `vercel.json` configures the frontend and `render.yaml` describes the free backend service.

## Environment variables

Vercel:

- `VITE_API_BASE_URL`: the complete Render origin followed by `/api`, for example `https://dhappa-api.onrender.com/api`. This is public build configuration. Rebuild the frontend if it changes.

Render:

- `NODE_ENV=production`
- `NODE_VERSION=22.22.1`
- `HOST=0.0.0.0`
- `CLIENT_ORIGINS`: comma-separated exact Vercel frontend origins permitted by CORS. Include the primary domain and any preview origin that needs to access this backend.
- `APP_ACCESS_CODE`: a private, random shared access code for this hosted demo. The backend refuses to start in production without it.
- `PORT`: supplied by Render.

The shared access code is entered by users in the frontend and retained in that tab's session storage. It travels only in an HTTPS request header, including for question-update streaming; it is not embedded in the frontend build or query strings. Session write tokens still protect candidate submissions and final report writes separately.

This gate limits the demo to people given the code; it does not implement separate administrator and candidate accounts. Everyone with the code is a trusted demo participant. Use proper role authentication and per-candidate authorization for real assessments.

## Free-plan behavior

The chosen Render service has an ephemeral filesystem. Reports, submitted code, and question assignments may disappear when Render restarts, redeploys, or spins the service down. The first request after a free-service sleep can take longer. Persistent data requires a paid disk or a database, which is not provisioned by this free-demo configuration.

Existing local session data and `.env` files are excluded from publishing. A local `.env.hosted` file holds the generated access code for this deployment; it is gitignored and should stay private.

## Verification

1. Open the Vercel frontend, enter the access code, and confirm both roles load.
2. Create a test question assignment and join with the same test candidate email; verify delivery and code submission.
3. End the assessment and verify the resulting admin report.
4. Check `/api/health` on Render, unauthorized API rejection, CORS preflight, and authenticated question streaming.

See the [Render free-plan limits](https://render.com/docs/free), [Render port binding](https://render.com/docs/web-services#port-binding), and [Vite environment-variable guide](https://vite.dev/guide/env-and-mode).

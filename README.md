# KING MD V4


## Automatic version system

- The current version is stored in `version.json`, starting at `0.0.2.0`.
- The WhatsApp `.update` command increments the version after a successful update.
- Render and Railway build commands run `npm run version:deploy` once during deployment.
- The bot menu reads the version dynamically and displays `KING MD V4 - vX.X.X.X`.
- `GET /api/version` returns the current version as JSON.
- Run `npm run version:show` to display it locally.

### Shared counter across deployments

For one monotonic version shared by multiple Render/Railway engine instances, configure `SUPABASE_URL` and the private `SUPABASE_SERVICE_ROLE_KEY` in each engine's hosting service, then run `database/app_state.sql` once in the Supabase SQL Editor. The SQL function performs an atomic increment, so simultaneous deployments do not overwrite each other. Never commit the service-role key into this repository.

Without those two Supabase settings, the system falls back to the local `version.json`. That fallback is suitable for a persistent local filesystem, but cloud builds that start from a fresh repository checkout cannot preserve a cumulative counter between separate deployments.

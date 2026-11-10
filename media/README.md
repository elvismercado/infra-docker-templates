Check your IP for torrent downloads

- https://iknowwhatyoudownload.com


## Updates
- Tracked by `docker-compose.wud.yml`. Most services follow `latest` by digest and auto-update with the `:minor` trigger. For digest updates the minor limit is only honoured on WUD >= 9.8 and when the image has an `org.opencontainers.image.version` label, check with: `docker inspect --format '{{ index .Config.Labels "org.opencontainers.image.version" }}' <container>`
- FlareSolverr always auto-updates (no threshold, major versions included). Gluetun and NZBGet are notify only. Transmission is pinned via `TRANSMISSION_VERSION` in `.env`, bump it when WUD notifies.
- Recyclarr publishes no `latest` tag, so it follows the major tag `8` (`RECYCLARR_VERSION`): digest-watched, auto-updates within v8. Moving to v9 = bump `RECYCLARR_VERSION` by hand and read the upgrade guide.
- After upgrading Recyclarr to v8, copy the files under `managers/utilities/recyclarr` (`configs/`, `custom-formats/`, `settings.yml`, `recyclarr.yml`, `secrets.yml`) to the host config folder (`<VOLUMES_BASE>/<prefix>/containers/recyclarr/config`), keep your own real api keys in `secrets.yml`, dry run first with `docker compose run --rm recyclarr sync --preview`, then `docker compose run --rm recyclarr sync`. See `managers/utilities/recyclarr/README.md` for the v8 migration notes.
- Scan now: `curl -X POST http://<wud-host>:<port>/api/containers/watch`, then check WUD's container list (add auth if WUD has it enabled).
- Manual update, from this folder: `docker compose pull && docker compose up -d`. Validate first with `docker compose -f docker-compose.yml -f docker-compose.wud.yml config -q`.
- Back up each service's appdata folder before updating Jellyfin and the Servarr apps (major releases run one-way database migrations, e.g. Jellyfin 12).

### Gluetun
- Containers using `network_mode: service:gluetun` (NZBGet, Transmission) lose their network when Gluetun is recreated, which is why it is notify only. After updating Gluetun make sure they were recreated too: `docker compose up -d --force-recreate nzbget transmission`
- Control server (port 8000): only 5 read-only GET routes are public (see `vpns/gluetun-auth-config.toml`), every other route answers 401. Before this update the default role resolved to `{"auth":"none"}`, so every route was open, including `GET /v1/vpn/settings` (returns the WireGuard key) and PUT routes such as restarting the VPN.
- For admin access to the other routes set `HTTP_CONTROL_SERVER_AUTH_DEFAULT_ROLE` in your own `.env` (JSON object, no `routes` key): `{"auth":"apikey","apikey":"<key>"}` (sent as header `X-API-Key`), `{"auth":"basic","username":"<user>","password":"<pass>"}`, or `{"auth":"none"}` to restore the old fully open behaviour (not recommended, port 8000 is published on the host).
- Migration: variables were renamed to match Gluetun v3.41: `DOT` -> `DNS_SERVER`, `DOT_PROVIDERS` -> `DNS_UPSTREAM_RESOLVERS`, `DOT_CACHING` -> `DNS_CACHING`, `HEALTH_TARGET_ADDRESS` -> `HEALTH_TARGET_ADDRESSES`. If your `.env` sets the old names, rename them (otherwise the defaults apply).

### Disabled and removed services
- Transmission Lat-Team is disabled: its `extends` block in `docker-compose.yml`, its port mappings in `vpns/gluetun.yml` and its entry in `docker-compose.wud.yml` are commented out (the service definition stays in `downloaders/transmission.yml`). To enable it again, uncomment all three.
- A Lat-Team container that is already running is NOT stopped by `docker compose up -d` (compose only warns about orphans). Remove it with `docker compose up -d --remove-orphans` (this removes every container of the project that is no longer defined, so it also cleans up retired Homarr/Huntarr/Readarr containers) or with `docker rm -f <prefix>-transmission-lat-team`. Its data stays in `<VOLUMES_BASE>/<prefix>/containers/transmission-lat-team`. Also remove it as a download client in Radarr/Sonarr/Prowlarr to avoid health warnings.
- Homarr, Huntarr and Readarr were removed from this stack.

# TODO:
- Autobrr
- Cross-seed
- Qbitmanage
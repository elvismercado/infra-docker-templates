https://recyclarr.dev

Targets Recyclarr **v8** (`ghcr.io/recyclarr/recyclarr:8`). Docs: https://recyclarr.dev/ · Upgrade guide: https://recyclarr.dev/guide/upgrade-guide/v8.0/

# Put secrets.yml under `/config/secrets.yml`
# Put recyclarr.yml under `/config/recyclarr.yml`
# Put settings.yml under `/config/settings.yml`

# Put everything under configs under `configs` folder
# Put the local custom formats (JSON) under `custom-formats/shared` (loaded by `settings.yml` resource_providers)

# After adding new instance of radarr or sonarr manually update using `docker compose run --rm recyclarr sync`

## Recyclarr v8 notes
- Official `include: - template: ...` (config-templates IDs) no longer exist. The former template content (quality definition, quality profile, custom format lists) is inlined in each `configs/*.yml`.
- `replace_existing_custom_formats` was removed (v8 adopts same-name custom formats and quality profiles automatically).
- Quality profiles are name-based (not guide-backed) on purpose: guide-backed Radarr profiles force Language = `Original` on every sync, which conflicts with the Language = `Any` requirement below.
- `delete_old_custom_formats: true` only deletes custom formats that Recyclarr itself synced earlier (tracked in `/config/state`) and that are no longer in the config or were removed from the guide. Manually created custom formats are not touched.
- v7 `repositories:` in settings is replaced by `resource_providers` (see `settings.yml`).
- First start after the upgrade migrates v7 cache data to `/config/state` automatically.
- `--debug` was replaced by `--log debug`; `list` commands now print tables (`--raw` for TSV).
- Dry run without changing anything: add `--preview` (`-p`) to `sync`.

<!-- EXTRAS -->
<!-- Languages -->
<!-- https://trash-guides.info/Radarr/Tips/How-to-setup-language-custom-formats/#language-examples -->
# From the `extras` folder import custom formats as needed
## !!! Quality Profile Language must be set to `Any` !!!

## Below extras specification
- Language: Prefer Language X (English)				+10
- Language: Prefer Language X (Spanish)				+10
- Language: Prefer Multi Language (English/Spanish)	+10
- Language: Multiple Only (English/Spanish)			-10000

## Custom Format Radarr/Sonarr Id's:
- Original:         -2
- Any:              -1
- Unknown:          0
- English:          1
- Spanish:          3
- Spanish (Latino): 37
- Japanese:         8
- Dutch:            7
- Flemish:          19

## Reusable commands:
- `recyclarr config list local`
- `recyclarr sync --preview` (dry run, all instances)
- `recyclarr sync radarr -i media_radarr_movies_hd --preview`
- `recyclarr delete custom-formats media_radarr_movies_hd --all` (add `--preview` to see what would be deleted)
- `recyclarr sync radarr -i media_radarr_movies_hd`
- `recyclarr sync radarr -i media_radarr_movies_anime_hd`
- `recyclarr sync sonarr -i media_sonarr_series_hd`
- `recyclarr sync sonarr -i media_sonarr_series_anime_hd`

## Where to find recyclarr configs examples
https://github.com/recyclarr/config-templates (v8 layout) · https://recyclarr.dev/guide/
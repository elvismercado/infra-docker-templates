import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const mediaDirectory = path.join(testDirectory, '..');
const readMediaFile = (name) => fs.readFileSync(path.join(mediaDirectory, name), 'utf8');

console.log('Running media docker template regression tests...');

// 1. Networks
const networks = readMediaFile('networks.yml');
assert.match(networks, /name: \$\{CONTAINER_NAME_PREFIX:-media\}-net/);

// 2. Main docker-compose.yml
const mainCompose = readMediaFile('docker-compose.yml');
assert.match(mainCompose, /name: \$\{CONTAINER_NAME_PREFIX:-media\}/);
assert.match(mainCompose, /file: managers\/utilities\/sh-seekarr\.yml/);
assert.match(mainCompose, /service: sh-seekarr-hd/);
assert.match(mainCompose, /service: sh-seekarr-anime/);
assert.match(mainCompose, /file: players\/kavita\.yml/);
assert.match(mainCompose, /file: indexers\/autobrr\.yml/);
assert.match(mainCompose, /file: managers\/lidarr\.yml/);

// 2b. WUD override
const wudCompose = readMediaFile('docker-compose.wud.yml');
assert.doesNotMatch(wudCompose, /^\s*huntarr:/m);
assert.match(wudCompose, /sh-seekarr-hd:/);
assert.match(wudCompose, /sh-seekarr-anime:/);

// 2c. sh-seekarr utility definition
const shSeekarr = readMediaFile('managers/utilities/sh-seekarr.yml');
assert.match(shSeekarr, /sh-seekarr-hd:/);
assert.match(shSeekarr, /sh-seekarr-anime:/);
assert.match(shSeekarr, /image: gas85\/sh-seekarr:\$\{SHSEEKARR_VERSION:-latest\}/);

// 3. Bazarr
const bazarr = readMediaFile('managers/bazarr.yml');
assert.match(bazarr, /container_name: \$\{CONTAINER_NAME_PREFIX:-media\}-bazarr-anime-hd/);
assert.match(bazarr, /hostname: \$\{CONTAINER_NAME_PREFIX:-media\}-bazarr-anime-hd/);

// 4. Modernized inactive templates
const modernizedTemplates = [
  'players/kavita.yml',
  'indexers/autobrr.yml',
  'managers/lidarr.yml'
];

for (const templatePath of modernizedTemplates) {
  const content = readMediaFile(templatePath);
  assert.doesNotMatch(content, /version:\s*['"]?3\.9['"]?/, `Obsolete version tag found in ${templatePath}`);
  assert.doesNotMatch(content, /APPDATA_BASE_PATH/, `Legacy APPDATA_BASE_PATH found in ${templatePath}`);
  assert.doesNotMatch(content, /-\s*media-net/, `Legacy media-net found in ${templatePath}`);
  assert.match(content, /networks:\s*\n\s*-\s*default/, `Missing default network in ${templatePath}`);
  assert.match(content, /com\.service=/, `Missing com.service label in ${templatePath}`);
}

// 4b. Seerr user configuration
const seerr = readMediaFile('requests/seerr.yml');
assert.match(seerr, /user:\s*"\$\{UID\}:\$\{GID\}"/);

// 5. GHCR Migrations (FlareSolverr, Gluetun, Recyclarr)
const flaresolverr = readMediaFile('indexers/flaresolverr.yml');
assert.match(flaresolverr, /image: ghcr\.io\/flaresolverr\/flaresolverr:\$\{FLARESOLVERR_VERSION:-latest\}/);

const gluetun = readMediaFile('vpns/gluetun.yml');
assert.match(gluetun, /image: ghcr\.io\/qdm12\/gluetun:\$\{GLUETUN_VERSION:-latest\}/);

const recyclarr = readMediaFile('managers/utilities/recyclarr.yml');
assert.match(recyclarr, /image: ghcr\.io\/recyclarr\/recyclarr:\$\{RECYCLARR_VERSION:-8\}/);

// 6. Environment example
const envExample = readMediaFile('.env.example');
assert.match(envExample, /^TRANSMISSION_VERSION=4\.1\.4$/m);
assert.match(envExample, /^NZBGET_HTTP_PORT=6789$/m);
assert.match(envExample, /^TRANSMISSION_WEB_HOME=$/m);
assert.match(envExample, /^RECYCLARR_VERSION=8$/m);
assert.match(envExample, /^SHSEEKARR_VERSION=latest$/m);
assert.match(envExample, /^SHSEEKARR_SCHEDULE_INTERVAL=6h$/m);
assert.match(envExample, /^SHSEEKARR_LIMIT=5$/m);
assert.match(envExample, /^AUTOBRR_VERSION=latest$/m);

// 7. Retired services
for (const retired of ['managers/utilities/huntarr.yml', 'managers/readarr.yml', 'dashboards/homarr.yml']) {
  assert.ok(!fs.existsSync(path.join(mediaDirectory, retired)), `Retired service file still exists: ${retired}`);
}
for (const [name, content] of [['docker-compose.yml', mainCompose], ['docker-compose.wud.yml', wudCompose], ['.env.example', envExample]]) {
  assert.doesNotMatch(content, /huntarr|readarr|homarr/i, `Retired service still referenced in ${name}`);
}

// 8. Every referenced include file exists; active extends blocks point at a defined service
const referencedFiles = [...mainCompose.matchAll(/^\s*#?\s*file:\s*(\S+\.yml)\s*$/gm)].map((match) => match[1]);
for (const file of referencedFiles) {
  assert.ok(fs.existsSync(path.join(mediaDirectory, file)), `docker-compose.yml references a missing file: ${file}`);
}
const activeExtends = [...mainCompose.matchAll(/^\s+file:\s*(\S+\.yml)[ \t]*\r?\n\s+service:\s*(\S+)[ \t]*\r?$/gm)];
const activeServiceCount = [...(mainCompose.split(/^services:\s*$/m)[1] ?? '').matchAll(/^ {2}[A-Za-z0-9_-]+:\s*$/gm)].length;
assert.ok(activeServiceCount > 0, 'No services found in docker-compose.yml');
assert.equal(activeExtends.length, activeServiceCount, 'Every active service in docker-compose.yml must have a parsed extends block');
for (const match of activeExtends) {
  const [, file, service] = match;
  const definition = readMediaFile(file);
  const escaped = service.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  assert.match(definition, new RegExp(`^ {2}${escaped}:`, 'm'), `${file} does not define service ${service}`);
}

// 9. WUD parity: stale entries break `docker compose config`, missing ones silently lose update tracking
const activeServiceKeys = (content) => {
  const afterServices = content.split(/^services:\s*$/m)[1] ?? '';
  return [...afterServices.matchAll(/^ {2}([A-Za-z0-9_-]+):\s*$/gm)].map((match) => match[1]).sort();
};
const composeServices = activeServiceKeys(mainCompose);
const wudServices = activeServiceKeys(wudCompose);
assert.ok(composeServices.length > 0, 'No services found in docker-compose.yml');
assert.deepEqual(wudServices, composeServices, 'docker-compose.wud.yml services must match the active services in docker-compose.yml');

// 10. WUD labels
const wudAfterServices = wudCompose.split(/^services:\s*$/m)[1];
const wudBlocks = wudAfterServices
  .split(/^ {2}(?=[A-Za-z0-9_-]+:\s*$)/m)
  .map((block) => block.replace(/^ {2}#.*$/gm, ''))
  .filter((block) => /^[A-Za-z0-9_-]+:/.test(block));
const tagFilterAllowList = ['transmission', 'transmission-lat-team', 'recyclarr'];
const digestExempt = ['transmission', 'transmission-lat-team'];
assert.equal(wudBlocks.length, wudServices.length, 'Could not split every WUD service block');
for (const block of wudBlocks) {
  const service = block.match(/^([A-Za-z0-9_-]+):/)[1];
  assert.match(block, /"wud\.watch=true"/, `${service}: missing wud.watch=true`);
  assert.match(block, /"wud\.trigger\.include=/, `${service}: missing wud.trigger.include`);
  if (!tagFilterAllowList.includes(service)) {
    assert.doesNotMatch(block, /wud\.tag\.include=/, `${service}: wud.tag.include is ignored for latest and should be removed`);
  }
  if (!digestExempt.includes(service)) {
    assert.match(block, /"wud\.watch\.digest=true"/, `${service}: missing explicit wud.watch.digest=true`);
  }
}
const recyclarrWudBlock = wudBlocks.find((block) => block.startsWith('recyclarr:'));
assert.ok(recyclarrWudBlock, 'recyclarr missing from docker-compose.wud.yml');
assert.ok(
  recyclarrWudBlock.includes('wud.tag.include=^${RECYCLARR_VERSION:-8}$$'),
  'recyclarr tag filter must follow RECYCLARR_VERSION from .env'
);

// 11. Gluetun control server
const gluetunAuth = readMediaFile('vpns/gluetun-auth-config.toml');
const roleBlocks = gluetunAuth.split(/^\[\[roles\]\]\s*$/m).slice(1);
assert.ok(roleBlocks.length > 0, 'No [[roles]] found in gluetun-auth-config.toml');
for (const role of roleBlocks) {
  if (/^\s*auth\s*=\s*"none"/m.test(role)) {
    assert.doesNotMatch(role, /GET \/v1\/(vpn|openvpn)\/settings/, 'Public gluetun role exposes VPN settings (keys/credentials)');
  }
}
const defaultRole = gluetun.match(/HTTP_CONTROL_SERVER_AUTH_DEFAULT_ROLE:\s*\$\{HTTP_CONTROL_SERVER_AUTH_DEFAULT_ROLE:-([^}]*)\}/);
assert.ok(defaultRole, 'gluetun.yml must define HTTP_CONTROL_SERVER_AUTH_DEFAULT_ROLE with a default');
assert.equal(defaultRole[1], '', 'HTTP_CONTROL_SERVER_AUTH_DEFAULT_ROLE must default to empty (no default role, opt-in via .env)');

// 12. Dead variables (not read by the images in use)
const listYaml = (directory) => fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(directory, entry.name);
  if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : listYaml(full);
  return /\.ya?ml$/.test(entry.name) || entry.name === '.env.example' ? [full] : [];
});
const deadVariables = [
  /\bHEALTH_VPN_DURATION_(INITIAL|ADDITION)\b/,
  /\bHEALTH_SUCCESS_WAIT_DURATION\b/,
  /^\s*(DOT|DOT_PROVIDERS|DOT_CACHING|HEALTH_TARGET_ADDRESS)\s*:/m,
  /^\s*(TEST_URL|CAPTCHA_SOLVER)\s*:/m,
  /TRANSMISSION_PEER_PORT_RANDOM_ENABLED|TRANSMISSION_TRASH_CAN_ENABLED/
];
for (const file of listYaml(mediaDirectory)) {
  const content = fs.readFileSync(file, 'utf8');
  for (const pattern of deadVariables) {
    assert.doesNotMatch(content, pattern, `Dead variable ${pattern} found in ${path.relative(mediaDirectory, file)}`);
  }
}

// 13. Version defaults
assert.match(envExample, /^NZBGET_VERSION=latest$/m);
assert.match(envExample, /^TRANSMISSION_VERSION=4\.1\.4$/m);

// 14. Lat-Team toggle: its gluetun port mappings and its compose service are enabled or disabled together
const latTeamEnabled = composeServices.includes('transmission-lat-team');
const latTeamPortsPublished = /^\s+-\s+\$\{TRANSMISSION_LATTEAM_(HTTP|TORRENT)_PORT/m.test(gluetun);
assert.equal(latTeamPortsPublished, latTeamEnabled, 'gluetun.yml must publish the Lat-Team ports only while transmission-lat-team is enabled in docker-compose.yml');

console.log('✓ All media docker template regression tests passed successfully!');

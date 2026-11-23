const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

require('./helpers');

/**
 * Fork-local helper for deployments whose `deploy-compose.yml` points the api service at
 * an image built from this checkout (`Dockerfile.local`) instead of the published one.
 * Such an image cannot be pulled, so the deployed-update flow has to rebuild it after
 * rebasing: refresh the upstream base, recompile the packages and client build the image
 * copies, and rebuild the image itself. The `api/` wiring, the compiled packages and the
 * client build must come from the same checkout, or the app runs against stale artifacts.
 *
 * Run `node config/local-image.js [image]` to rebuild without an update.
 */

const DOCKERFILE = 'Dockerfile.local';
/** Read the pinned base from Dockerfile.local so the pull and the build cannot drift
 *  apart. The `librechat-ai/` path is the one upstream republishes per dev build; the
 *  older `danny-avila/` path is frozen. */
const BASE_IMAGE = fs
  .readFileSync(path.join(__dirname, '..', DOCKERFILE), 'utf8')
  .match(/^ARG BASE=(.+)$/m)?.[1]
  ?.trim();

if (!BASE_IMAGE) {
  throw new Error(`Could not read the pinned BASE from ${DOCKERFILE}`);
}
const BUILD_TOOLCHAIN_IMAGE = 'node:24.16.0-alpine';
const BUILD_SCRIPT = 'config/local-image-build.sh';

/**
 * Whether an image reference needs pulling. Docker reads the first path segment as a
 * registry only when it looks like a hostname, so `librechat-local-api:tag` is local
 * while `registry.example.com/owner/name:tag` is not.
 */
function isLocalImage(image) {
  const segments = image.split('/');
  if (segments.length === 1) {
    return true;
  }
  const [host] = segments;
  return !host.includes('.') && !host.includes(':');
}

/** Plain `docker` where the daemon is reachable, matching the rest of the update script otherwise. */
function resolveDockerCommand() {
  try {
    execSync('docker info', { stdio: 'ignore' });
    return 'docker';
  } catch {
    return 'sudo docker';
  }
}

function run(command) {
  console.orange(command);
  execSync(command, { stdio: 'inherit' });
}

function rebuildLocalApiImage(image) {
  const docker = resolveDockerCommand();

  console.purple(
    `The api service uses the locally built image "${image}", which cannot be pulled.`,
  );
  console.purple('Refreshing the upstream base image...');
  run(`${docker} pull ${BASE_IMAGE}`);
  try {
    const digest = execSync(
      `${docker} image inspect ${BASE_IMAGE} --format "{{index .RepoDigests 0}}"`,
      {
        encoding: 'utf8',
      },
    ).trim();
    console.purple(`Base image now: ${digest}`);
  } catch {
    console.orange(`Could not read a digest for ${BASE_IMAGE}; continuing.`);
  }

  console.purple('Rebuilding the compiled packages the image copies...');
  run(
    `${docker} run --rm -v "$PWD":/app -w /app -u $(id -u):$(id -g) -e HOME=/tmp ` +
      `${BUILD_TOOLCHAIN_IMAGE} sh /app/${BUILD_SCRIPT}`,
  );

  console.purple('Rebuilding the local API image...');
  run(`${docker} build --pull -f ${DOCKERFILE} -t ${image} .`);
  console.green(`Rebuilt ${image} from this checkout.`);
}

module.exports = { isLocalImage, rebuildLocalApiImage, resolveDockerCommand };

if (require.main === module) {
  rebuildLocalApiImage(process.argv[2] || 'librechat-local-api:tool-exclusions');
}

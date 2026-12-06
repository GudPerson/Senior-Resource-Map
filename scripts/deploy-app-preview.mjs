import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { rehearsalOrigin } from './app-preview/api-proxy.mjs';
import { buildClientReleaseManifest } from './client-release-plugin.mjs';
import { readGitReleaseSource, releaseRepoRoot } from './release-provenance.mjs';

const pagesProject = 'carearound-app-rehearsal';
const workerName = 'carearound-api-rehearsal';
const apiBase = rehearsalOrigin + '/api';
const mapAssets = 'https://maps.carearound.sg';
const appClient = path.join(releaseRepoRoot, 'client');
const proxySource = fileURLToPath(new URL('./app-preview/api-proxy.mjs', import.meta.url));
const proxyRoute = 'functions/api/[[path]].js';

export const previewPagesConfig = {
    name: pagesProject,
    compatibility_date: '2026-03-05',
    compatibility_flags: ['nodejs_compat_populate_process_env'],
    pages_build_output_dir: './dist',
    services: [{ binding: 'CAREAROUND_REHEARSAL_API', service: workerName }],
    vars: { CAREAROUND_EMBED_API_BASE_URL: apiBase },
};

function readJson(file) {
    return JSON.parse(readFileSync(file, 'utf8'));
}

function run(command, args, options) {
    const result = spawnSync(command, args, { ...options, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(command + ' did not complete successfully.');
}

function assertRevision(revision) {
    assert.match(revision || '', /^[a-f0-9]{40}$/, 'An exact commit SHA is required.');
}

function runnerEnvironment(ambient) {
    return Object.fromEntries(['PATH', 'HOME', 'TMPDIR', 'TEMP', 'TMP', 'SystemRoot', 'CI']
        .filter((name) => ambient[name] !== undefined)
        .map((name) => [name, ambient[name]]));
}

export function previewBuildEnvironment(revision, ambient = process.env) {
    return {
        ...runnerEnvironment(ambient),
        CF_PAGES: '1',
        CF_PAGES_BRANCH: 'rehearsal',
        CF_PAGES_COMMIT_SHA: revision,
        VITE_API_URL: apiBase,
        VITE_SUPPORT_INBOX_ENABLED: 'true',
        VITE_GOVERNED_PILOT_RELEASE_STAGE: 'off',
        VITE_DISCOVER_DETAILED_MAP_ENABLED: 'true',
        VITE_TOWN_MAP_PROOF_ENABLED: 'true',
        VITE_TOWN_MAP_ZOOM14_OVERVIEW_ENABLED: 'true',
        VITE_TOWN_MAP_ASSET_BASE_URL: mapAssets + '/v2/native-scale-20260722/default',
        VITE_TOWN_MAP_GRAY_ASSET_BASE_URL: mapAssets + '/v2/native-scale-20260722/gray',
        VITE_TOWN_MAP_OVERVIEW_ASSET_BASE_URL: mapAssets + '/v3/zoom14-atlas-20260730/default',
        VITE_TOWN_MAP_GRAY_OVERVIEW_ASSET_BASE_URL: mapAssets + '/v3/zoom14-atlas-20260730/gray',
        VITE_TOWN_MAP_PRINT_MASTER_ASSET_BASE_URL: mapAssets + '/v2/print-master-100-20260723/default',
        VITE_TOWN_MAP_GRAY_PRINT_MASTER_ASSET_BASE_URL: mapAssets + '/v2/print-master-100-20260723/gray',
        VITE_DISCOVER_DETAILED_DERIVATIVE_ENABLED: 'true',
        VITE_DISCOVER_DETAILED_DERIVATIVE_NATIVE_ASSET_BASE_URL: mapAssets + '/v5/discover-derivative-v1-80-20260906-r2/native/default',
        VITE_DISCOVER_DETAILED_DERIVATIVE_GRAY_NATIVE_ASSET_BASE_URL: mapAssets + '/v5/discover-derivative-v1-80-20260906-r2/native/gray',
        VITE_DISCOVER_DETAILED_DERIVATIVE_OVERVIEW_ASSET_BASE_URL: mapAssets + '/v5/discover-derivative-v1-80-20260906-r2/overview/default',
        VITE_DISCOVER_DETAILED_DERIVATIVE_GRAY_OVERVIEW_ASSET_BASE_URL: mapAssets + '/v5/discover-derivative-v1-80-20260906-r2/overview/gray',
    };
}

export async function verifyPreviewArtifact(directory, revision) {
    assertRevision(revision);
    assert(lstatSync(directory).isDirectory(), 'The staged Pages artifact must be a directory.');
    assert.deepEqual(readdirSync(directory).sort(), ['dist', 'functions', 'pages', 'wrangler.json'],
        'The staged Pages artifact contains unexpected configuration or files.');
    const entries = readdirSync(directory, { withFileTypes: true, recursive: true });
    assert(entries.every((entry) => (entry.isFile() || entry.isDirectory())
        && !['.npmrc', 'node_modules', 'package.json'].includes(entry.name)),
    'The staged Pages artifact contains a symlink or package configuration.');
    assert.deepEqual(readJson(path.join(directory, 'wrangler.json')), previewPagesConfig,
        'Only the approved rehearsal Pages configuration can be uploaded.');
    assert.deepEqual(readFileSync(path.join(directory, proxyRoute)), readFileSync(proxySource),
        'The rehearsal API proxy does not match the reviewed implementation.');
    const dist = path.join(directory, 'dist');
    const routes = readJson(path.join(dist, '_routes.json'));
    assert(routes.version === 1 && routes.include.includes('/api/*') && routes.exclude.length === 0,
        'The Pages routing configuration must forward the rehearsal API.');
    const computed = await buildClientReleaseManifest({
        html: readFileSync(path.join(dist, 'index.html')),
        source: { sourceRevision: revision, sourceClean: true },
        readAsset: (assetPath) => readFileSync(path.join(dist, assetPath.slice(1))),
    });
    assert.deepEqual(readJson(path.join(dist, 'release.json')), computed,
        'The staged Pages build does not match the reviewed commit or its entry files.');
    const scripts = readdirSync(path.join(dist, 'assets'), { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
        .map((entry) => readFileSync(path.join(dist, 'assets', entry.name), 'utf8'));
    assert(scripts.some((script) => script.includes(apiBase)), 'The build does not point to the rehearsal API.');
    assert(scripts.every((script) => !script.includes('joshuachua79.workers.dev')),
        'The old API host is present in the preview build.');
    for (const url of Object.values(previewBuildEnvironment(revision, {})).filter((value) => value.startsWith(mapAssets + '/'))) {
        assert(scripts.some((script) => script.includes(url)), 'The preview build is missing the approved map root ' + url);
    }
}

async function build(directory, revision) {
    assertRevision(revision);
    assert.deepEqual(readGitReleaseSource(), { sourceRevision: revision, sourceClean: true },
        'Build a clean checkout of the reviewed commit.');
    const parent = realpathSync(path.dirname(directory));
    const checkout = realpathSync(releaseRepoRoot);
    assert(parent !== checkout && !parent.startsWith(checkout + path.sep),
        'Stage the preview in a new directory outside the checkout.');
    mkdirSync(directory, { mode: 0o700 });
    const env = previewBuildEnvironment(revision);
    const opts = { cwd: releaseRepoRoot, env };
    run('node', ['scripts/validate-cloudflare-client-env.mjs'], opts);
    run('npm', ['run', 'help:check'], opts);
    run('npm', ['run', 'build:bare', '--workspace=client', '--', '--outDir', path.join(directory, 'dist')], opts);
    cpSync(path.join(appClient, 'functions'), path.join(directory, 'functions'), { recursive: true });
    cpSync(path.join(appClient, 'pages'), path.join(directory, 'pages'), { recursive: true });
    mkdirSync(path.dirname(path.join(directory, proxyRoute)));
    cpSync(proxySource, path.join(directory, proxyRoute));
    writeFileSync(path.join(directory, 'wrangler.json'), JSON.stringify(previewPagesConfig, null, 2) + '\n');
    const routesPath = path.join(directory, 'dist', '_routes.json');
    const routes = readJson(routesPath);
    routes.include.unshift('/api/*');
    writeFileSync(routesPath, JSON.stringify(routes, null, 2) + '\n');
    await verifyPreviewArtifact(directory, revision);
}

async function requestJson(url, headers) {
    const response = await fetch(url, { headers, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
        throw new Error('Expected JSON from ' + url + ' (HTTP ' + response.status + ').');
    }
    return response.json();
}

export function assertPreviewProject(project) {
    const config = project.deployment_configs?.production;
    assert(project.name === pagesProject && project.production_branch === 'main' && !project.source,
        'The target must be the direct-upload rehearsal project.');
    assert.deepEqual(project.domains, [new URL(rehearsalOrigin).hostname],
        'The rehearsal project must have only its preview hostname.');
    assert.equal(config?.services?.CAREAROUND_REHEARSAL_API?.service, workerName,
        'The rehearsal Pages project is not bound to the rehearsal Worker.');
    assert.equal(config.env_vars?.CAREAROUND_EMBED_API_BASE_URL?.value, apiBase,
        'The rehearsal embed API is not same-origin.');
}

async function verifyOAuthProject(cwd, env, accountId) {
    const listed = spawnSync('npx', ['--yes', 'wrangler@4.145.0', 'pages', 'deployment', 'list',
        '--project-name', pagesProject, '--profile', 'carearound-rehearsal', '--environment', 'production', '--json'],
    { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    if (listed.error) throw listed.error;
    assert.equal(listed.status, 0, 'Could not read the rehearsal project from the destination Wrangler profile.');
    const deployments = JSON.parse(listed.stdout);
    const current = await requestJson(rehearsalOrigin + '/release.json');
    const deployment = deployments.find((item) => item.Environment === 'Production' && item.Branch === 'main'
        && item.Source === current.sourceRevision?.slice(0, 7)
        && /^[a-f0-9-]{36}$/.test(item.Id || '')
        && item.Build === 'https://dash.cloudflare.com/' + accountId + '/pages/view/' + pagesProject + '/' + item.Id
        && item.Deployment === 'https://' + item.Id.slice(0, 8) + '.' + new URL(rehearsalOrigin).hostname);
    assert(deployment, 'The destination account does not match the live rehearsal Pages deployment.');
    const immutableRelease = await requestJson(deployment.Deployment + '/release.json');
    assert.equal(immutableRelease.sourceRevision, current.sourceRevision, 'The rehearsal URL does not match the destination upload.');
}

async function deploy(directory, revision, workerRevision) {
    assertRevision(workerRevision);
    await verifyPreviewArtifact(directory, revision);
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    assert.match(accountId || '', /^[a-f0-9]{32}$/, 'Set the verified destination CLOUDFLARE_ACCOUNT_ID.');
    const token = process.env.CLOUDFLARE_API_TOKEN;
    const env = { ...runnerEnvironment(process.env), CLOUDFLARE_ACCOUNT_ID: accountId, WRANGLER_SEND_METRICS: 'false' };
    const authArgs = token ? [] : ['--profile', 'carearound-rehearsal'];
    const uploadDirectory = mkdtempSync(path.join(tmpdir(), 'carearound-preview-upload-'));
    try {
        cpSync(directory, uploadDirectory, { recursive: true });
        if (token) {
            env.CLOUDFLARE_API_TOKEN = token;
            const url = 'https://api.cloudflare.com/client/v4/accounts/' + accountId + '/pages/projects/' + pagesProject;
            const project = await requestJson(url, { Authorization: 'Bearer ' + token });
            assert(project.success, 'Cloudflare did not confirm the rehearsal project.');
            assertPreviewProject(project.result);
        } else {
            await verifyOAuthProject(uploadDirectory, env, accountId);
        }
        const currentApi = await requestJson(apiBase + '/release');
        assert.equal(currentApi.sourceRevision, workerRevision, 'Rehearsal API source does not match the reviewed revision.');
        run('npx', ['--yes', 'wrangler@4.145.0', 'pages', 'deploy', 'dist', '--project-name', pagesProject,
            '--branch', 'main', '--commit-hash', revision, '--commit-dirty=false', ...authArgs],
        { cwd: uploadDirectory, env });
    } finally {
        rmSync(uploadDirectory, { recursive: true, force: true });
    }
    for (let attempt = 0; attempt < 12; attempt += 1) {
        const release = await requestJson(rehearsalOrigin + '/release.json');
        if (release.sourceRevision === revision) {
            const apiRelease = await requestJson(apiBase + '/release');
            assert.equal(apiRelease.sourceRevision, workerRevision, 'Rehearsal API changed during the upload.');
            return;
        }
        await new Promise((resolve) => setTimeout(resolve, 5000));
    }
    throw new Error('The uploaded revision was not observed at the rehearsal URL.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const [phase, target, revision, workerRevision, ...extra] = process.argv.slice(2);
    try {
        if (!target || !revision || extra.length || phase === 'build' && workerRevision) {
            throw new Error('Usage: node scripts/deploy-app-preview.mjs build <new-directory> <app-sha>\n'
                + '       node scripts/deploy-app-preview.mjs deploy <directory> <app-sha> <rehearsal-worker-sha>');
        }
        const directory = path.resolve(target);
        if (phase === 'build') await build(directory, revision);
        else if (phase === 'deploy') await deploy(directory, revision, workerRevision);
        else throw new Error('Choose build or deploy.');
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}

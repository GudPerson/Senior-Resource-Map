import test from 'node:test';
import assert from 'node:assert/strict';

import {
    getApiBaseCandidatesForEnvironment,
    getSessionApiBaseCandidatesForEnvironment,
} from '../src/lib/apiBase.js';

test('production app requests use only the custom API domain even with an obsolete build setting', () => {
    const candidates = getApiBaseCandidatesForEnvironment({
        hostname: 'app.carearound.sg',
        envApiUrl: 'https://senior-resource-map-api.joshuachua79.workers.dev/api',
    });

    assert.deepEqual(candidates, ['https://api.carearound.sg/api']);
});

test('production session checks use only the cookie-owning API custom domain', () => {
    const candidates = getSessionApiBaseCandidatesForEnvironment({
        hostname: 'app.carearound.sg',
        envApiUrl: 'https://senior-resource-map-api.joshuachua79.workers.dev/api',
    });

    assert.deepEqual(candidates, ['https://api.carearound.sg/api']);
});

test('preview session checks keep the preview API origin as the cookie owner', () => {
    const candidates = getSessionApiBaseCandidatesForEnvironment({
        hostname: 'branch.carearound-app-rehearsal.pages.dev',
        envApiUrl: 'https://preview-api.example.test/api/',
    });

    assert.deepEqual(candidates, ['https://preview-api.example.test/api']);
});

test('Pages previews prefer their configured API and retain the same-origin fallback', () => {
    const candidates = getApiBaseCandidatesForEnvironment({
        hostname: 'branch.carearound-app-rehearsal.pages.dev',
        envApiUrl: 'https://preview-api.example.test/api/',
    });

    assert.deepEqual(candidates, ['https://preview-api.example.test/api', '/api']);
});

test('Pages previews without a configured API use the relative path', () => {
    const candidates = getApiBaseCandidatesForEnvironment({
        hostname: 'branch.carearound-app-rehearsal.pages.dev',
    });

    assert.deepEqual(candidates, ['/api']);
});

test('local development keeps relative API base when no explicit API URL is set', () => {
    const candidates = getApiBaseCandidatesForEnvironment({
        hostname: 'localhost',
        envApiUrl: '',
    });

    assert.deepEqual(candidates, ['/api']);
});

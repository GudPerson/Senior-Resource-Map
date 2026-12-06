import test from 'node:test';
import assert from 'node:assert/strict';
import { getApiBaseCandidatesForEnvironment } from '../src/lib/apiBase.js';

import {
    api,
    buildRequestHeaders,
    requestFormDataWithBaseCandidates,
    requestWithBaseCandidates,
} from '../src/lib/api.js';

test('GET requests do not send JSON content-type when there is no body', () => {
    const requestHeaders = buildRequestHeaders('GET');

    assert.equal(requestHeaders['Content-Type'], undefined);
});

test('GET requests retry another API base after a transient fetch failure', async () => {
    const calls = [];
    const fetchImpl = async (url) => {
        calls.push(url);
        if (calls.length === 1) {
            throw new TypeError('Failed to fetch');
        }

        return new Response(JSON.stringify({ ok: true }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        });
    };

    const data = await requestWithBaseCandidates('GET', '/health', undefined, {
        baseCandidates: ['https://primary.example/api', 'https://fallback.example/api'],
        fetchImpl,
        networkAttemptsPerBase: 1,
    });

    assert.deepEqual(data, { ok: true });
    assert.deepEqual(calls, [
        'https://primary.example/api/health',
        'https://fallback.example/api/health',
    ]);
});

test('production GET and HEAD retry only the custom API during a network failure', async () => {
    const baseCandidates = getApiBaseCandidatesForEnvironment({
        hostname: 'app.carearound.sg',
        envApiUrl: 'https://senior-resource-map-api.joshuachua79.workers.dev/api',
    });

    for (const method of ['GET', 'HEAD']) {
        const calls = [];

        await assert.rejects(
            () => requestWithBaseCandidates(method, '/health', undefined, {
                baseCandidates,
                fetchImpl: async (url) => {
                    calls.push(url);
                    throw new TypeError('Failed to fetch');
                },
                retryDelayMs: 0,
            }),
            /Failed to fetch/,
        );

        assert.deepEqual(calls, [
            'https://api.carearound.sg/api/health',
            'https://api.carearound.sg/api/health',
        ]);
    }
});

test('keepalive request option is forwarded to fetch for unload-safe saves', async () => {
    let fetchOptions;
    const fetchImpl = async (url, options) => {
        fetchOptions = options;
        return new Response(JSON.stringify({ ok: true }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        });
    };

    const data = await requestWithBaseCandidates('PATCH', '/my-maps/1/assets/hard/2/notes', { notes: [] }, {
        baseCandidates: ['https://api.example/api'],
        fetchImpl,
        keepalive: true,
    });

    assert.deepEqual(data, { ok: true });
    assert.equal(fetchOptions.keepalive, true);
});

test('keepalive request option is omitted unless requested', async () => {
    let fetchOptions;
    const fetchImpl = async (url, options) => {
        fetchOptions = options;
        return new Response(JSON.stringify({ ok: true }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        });
    };

    await requestWithBaseCandidates('PATCH', '/my-maps/1/assets/hard/2/notes', { notes: [] }, {
        baseCandidates: ['https://api.example/api'],
        fetchImpl,
    });

    assert.equal(Object.hasOwn(fetchOptions, 'keepalive'), false);
});

test('request abort signal is forwarded to fetch', async () => {
    const abortController = new AbortController();
    let fetchOptions;
    const fetchImpl = async (url, options) => {
        fetchOptions = options;
        return new Response(JSON.stringify({ ok: true }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        });
    };

    await requestWithBaseCandidates('GET', '/hard-assets?scope=managed', undefined, {
        baseCandidates: ['https://api.example/api'],
        fetchImpl,
        signal: abortController.signal,
    });

    assert.equal(fetchOptions.signal, abortController.signal);
});

test('JSON API errors expose the HTTP status for optimistic conflict handling', async () => {
    await assert.rejects(
        () => requestWithBaseCandidates(
            'PUT',
            '/my-maps/25/studio',
            { revision: 3 },
            {
                baseCandidates: ['https://api.example/api'],
                fetchImpl: async () => new Response(
                    JSON.stringify({ error: 'Map Studio design changed in another session.' }),
                    {
                        status: 409,
                        headers: { 'content-type': 'application/json' },
                    },
                ),
            },
        ),
        (error) => error.status === 409 && /another session/.test(error.message),
    );
});

test('managed hard and soft asset helpers forward abort signals', async () => {
    const originalFetch = globalThis.fetch;
    const abortController = new AbortController();
    const fetchCalls = [];

    globalThis.fetch = async (url, options) => {
        fetchCalls.push({ url, options });
        return new Response(JSON.stringify({
            data: [],
            pagination: { page: 1, pageSize: 50, totalCount: 0, totalPages: 1 },
        }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        });
    };

    try {
        await api.getHardAssets({ scope: 'managed' }, { signal: abortController.signal });
        await api.getSoftAssets({ scope: 'managed' }, { signal: abortController.signal });
    } finally {
        globalThis.fetch = originalFetch;
    }

    assert.equal(fetchCalls.length, 2);
    assert.match(fetchCalls[0].url, /\/hard-assets\?scope=managed$/);
    assert.match(fetchCalls[1].url, /\/soft-assets\?scope=managed$/);
    assert.ok(fetchCalls.every((call) => call.options.signal === abortController.signal));
});

test('authenticated form uploads do not fall through to fallback bases after an API HTML response', async () => {
    const calls = [];
    const fetchImpl = async (url) => {
        calls.push(url);
        return new Response('<html>Temporary edge response</html>', {
            status: 500,
            headers: { 'content-type': 'text/html' },
        });
    };

    await assert.rejects(
        () => requestFormDataWithBaseCandidates(
            '/soft-assets/import/collateral/preview',
            new FormData(),
            {
                baseCandidates: ['https://api.example/api', 'https://fallback.example/api'],
                fetchImpl,
            },
        ),
        /Upload API returned an unexpected response/,
    );

    assert.deepEqual(calls, ['https://api.example/api/soft-assets/import/collateral/preview']);
});

test('personal place image uploads stay on the cookie-scoped API base', async () => {
    const calls = [];
    const fetchImpl = async (url) => {
        calls.push(url);
        return new Response('<html>Temporary edge response</html>', {
            status: 500,
            headers: { 'content-type': 'text/html' },
        });
    };

    await assert.rejects(
        () => requestFormDataWithBaseCandidates(
            '/upload/personal-place-image',
            new FormData(),
            {
                baseCandidates: ['https://api.example/api', 'https://fallback.example/api'],
                fetchImpl,
            },
        ),
        /Upload API returned an unexpected response/,
    );

    assert.deepEqual(calls, ['https://api.example/api/upload/personal-place-image']);
});

test('form upload network failures use a user-safe error message', async () => {
    await assert.rejects(
        () => requestFormDataWithBaseCandidates(
            '/soft-assets/import/collateral/preview',
            new FormData(),
            {
                baseCandidates: ['https://api.example/api'],
                fetchImpl: async () => {
                    throw new TypeError('Failed to fetch');
                },
            },
        ),
        /Upload request could not reach the API/,
    );
});

test('suppressAuthExpired option prevents auth-expired event dispatch', async () => {
    const originalWindow = globalThis.window;
    const originalCustomEvent = globalThis.CustomEvent;
    let authExpiredDispatchCount = 0;

    globalThis.window = {
        dispatchEvent: () => {
            authExpiredDispatchCount += 1;
        },
    };
    globalThis.CustomEvent = class {
        constructor(type) {
            this.type = type;
        }
    };

    try {
        const fetchImpl = async () => new Response(
            JSON.stringify({ error: 'Invalid token' }),
            {
                status: 401,
                headers: {
                    'content-type': 'application/json',
                },
            },
        );

        await assert.rejects(
            () => requestWithBaseCandidates(
                'GET',
                '/hard-assets/999',
                undefined,
                {
                    baseCandidates: ['https://api.example/api'],
                    fetchImpl,
                    suppressAuthExpired: true,
                },
            ),
            /Invalid token/,
        );
        assert.equal(authExpiredDispatchCount, 0);
    } finally {
        globalThis.window = originalWindow;
        globalThis.CustomEvent = originalCustomEvent;
    }
});

test('phone login polling sends the verifier in a header instead of the URL', async () => {
    const originalFetch = globalThis.fetch;
    let requestedUrl = '';
    let requestOptions = null;

    globalThis.fetch = async (url, options) => {
        requestedUrl = url;
        requestOptions = options;
        return new Response(JSON.stringify({ status: 'pending' }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        });
    };

    try {
        await api.getPhoneLoginAttempt(42, 'secret-verifier');
    } finally {
        globalThis.fetch = originalFetch;
    }

    assert.equal(requestedUrl, '/api/auth/phone/42');
    assert.equal(requestOptions.headers['X-Phone-Login-Token'], 'secret-verifier');
});

test('save_and_preview_do_not_publish: owner methods send only saved revision/config and postal context', async () => {
    const originalFetch=globalThis.fetch;
    const calls=[];
    const signal=new AbortController().signal;
    globalThis.fetch=async (url,options)=>{
        calls.push({url,options});
        return new Response(JSON.stringify({revision:3}),{status:200,headers:{'content-type':'application/json'}});
    };
    const config={schemaVersion:1,mode:'compact',includedSubregionIds:[],regionExtent:[103.6,1.15,104.1,1.5],entries:[]};
    try {
        await api.getRegionalDiscoveryDocument(23,{signal});
        await api.replaceRegionalDiscoveryDocument(23,{revision:2,config},{signal});
        await api.previewRegionalDiscovery(23,{revision:3,postalCode:'123456'},{signal});
        await api.previewRegionalDiscovery(23,{revision:3},{signal});
    } finally { globalThis.fetch=originalFetch; }
    assert.deepEqual(calls.map(call=>call.options.method),['GET','PUT','POST','POST']);
    assert.ok(calls.every(call=>/\/my-maps\/23\/regional-discovery(?:\/preview)?$/.test(call.url)));
    assert.ok(calls.every(call=>call.options.credentials==='include' && call.options.signal===signal && call.options.cache==='no-store'));
    assert.equal(calls[0].options.body,undefined);
    assert.deepEqual(JSON.parse(calls[1].options.body),{revision:2,config});
    assert.deepEqual(JSON.parse(calls[2].options.body),{revision:3,postalCode:'123456'});
    assert.deepEqual(JSON.parse(calls[3].options.body),{revision:3});
});

test('owner regional access and stale-revision conflicts retain HTTP status', async () => {
    const originalFetch=globalThis.fetch;
    try {
        for (const status of [403,404,409]) {
            globalThis.fetch=async ()=>new Response(JSON.stringify({error:'Regional settings unavailable'}),{status,headers:{'content-type':'application/json'}});
            await assert.rejects(()=>api.getRegionalDiscoveryDocument(23),error=>error.status===status);
            await assert.rejects(()=>api.replaceRegionalDiscoveryDocument(23,{revision:2,config:{}}),error=>error.status===status);
            await assert.rejects(()=>api.previewRegionalDiscovery(23,{revision:2}),error=>error.status===status);
        }
    } finally { globalThis.fetch=originalFetch; }
});

test('share request preserves Studio and image revisions with optional explicit embedded view', async () => {
    const originalFetch=globalThis.fetch;
    const calls=[];
    globalThis.fetch=async (url,options)=>{
        calls.push({url,body:JSON.parse(options.body)});
        return new Response('{}',{status:200,headers:{'content-type':'application/json'}});
    };
    try {
        await api.publishMyMapShare(23,{studioViewId:'view-one',noteImagesRevision:9});
        await api.publishMyMapShare(23,{studioViewId:'view-one',noteImagesRevision:9,embeddedView:{mode:'regional-discovery',revision:3}});
        await api.publishMyMapShare(23,{embeddedView:{mode:'compact'}});
    } finally { globalThis.fetch=originalFetch; }
    assert.ok(calls.every(call=>/\/my-maps\/23\/share$/.test(call.url)));
    assert.deepEqual(calls.map(call=>call.body),[
        {studioViewId:'view-one',noteImagesRevision:9},
        {studioViewId:'view-one',noteImagesRevision:9,embeddedView:{mode:'regional-discovery',revision:3}},
        {embeddedView:{mode:'compact'}},
    ]);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { neonConfig } from '@neondatabase/serverless';
import { createNeonPostgresFixture } from './fixtures/neonPostgresFixture.mjs';
import { getDb } from '../src/db/index.js';
import { updateMyMapAssetShortDescriptor } from '../src/controllers/myMapsController.js';
import app from '../src/app.js';
import { createSessionToken } from '../src/utils/sessionAuth.js';
import { hasSharedMapUpdates } from '../../client/src/lib/shareMapStatus.js';

const owner = { id: 11, role: 'standard' };
const replacement = [
    { text: 'Use entrance B', textColor: '#123456', highlightColor: '#FEDCBA' },
    { text: '请在二楼登记', textColor: '#456789', highlightColor: null },
];

async function fixture(t) {
    const { pg, env } = await createNeonPostgresFixture(t, { shape: 'fresh' });
    await pg.exec(`INSERT INTO users(id,username,email,password_hash,name) VALUES
        (11,'cedar','cedar@example.test','unused','Cedar'),(12,'birch','birch@example.test','unused','Birch');
        INSERT INTO my_maps(id,user_id,name,updated_at,is_shared,share_token) VALUES
            (41,11,'Test map','2026-01-01',true,'fictional-link');
        INSERT INTO my_map_assets(id,map_id,resource_type,resource_id,short_descriptor,short_descriptor_text_color,short_descriptor_highlight_color)
            VALUES (71,41,'hard',21,'Use entrance A','#001122','#FFFEEE'),(72,41,'hard',22,'Separate resource',NULL,NULL);
        INSERT INTO my_map_asset_short_descriptors(map_asset_id,descriptor_text,text_color,highlight_color,sort_order)
            VALUES (71,'Use entrance A','#001122','#FFFEEE',0),(71,'请在一楼登记',NULL,'#FEFAFA',1),(72,'Separate resource',NULL,NULL,0);
        INSERT INTO my_map_share_snapshots(map_id,share_token,snapshot)
            VALUES (41,'fictional-link','{"name":"Published label","assets":[],"places":[]}');`);
    const db = getDb(env);
    const save = (body, actor = owner) => updateMyMapAssetShortDescriptor(db, actor, 41,
        { resourceType: 'hard', resourceId: 21, ...body });
    const read = async () => {
        const query = async statement => (await pg.query(statement)).rows;
        return {
            rows: await query('SELECT * FROM my_map_asset_short_descriptors ORDER BY map_asset_id,sort_order,id'),
            assets: await query('SELECT * FROM my_map_assets ORDER BY id'),
            maps: await query('SELECT * FROM my_maps ORDER BY id'),
            snapshots: await query('SELECT * FROM my_map_share_snapshots ORDER BY id'),
        };
    };
    return { pg, save, read, env };
}

// Interpose on the real local Neon HTTP transport before its first matching
// SQL write, whether that write is standalone or part of an atomic batch.
function beforeWrite(pattern, action) {
    const transport = neonConfig.fetchFunction;
    neonConfig.fetchFunction = async (url, options) => {
        const payload = JSON.parse(options.body);
        const statement = (payload.queries ?? [payload]).find(item => pattern.test(item.query));
        if (!statement) return transport(url, options);
        neonConfig.fetchFunction = transport;
        await action(statement);
        return transport(url, { ...options, body: JSON.stringify(payload) });
    };
    return () => { neonConfig.fetchFunction = transport; };
}

test('failure after replacing short descriptions preserves every original row, style, timestamp and publication', async t => {
    const { save, read } = await fixture(t);
    const original = await read();
    for (const pattern of [/insert into "my_map_asset_short_descriptors"/i, /update "my_maps" set "updated_at"/i]) {
        const reset = beforeWrite(pattern, statement => {
            statement.query = "SELECT 'fictional SQL failure'::integer";
            statement.params = [];
        });
        try { await assert.rejects(save({ shortDescriptors: replacement }), { code: '22P02' }); }
        finally { reset(); }
        assert.deepEqual(await read(), original);
    }
});

test('an owner can replace, use the legacy first-line control, and clear descriptions without changing a shared snapshot', async t => {
    const { env, save, read } = await fixture(t);
    const before = await read();
    await assert.rejects(save({ shortDescriptors: [] }, { id: 12, role: 'standard' }), { status: 404 });
    const requestEnv = { ...env, JWT_SECRET: 'fictional-description-test-secret' };
    const token = await createSessionToken({ id: owner.id }, { env: requestEnv });
    const response = await app.request('/api/my-maps/41/assets/hard/21/short-description', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
        body: JSON.stringify({ shortDescriptors: [{ text: 'Invalid colour', textColor: 'invalid' }] }),
    }, requestEnv);
    assert.equal(response.status, 400);
    assert.deepEqual(await read(), before);
    const saved = await save({ shortDescriptors: replacement });
    assert.deepEqual(saved.shortDescriptors.map(({ text, textColor, highlightColor }) => ({ text, textColor, highlightColor })), replacement);
    const legacy = await save({ shortDescriptor: 'Revised entrance B' });
    assert.deepEqual(legacy.shortDescriptors.map(row => row.text), ['Revised entrance B', replacement[1].text]);
    assert.equal(legacy.shortDescriptorTextColor, replacement[0].textColor);
    const promoted = await save({ shortDescriptor: '' });
    assert.equal(promoted.shortDescriptor, replacement[1].text);
    assert.equal(promoted.shortDescriptorTextColor, replacement[1].textColor);
    const cleared = await save({ shortDescriptors: [] });
    assert.deepEqual(cleared.shortDescriptors, []);
    assert.equal(cleared.shortDescriptor, null);
    const after = await read();
    assert.deepEqual(after.rows, before.rows.filter(row => row.map_asset_id === 72));
    assert.deepEqual(after.assets[1], before.assets[1]);
    assert.deepEqual(after.snapshots, before.snapshots);
    assert.equal(after.maps[0].is_shared, true);
    assert.notDeepEqual(after.maps[0].updated_at, before.maps[0].updated_at);
});

test('a delayed legacy edit cannot replace a newer second line or styles', async t => {
    const { save, read } = await fixture(t);
    const reset = beforeWrite(/update "my_map_assets"/i, () => save({ shortDescriptors: replacement }));
    try { await assert.rejects(save({ shortDescriptor: 'Earlier edit' }), { status: 409 }); }
    finally { reset(); }
    const rows = (await read()).rows.filter(row => row.map_asset_id === 71);
    assert.deepEqual(rows.map(({ descriptor_text, text_color, highlight_color, sort_order }) => ({
        text: descriptor_text, textColor: text_color, highlightColor: highlight_color, sortOrder: sort_order,
    })), replacement.map((row, sortOrder) => ({ ...row, sortOrder })));
});

test('removing and re-adding the resource cancels the earlier save', async t => {
    const { pg, save, read } = await fixture(t);
    const before = await read();
    const reset = beforeWrite(/update "my_map_assets"/i, () => pg.exec(`
        DELETE FROM my_map_assets WHERE id=71;
        INSERT INTO my_map_assets(id,map_id,resource_type,resource_id,short_descriptor)
            VALUES (73,41,'hard',21,'New membership');`));
    try { await assert.rejects(save({ shortDescriptors: [] }), error => [404, 409].includes(error.status)); }
    finally { reset(); }
    const state = await read();
    assert.equal(state.assets.find(row => row.id === 73).short_descriptor, 'New membership');
    assert.deepEqual(state.maps, before.maps);
});

test('a full-list replacement remains intentional when a different edit commits first', async t => {
    const { save, read } = await fixture(t);
    const last = [{ text: 'Final list', textColor: null, highlightColor: null }];
    const reset = beforeWrite(/update "my_map_assets"/i, () => save({ shortDescriptors: replacement }));
    try {
        const saved = await save({ shortDescriptors: last });
        assert.deepEqual(saved.shortDescriptors.map(row => row.text), ['Final list']);
    } finally { reset(); }
    assert.deepEqual((await read()).rows.filter(row => row.map_asset_id === 71).map(row => row.descriptor_text), ['Final list']);
});

test('a change of map ownership during a save preserves the existing descriptions', async t => {
    const { pg, save, read } = await fixture(t);
    const original = await read();
    const reset = beforeWrite(/update "my_map_assets"/i, () => pg.exec('UPDATE my_maps SET user_id = 12 WHERE id = 41'));
    try { await assert.rejects(save({ shortDescriptors: replacement }), error => [404, 409].includes(error.status)); }
    finally { reset(); }
    const current = await read();
    assert.deepEqual(current.rows, original.rows);
    assert.deepEqual(current.assets, original.assets);
    assert.deepEqual(current.snapshots, original.snapshots);
    assert.deepEqual(current.maps, [{ ...original.maps[0], user_id: 12 }]);
});

test('a delayed description save keeps the map newer than an intervening edit or publication at browser precision', async t => {
    const { pg, save } = await fixture(t);
    // A fictional future clock makes the ordering independent of machine speed or timezone.
    const stamps = [
        ['2099-01-01 10:30:01.123456', '2099-01-01 10:30:00.123456'],
        ['2099-01-02 10:30:00.123456', '2099-01-02 10:30:00.123456'],
    ];
    for (const [editedAt, publishedAt] of stamps) {
        const reset = beforeWrite(/update "my_map_assets"/i, () => pg.query(
            'UPDATE my_maps SET updated_at=$1::timestamp, share_updated_at=$2::timestamp WHERE id=41', [editedAt, publishedAt],
        ));
        try { await save({ shortDescriptors: replacement }); }
        finally { reset(); }
        const { rows: [map] } = await pg.query(`
            SELECT is_shared AS "isShared", updated_at AT TIME ZONE 'UTC' AS "updatedAt",
                share_updated_at AT TIME ZONE 'UTC' AS "shareUpdatedAt",
                date_trunc('milliseconds', updated_at) > date_trunc('milliseconds', $1::timestamp) AS advanced
            FROM my_maps WHERE id=41`, [editedAt]);
        assert.equal(hasSharedMapUpdates(map), true);
        assert.equal(map.advanced, true);
    }
});

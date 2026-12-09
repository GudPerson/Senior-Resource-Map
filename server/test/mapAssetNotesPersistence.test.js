import assert from 'node:assert/strict';
import test from 'node:test';
import { neonConfig } from '@neondatabase/serverless';
import { createNeonPostgresFixture } from './fixtures/neonPostgresFixture.mjs';
import app from '../src/app.js';
import { createSessionToken } from '../src/utils/sessionAuth.js';
import { api } from '../../client/src/lib/api.js';
import { buildMapNotesSavePayload } from '../../client/src/lib/mapNotesAutosave.js';
import { getDb } from '../src/db/index.js';
import { publishMyMap, updateMyMapAssetNotes } from '../src/controllers/myMapsController.js';
import { hasSharedMapUpdates } from '../../client/src/lib/shareMapStatus.js';

const originalVersion = '2026-01-01T00:00:00.000Z';

async function notesFixture(t) {
    const { pg, env } = await createNeonPostgresFixture(t, { shape: 'fresh' });
    await pg.exec(`
        INSERT INTO users(id, username, email, password_hash, name, role)
            VALUES (11, 'linden', 'linden@example.test', 'unused', 'Linden', 'standard');
        INSERT INTO my_maps(id, user_id, name) VALUES (41,11,'Fictional map');
        INSERT INTO my_map_assets(id, map_id, resource_type, resource_id, notes_updated_at)
            VALUES (71,41,'hard',21,'2026-01-01'), (72,41,'hard',22,NULL);
        INSERT INTO my_map_asset_notes(id,map_asset_id,note_text,sort_order) VALUES
            (81,71,'Call Linden',0), (82,71,'Bring a form',1), (83,72,'Another resource',0);
        INSERT INTO user_calendar_items(id,user_id,item_type,map_asset_note_id,title,starts_at)
            VALUES (91,11,'map_note',81,'Call Linden','2026-12-01'), (92,11,'map_note',82,'Bring form','2026-12-02');
    `);
    const db = getDb(env);
    return {
        pg, env,
        save: body => updateMyMapAssetNotes(db, { id: 11, role: 'standard' }, 41, { resourceType: 'hard', resourceId: 21, ...body }),
        calendar: async () => (await pg.query('SELECT map_asset_note_id AS id FROM user_calendar_items ORDER BY id')).rows.map(row => row.id),
        notes: async () => (await pg.query('SELECT id,note_text FROM my_map_asset_notes WHERE map_asset_id=71 ORDER BY sort_order,id')).rows,
    };
}

test('editing and reordering notes keeps their original Care Calendar links; removing one deletes only its link', async t => {
    const { save, calendar, env } = await notesFixture(t);
    const requestEnv = { ...env, JWT_SECRET: 'fictional-note-test-secret' };
    const token = await createSessionToken({ id: 11 }, { env: requestEnv });
    const payload = {
        ...buildMapNotesSavePayload([
            { id: 82, text: 'Bring a form' }, { id: 81, text: 'Call after lunch', isShared: true }, { text: 'New note' },
        ]),
        expectedNotesUpdatedAt: originalVersion,
    };
    const first = await api.updateMyMapAssetNotes(41, 'hard', 21, payload, {
        baseCandidates: ['http://localhost/api'],
        fetchImpl: (url, init) => app.request(url, {
            ...init, headers: { ...init.headers, 'X-Session-Token': token },
        }, requestEnv),
    });
    assert.deepEqual(await calendar(), [81, 82]);
    assert.deepEqual(first.notes.items.slice(0, 2).map(note => [note.id, note.isShared]), [[82, false], [81, true]]);
    const retry = await save(payload);
    assert.deepEqual(retry.notes.items.map(note => note.id), first.notes.items.map(note => note.id));
    assert.equal(retry.notes.notesUpdatedAt.toISOString(), first.notes.notesUpdatedAt);
    const remaining = await save({ expectedNotesUpdatedAt: first.notes.notesUpdatedAt, notes: [retry.notes.items[1]] });
    assert.deepEqual(remaining.notes.items.map(note => note.id), [81]);
    assert.deepEqual(await calendar(), [81]);
    await save({ expectedNotesUpdatedAt: remaining.notes.notesUpdatedAt.toISOString(), notes: [] });
    assert.deepEqual(await calendar(), []);
});

test('a failed insertion rolls back prior notes, links and saved timestamps', async t => {
    const { pg, save, notes, calendar } = await notesFixture(t);
    const stamp = async () => (await pg.query('SELECT notes_updated_at FROM my_map_assets WHERE id=71')).rows;
    const before = await stamp();
    const transport = neonConfig.fetchFunction;
    neonConfig.fetchFunction = (url, options) => {
        const payload = JSON.parse(options.body);
        for (const statement of payload.queries ?? [payload]) {
            if (/insert into "my_map_asset_notes"/i.test(statement.query)) {
                statement.query = 'SELECT 1 / 0';
                statement.params = [];
            }
        }
        return transport(url, { ...options, body: JSON.stringify(payload) });
    };
    await assert.rejects(save({ expectedNotesUpdatedAt: originalVersion, notes: [{ id: 81, text: 'Revised' }, { text: 'Inserted' }] }),
        error => !error.status && (error.code === '22012' || error.cause?.code === '22012'));
    assert.deepEqual(await notes(), [{ id: 81, note_text: 'Call Linden' }, { id: 82, note_text: 'Bring a form' }]);
    assert.deepEqual(await calendar(), [81, 82]);
    assert.deepEqual(await stamp(), before);
});

test('stale or duplicate note IDs leave the resource and its calendar entries intact', async t => {
    const { save, notes, calendar } = await notesFixture(t);
    for (const ids of [[83], [88], [81, 81]]) {
        await assert.rejects(save({ expectedNotesUpdatedAt: originalVersion, notes: ids.map(id => ({ id, text: 'Edited note' })) }), error => [400, 409].includes(error.status));
    }
    assert.deepEqual(await notes(), [{ id: 81, note_text: 'Call Linden' }, { id: 82, note_text: 'Bring a form' }]);
    assert.deepEqual(await calendar(), [81, 82]);
});

function holdFirstWriteBatch() {
    const transport = neonConfig.fetchFunction;
    const waiting = Promise.withResolvers();
    const release = Promise.withResolvers();
    let holdNextBatch = true;
    neonConfig.fetchFunction = async (url, options) => {
        if (holdNextBatch && Array.isArray(JSON.parse(options.body).queries)) {
            holdNextBatch = false;
            waiting.resolve();
            await release.promise;
        }
        return transport(url, options);
    };
    return { waiting: waiting.promise, resume: release.resolve };
}

test('an overlapping save aborts before replacing the winning note and its calendar link', async t => {
    const { save, notes, calendar } = await notesFixture(t);
    const gate = holdFirstWriteBatch();
    const delayed = save({ expectedNotesUpdatedAt: originalVersion, notes: [{ id: 81, text: 'Earlier edit' }] });
    try {
        await gate.waiting;
        await save({ expectedNotesUpdatedAt: originalVersion, notes: [{ id: 82, text: 'Newer edit' }] });
    } finally {
        gate.resume();
    }
    await assert.rejects(delayed, error => error.status === 409 && error.code === 'map_notes_conflict');
    assert.deepEqual(await notes(), [{ id: 82, note_text: 'Newer edit' }]);
    assert.deepEqual(await calendar(), [82]);
});

test('overlapping identical retries return the same assigned IDs and version', async t => {
    const { save, notes, calendar } = await notesFixture(t);
    const gate = holdFirstWriteBatch();
    const request = { expectedNotesUpdatedAt: originalVersion, notes: [{ id: 82, text: 'Keep this link' }, { text: 'New note' }] };
    const delayed = save(request);
    let winner;
    try {
        await gate.waiting;
        winner = await save(request);
    } finally {
        gate.resume();
    }
    assert.deepEqual((await delayed).notes, winner.notes);
    assert.deepEqual((await notes()).map(row => row.id), winner.notes.items.map(note => note.id));
    assert.deepEqual(await calendar(), [82]);
});

test('legacy private/handoff fields still save and identical id-less retries preserve the new note IDs', async t => {
    const { pg, save } = await notesFixture(t);
    await pg.exec("DELETE FROM my_map_asset_notes WHERE map_asset_id=71; UPDATE my_map_assets SET private_note='Prior private note' WHERE id=71");
    const legacy = { privateNote: 'Call Linden', handoffNote: 'Bring a form' };
    await assert.rejects(save(legacy), error => error.code === 'map_notes_conflict');
    const result = await save({ ...legacy, expectedNotesUpdatedAt: originalVersion });
    assert.deepEqual(result.notes.items.map(note => [note.text, note.isShared]), [['Call Linden', false], ['Bring a form', true]]);
    assert.deepEqual((await save(legacy)).notes.items.map(note => note.id), result.notes.items.map(note => note.id));
});

test('an older directory tab cannot erase later notes, their privacy settings or linked appointments', async t => {
    const { pg, env, notes, calendar } = await notesFixture(t);
    const requestEnv = { ...env, JWT_SECRET: 'fictional-note-test-secret' };
    const token = await createSessionToken({ id: 11 }, { env: requestEnv });
    const options = {
        baseCandidates: ['http://localhost/api'],
        fetchImpl: (url, init) => app.request(url, {
            ...init, headers: { ...init.headers, 'X-Session-Token': token },
        }, requestEnv),
    };
    const open = async () => (await api.getMyMap(41, options)).assets.find(asset => asset.resourceId === 21).notes;
    const save = (view, items) => api.updateMyMapAssetNotes(41, 'hard', 21, {
        expectedNotesUpdatedAt: view.notesUpdatedAt, notes: items,
    }, options);
    const tabA = await open();
    const tabB = await open();
    const saved = await save(tabB, [
        { ...tabB.items[1], isShared: true }, tabB.items[0], { text: 'Linden follow-up', isShared: false },
    ]);
    const newId = saved.notes.items[2].id;
    await pg.query(`INSERT INTO user_calendar_items (user_id,item_type,map_asset_note_id,title,starts_at)
        VALUES (11,'map_note',$1,'Fictional follow-up','2026-12-03')`, [newId]);
    const changedPrivacyOnly = saved.notes.items.map(row => ({ ...row, isShared: false }));
    for (const draft of [[...tabA.items, { text: 'Old tab edit' }], [], [tabA.items[1]], tabA.items,
        changedPrivacyOnly, [...saved.notes.items].reverse()]) {
        const result = await save(tabA, draft).then(() => ({ status: 200 }), error => error);
        assert.deepEqual({ calendarLinks: await calendar(), records: await notes() }, {
            calendarLinks: [newId, 81, 82].sort((a, b) => a - b),
            records: saved.notes.items.map(note => ({ id: note.id, note_text: note.text })),
        });
        assert.deepEqual([result.status, result.code], [409, 'map_notes_conflict']);
    }
    assert.deepEqual(await open(), saved.notes);
});

test('unversioned saves accept an untouched resource and exact retries, and protect saved and intentionally cleared lists', async t => {
    const { pg, save, calendar } = await notesFixture(t);
    const changed = body => assert.rejects(save(body), error => error.status === 409 && error.code === 'map_notes_conflict');
    await changed({ notes: [] });
    assert.deepEqual(await calendar(), [81, 82]);
    await pg.exec('DELETE FROM my_map_asset_notes WHERE map_asset_id=71; UPDATE my_map_assets SET notes_updated_at=NULL WHERE id=71');
    const first = await save({ notes: [{ text: 'First note' }] });
    const replay = await save({ notes: [{ text: 'First note' }] });
    assert.deepEqual(replay.notes, first.notes);
    await changed({ notes: [{ text: 'Other note' }], expectedNotesUpdatedAt: null });
    const cleared = await save({ notes: [], expectedNotesUpdatedAt: first.notes.notesUpdatedAt.toISOString() });
    assert.deepEqual(cleared.notes.items, []);
    await changed({ notes: [{ text: 'First note' }] });
});

test('legacy unversioned notes on a soft resource require an explicitly observed null to change', async t => {
    const { pg, save } = await notesFixture(t);
    await pg.exec(`INSERT INTO my_map_assets(id,map_id,resource_type,resource_id,private_note)
        VALUES (73,41,'soft',23,'Soft service reminder')`);
    const edit = { resourceType: 'soft', resourceId: 23, notes: [{ text: 'Revised soft service reminder', isShared: true }] };
    await assert.rejects(save(edit), error => error.code === 'map_notes_conflict');
    const saved = await save({ ...edit, expectedNotesUpdatedAt: null });
    assert.deepEqual(saved.notes.items.map(note => [note.text, note.isShared]), [['Revised soft service reminder', true]]);
    assert.deepEqual((await save({ ...edit, expectedNotesUpdatedAt: null })).notes, saved.notes);
    await assert.rejects(save({ ...edit, notes: [], expectedNotesUpdatedAt: null }), error => error.code === 'map_notes_conflict');
});

test('identical legacy text materializes calendar-linkable IDs once without changing privacy', async t => {
    const { pg, save } = await notesFixture(t);
    await pg.exec("DELETE FROM my_map_asset_notes WHERE map_asset_id=71; UPDATE my_map_assets SET private_note='Private reminder', handoff_note='Shared reminder' WHERE id=71");
    const legacy = { privateNote: 'Private reminder', handoffNote: 'Shared reminder' };
    const materialized = await save(legacy);
    assert.deepEqual(materialized.notes.items.map(note => [Number.isInteger(note.id), note.isShared]), [[true, false], [true, true]]);
    assert.deepEqual((await save(legacy)).notes, materialized.notes);
});

test('a delayed legacy ID materialization cannot overwrite a newer saved edit', async t => {
    const { pg, save } = await notesFixture(t);
    await pg.exec("DELETE FROM my_map_asset_notes WHERE map_asset_id=71; UPDATE my_map_assets SET private_note='Old reminder' WHERE id=71");
    const gate = holdFirstWriteBatch();
    const delayed = save({ privateNote: 'Old reminder' });
    let winner;
    try {
        await Promise.race([gate.waiting, delayed.then(() => assert.fail('Legacy materialization must acquire the write lock'))]);
        winner = await save({ expectedNotesUpdatedAt: originalVersion, notes: [{ text: 'Changed in another tab' }] });
    } finally {
        gate.resume();
    }
    await assert.rejects(delayed, error => error.code === 'map_notes_conflict');
    assert.deepEqual((await save({ notes: [{ text: 'Changed in another tab' }] })).notes, winner.notes);
});

test('a shared note saved after publication still marks the map as having unpublished changes', async t => {
    const { pg, env, save } = await notesFixture(t);
    const readMap = async () => (await pg.query(`SELECT is_shared AS "isShared", share_updated_at AS "shareUpdatedAt",
        updated_at AS "updatedAt" FROM my_maps WHERE id = 41`)).rows[0];
    const gate = holdFirstWriteBatch();
    const delayed = save({ expectedNotesUpdatedAt: originalVersion, notes: [{ id: 81, text: 'Review this new note', isShared: true }] });
    try {
        await gate.waiting;
        await publishMyMap(getDb(env), { id: 11, role: 'standard' }, 41);
        assert.equal(hasSharedMapUpdates(await readMap()), false);
    } finally {
        gate.resume();
    }
    const saved = await delayed;
    assert.equal(saved.notes.items[0].text, 'Review this new note');
    assert.equal(hasSharedMapUpdates(await readMap()), true);
});

async function addNextOwner(pg) {
    await pg.exec(`INSERT INTO users(id, username, email, password_hash, name, role)
        VALUES (12,'fern','fern@example.test','unused','Fern','standard')`);
}

test('an in-flight note edit preserves notes and appointments when ownership changes', async t => {
    const { pg, save, notes, calendar } = await notesFixture(t);
    await addNextOwner(pg);
    const before = await notes(), links = await calendar();
    const gate = holdFirstWriteBatch();
    const pending = save({ expectedNotesUpdatedAt: originalVersion, notes: [] });
    try {
        await gate.waiting;
        await pg.exec('UPDATE my_maps SET user_id=12 WHERE id=41');
    } finally { gate.resume(); }
    await assert.rejects(pending, { status: 409, code: 'map_notes_conflict' });
    assert.deepEqual(await notes(), before);
    assert.deepEqual(await calendar(), links);
});

test('an interrupted retry with matching contents never returns a subsequent owner’s save', async t => {
    const { pg, env, save } = await notesFixture(t);
    await addNextOwner(pg);
    const request = { expectedNotesUpdatedAt: originalVersion, notes: [{ id:81, text:'Review form' }] };
    const gate = holdFirstWriteBatch();
    const pending = save(request);
    let confirmed;
    try {
        await gate.waiting;
        await pg.exec('UPDATE my_maps SET user_id=12 WHERE id=41');
        confirmed = await updateMyMapAssetNotes(getDb(env), { id:12, role:'standard' }, 41,
            { ...request, resourceType:'hard', resourceId:21 });
    } finally { gate.resume(); }
    await assert.rejects(pending, { status:409, code:'map_notes_conflict' });
    assert.deepEqual(confirmed.notes.items.map(note => note.id), [81]);
});

test('an identical save reads its membership under the same current owner', async t => {
    const { pg, save } = await notesFixture(t);
    await addNextOwner(pg);
    const original = neonConfig.fetchFunction;
    let changed = false;
    neonConfig.fetchFunction = async (url, options) => {
        const payload = JSON.parse(options.body);
        if (!changed && /from "my_map_assets" "myMapAssets"/i.test(payload.query || '')) {
            changed = true;
            await pg.exec('UPDATE my_maps SET user_id=12 WHERE id=41');
        }
        return original(url, options);
    };
    try {
        await assert.rejects(save({ notes: [{ id:81, text:'Call Linden' }, { id:82, text:'Bring a form' }] }), { status:404 });
        assert.equal(changed, true);
    } finally { neonConfig.fetchFunction = original; }
});

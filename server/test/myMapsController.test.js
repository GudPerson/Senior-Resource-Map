import test from 'node:test';
import assert from 'node:assert/strict';
import { PgDialect } from 'drizzle-orm/pg-core';
import { createMapNoteImageRepository } from '../src/utils/mapNoteImages.js';
import { createPrivateMapMediaRepository } from '../src/utils/privateMapMedia.js';
import { MapMediaBucket, png } from './helpers/mapAnnotationFixtures.js';
import { createPersonalPlaceMapNotesRepository } from '../src/utils/personalPlaceMapNotes.js';

import { createMapStudioDocument } from '../../client/src/lib/mapStudioState.js';
import { buildMyMapAssetSnapshot } from '../src/utils/myMapDirectory.js';
import * as sharedMapApi from '../src/controllers/sharedMapsController.js';
import { buildDirectoryPresentation } from '../../client/src/lib/directoryPresentation.js';

import {
    addAssetToMyMap,
    createMyMapPersonalPlace,
    createMyMap,
    deleteMyMapPersonalPlace,
    deleteMyMapRecord,
    getMyMapDetail,
    listMyMaps,
    publishMyMap,
    renameMyMap,
    updateMyMapCategoryOrder,
    updateMyMapEmbedSettings,
    updateMyMapPersonalPlace,
    updateMyMapPersonalPlaceShortDescriptor,
    updateMyMapAssetNotes,
    updateMyMapAssetShortDescriptor,
    removeAssetFromMyMap,
    unpublishMyMap,
} from '../src/controllers/myMapsController.js';
import {
    duplicateMyMap,
} from '../src/controllers/myMapCopiesController.js';
import {
    attachPersonalPlaceToMap,
    createPersonalPlaceCategory,
    deletePersonalPlace,
    ensureDefaultPersonalPlaceCategories,
    listPersonalPlaces,
    updatePersonalPlaceCategory,
} from '../src/controllers/personalPlacesController.js';
import {
    myMapAssetNotes,
    myMapAssetShortDescriptors,
    myMapAssets,
    myMapPersonalPlaceLinks,
    myMapPersonalPlaces,
    myMapPrintAnnotationDocuments,
    myMapShareSnapshots,
    myMapStudioDocuments,
    myMaps,
    userPersonalPlaceCategories,
    userPersonalPlaces,
} from '../src/db/schema.js';

const DEFAULT_USER = { id: 7, role: 'standard', postalCode: '680153' };
const PARTNER_USER = { ...DEFAULT_USER, role: 'partner' };
const DEFAULT_CONTEXT = {
    allowedPartnerAudienceIds: new Set(),
    allowedAudienceZoneIds: new Set(),
};

function createFavorite(overrides = {}) {
    return {
        id: 1,
        userId: DEFAULT_USER.id,
        resourceType: 'hard',
        resourceId: 29,
        snapshot: {
            name: 'Saved centre snapshot',
            subCategory: 'Active Ageing Centre',
            address: '153 Jalan Teck Whye Singapore 680153',
            lat: 1.38123,
            lng: 103.75001,
            detailPath: '/resource/hard/29',
        },
        createdAt: new Date('2026-03-14T09:00:00.000Z'),
        ...overrides,
    };
}

function createMap(overrides = {}) {
    return {
        id: 3,
        userId: DEFAULT_USER.id,
        name: 'Community planning',
        description: null,
        isShared: false,
        shareToken: null,
        shareIncludesHandoffNotes: false,
        shareUpdatedAt: null,
        embedEnabled: false,
        embedAllowedOrigins: [],
        categoryOrder: [],
        createdAt: new Date('2026-03-14T10:00:00.000Z'),
        updatedAt: new Date('2026-03-14T10:00:00.000Z'),
        ...overrides,
    };
}

function createMapAsset(overrides = {}) {
    return {
        id: 9,
        mapId: 3,
        resourceType: 'hard',
        resourceId: 29,
        shortDescriptor: null,
        shortDescriptorTextColor: null,
        shortDescriptorHighlightColor: null,
        privateNote: null,
        handoffNote: null,
        notesUpdatedAt: null,
        snapshot: createFavorite().snapshot,
        addedAt: new Date('2026-03-14T10:05:00.000Z'),
        ...overrides,
    };
}

function createPersonalPlace(overrides = {}) {
    return {
        id: 5,
        userId: DEFAULT_USER.id,
        categoryId: 2,
        legacyCategoryLabel: 'Shop',
        name: 'Useful coffee shop',
        logoUrl: 'https://res.cloudinary.com/example/useful-coffee-shop.png',
        address: '21 Choa Chu Kang Avenue 4 Singapore 689812',
        postalCode: '689812',
        lat: '1.3851000',
        lng: '103.7449000',
        shortDescription: 'Good rest stop after appointments.',
        legacyMapPersonalPlaceId: null,
        createdAt: new Date('2026-03-14T10:10:00.000Z'),
        updatedAt: new Date('2026-03-14T10:10:00.000Z'),
        ...overrides,
    };
}

function createPersonalPlaceCategoryFixture(overrides = {}) {
    return {
        id: 2,
        userId: DEFAULT_USER.id,
        name: 'Shop',
        normalizedName: 'shop',
        iconKey: 'shopping-bag',
        iconUrl: null,
        color: '#0F766E',
        sortOrder: 0,
        isArchived: false,
        createdAt: new Date('2026-03-14T09:50:00.000Z'),
        updatedAt: new Date('2026-03-14T09:50:00.000Z'),
        ...overrides,
    };
}

function createPersonalPlaceLink(overrides = {}) {
    return {
        id: 4,
        mapId: 3,
        personalPlaceId: 5,
        addedAt: new Date('2026-03-14T10:10:00.000Z'),
        ...overrides,
    };
}

function createHardAsset(overrides = {}) {
    return {
        id: 29,
        name: 'Fei Yue Active Ageing Centre',
        subCategory: 'Active Ageing Centre',
        address: '153 Jalan Teck Whye Singapore 680153',
        lat: '1.38123',
        lng: '103.75001',
        isHidden: false,
        hideFrom: null,
        hideUntil: null,
        isDeleted: false,
        partner: null,
        ...overrides,
    };
}

function getWhereParamValues(value, output = []) {
    if (!value || typeof value !== 'object') return output;
    if (value.constructor?.name === 'Param') {
        output.push(value.value);
        return output;
    }
    if (Array.isArray(value.queryChunks)) {
        value.queryChunks.forEach((chunk) => getWhereParamValues(chunk, output));
    }
    return output;
}

function attachAssets(state, map) {
    if (!map) return null;
    return {
        ...map,
        assets: state.mapAssets
            .filter((asset) => asset.mapId === map.id)
            .map((asset) => ({
                ...asset,
                notes: state.mapAssetNotes
                    .filter((note) => note.mapAssetId === asset.id)
                    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
                shortDescriptors: state.mapAssetShortDescriptors
                    .filter((descriptor) => descriptor.mapAssetId === asset.id)
                    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
            })),
        personalPlaceLinks: state.personalPlaceLinks
            .filter((link) => link.mapId === map.id)
            .map((link) => {
                const personalPlace = state.personalPlaces.find((place) => place.id === link.personalPlaceId);
                const category = state.personalPlaceCategories.find((item) => item.id === personalPlace?.categoryId) || null;
                return {
                    ...link,
                    personalPlace: personalPlace ? { ...personalPlace, category } : null,
                };
            }),
        printAnnotationDocument: state.printAnnotationDocuments
            .find((document) => document.mapId === map.id) || null,
        studioDocument: state.studioDocuments
            .find((document) => document.mapId === map.id) || null,
    };
}

function createFakeDb({
    favorites = [],
    maps = [],
    mapAssets = [],
    mapAssetNotes = [],
    mapAssetShortDescriptors = [],
    personalPlaces = [],
    personalPlaceCategories = [],
    personalPlaceLinks = [],
    printAnnotationDocuments = [],
    studioDocuments = [],
    legacyPersonalPlaces = [],
    shareSnapshots = [],
    hardAsset = null,
    denyOwnedMaps = false,
} = {}) {
    const state = {
        favorites: favorites.map((item) => ({ ...item })),
        maps: maps.map((item) => ({ ...item })),
        mapAssets: mapAssets.map((item) => ({ ...item })),
        mapAssetNotes: mapAssetNotes.map((item) => ({ ...item })),
        mapAssetShortDescriptors: mapAssetShortDescriptors.map((item) => ({ ...item })),
        personalPlaces: personalPlaces.map((item) => ({ ...item })),
        personalPlaceCategories: personalPlaceCategories.map((item) => ({ ...item })),
        personalPlaceLinks: personalPlaceLinks.map((item) => ({ ...item })),
        printAnnotationDocuments: printAnnotationDocuments.map((item) => ({ ...item })),
        studioDocuments: studioDocuments.map((item) => ({ ...item })),
        legacyPersonalPlaces: legacyPersonalPlaces.map((item) => ({ ...item })),
        shareSnapshots: shareSnapshots.map((item) => ({ ...item })),
        hardAsset,
        nextMapId: maps.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1,
        nextMapAssetId: mapAssets.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1,
        nextMapAssetNoteId: mapAssetNotes.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1,
        nextMapAssetShortDescriptorId: mapAssetShortDescriptors.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1,
        nextPersonalPlaceId: personalPlaces.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1,
        nextPersonalPlaceCategoryId: personalPlaceCategories.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1,
        nextPersonalPlaceLinkId: personalPlaceLinks.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1,
        nextPrintAnnotationDocumentId: printAnnotationDocuments.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1,
        nextShareSnapshotId: shareSnapshots.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1,
    };

    return {
        state,
        // The local PostgreSQL fixtures verify the lock predicates and transaction rollback.
        execute() { return []; },
        async batch(queries) { return Promise.all(queries); },
        query: {
            myMaps: {
                findMany: async () => state.maps.map((map) => attachAssets(state, map)),
                findFirst: async ({ where } = {}) => {
                    if (denyOwnedMaps) return null;
                    const [mapId, userId] = getWhereParamValues(where);
                    const map = state.maps.find((item) => (
                        (!mapId || item.id === mapId) && (!userId || item.userId === userId)
                    )) || null;
                    return attachAssets(state, map);
                },
            },
            myMapAssets: {
                findFirst: async () => {
                    const asset = state.mapAssets[0] || null;
                    if (!asset) return null;
                    return {
                        ...asset,
                        notes: state.mapAssetNotes
                            .filter((note) => note.mapAssetId === asset.id)
                            .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
                        shortDescriptors: state.mapAssetShortDescriptors
                            .filter((descriptor) => descriptor.mapAssetId === asset.id)
                            .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
                    };
                },
            },
            myMapShareSnapshots: {
                findFirst: async () => state.shareSnapshots[0] || null,
            },
            myMapPrintAnnotationDocuments: {
                findFirst: async ({ where } = {}) => state.printAnnotationDocuments.find((document) => document.mapId === getWhereParamValues(where)[0]) || null,
            },
            myMapPersonalPlaceLinks: {
                findFirst: async ({ where } = {}) => {
                    const values = getWhereParamValues(where);
                    return state.personalPlaceLinks.find((link) => (
                        values.length === 0
                        || (values.includes(link.mapId) && values.includes(link.personalPlaceId))
                    )) || null;
                },
            },
            userPersonalPlaceCategories: {
                findMany: async () => [...state.personalPlaceCategories],
                findFirst: async ({ where } = {}) => {
                    const values = getWhereParamValues(where);
                    const normalizedName = values.find((value) => typeof value === 'string');
                    if (normalizedName) {
                        const userId = values.find((value) => typeof value === 'number');
                        return state.personalPlaceCategories.find((category) => (
                            category.userId === userId && category.normalizedName === normalizedName
                        )) || null;
                    }
                    const [categoryId, userId] = values;
                    return state.personalPlaceCategories.find((category) => (
                        (!categoryId || category.id === categoryId)
                        && (!userId || category.userId === userId)
                    )) || null;
                },
            },
            userPersonalPlaces: {
                findMany: async () => state.personalPlaces.map((place) => ({
                    ...place,
                    category: state.personalPlaceCategories.find((item) => item.id === place.categoryId) || null,
                    mapLinks: state.personalPlaceLinks
                        .filter((link) => link.personalPlaceId === place.id)
                        .map((link) => ({
                            ...link,
                            map: state.maps.find((map) => map.id === link.mapId) || null,
                        })),
                })),
                findFirst: async ({ where } = {}) => {
                    const [personalPlaceId, userId] = getWhereParamValues(where);
                    const place = state.personalPlaces.find((item) => (
                        (!personalPlaceId || item.id === personalPlaceId)
                        && (!userId || item.userId === userId)
                    )) || null;
                    if (!place) return null;
                    return {
                        ...place,
                        category: state.personalPlaceCategories.find((item) => item.id === place.categoryId) || null,
                        mapLinks: state.personalPlaceLinks
                            .filter((link) => link.personalPlaceId === place.id)
                            .map((link) => ({
                                ...link,
                                map: state.maps.find((map) => map.id === link.mapId) || null,
                            })),
                    };
                },
            },
            userFavorites: {
                findFirst: async () => state.favorites[0] || null,
            },
            hardAssets: {
                findFirst: async () => state.hardAsset,
            },
            softAssets: {
                findFirst: async () => null,
            },
        },
        insert(table) {
            if (table === myMaps) {
                return {
                    values(value) {
                        const row = {
                            id: state.nextMapId,
                            createdAt: new Date('2026-03-14T11:00:00.000Z'),
                            updatedAt: new Date('2026-03-14T11:00:00.000Z'),
                            ...value,
                        };
                        state.nextMapId += 1;
                        state.maps.unshift(row);
                        return {
                            returning: async () => [row],
                        };
                    },
                };
            }

            if (table === myMapAssets) {
                return {
                    values(value) {
                        const rows = (Array.isArray(value) ? value : [value]).map((item) => ({
                            id: state.nextMapAssetId++,
                            addedAt: new Date('2026-03-14T11:05:00.000Z'),
                            ...item,
                        }));
                        state.mapAssets.push(...rows);
                        const chain = {
                            returning: async () => rows,
                        };
                        return chain;
                    },
                };
            }

            if (table === myMapAssetNotes) {
                return {
                    values(value) {
                        const rows = (Array.isArray(value) ? value : [value]).map((item) => ({
                            id: state.nextMapAssetNoteId++,
                            createdAt: new Date('2026-03-14T11:06:00.000Z'),
                            updatedAt: new Date('2026-03-14T11:06:00.000Z'),
                            ...item,
                        }));
                        state.mapAssetNotes.push(...rows);
                        return {
                            returning: async () => rows,
                        };
                    },
                };
            }

            if (table === myMapAssetShortDescriptors) {
                return {
                    values(value) {
                        const rows = (Array.isArray(value) ? value : [value]).map((item) => ({
                            id: state.nextMapAssetShortDescriptorId++,
                            createdAt: new Date('2026-03-14T11:06:15.000Z'),
                            updatedAt: new Date('2026-03-14T11:06:15.000Z'),
                            ...item,
                        }));
                        state.mapAssetShortDescriptors.push(...rows);
                        return {
                            returning: async () => rows,
                        };
                    },
                };
            }

            if (table === userPersonalPlaceCategories) {
                return {
                    values(value) {
                        const pendingRows = (Array.isArray(value) ? value : [value]).map((item) => ({
                            createdAt: new Date('2026-03-14T11:06:30.000Z'),
                            updatedAt: new Date('2026-03-14T11:06:30.000Z'),
                            ...item,
                        }));
                        const insertRows = ({ ignoreConflicts = false } = {}) => {
                            const inserted = [];
                            for (const pendingRow of pendingRows) {
                                const duplicate = state.personalPlaceCategories.some((category) => (
                                    category.userId === pendingRow.userId
                                    && category.normalizedName === pendingRow.normalizedName
                                ));
                                if (duplicate && ignoreConflicts) continue;
                                if (duplicate) {
                                    const error = new Error('duplicate personal place category');
                                    error.code = '23505';
                                    throw error;
                                }
                                const row = {
                                    id: state.nextPersonalPlaceCategoryId++,
                                    ...pendingRow,
                                };
                                state.personalPlaceCategories.push(row);
                                inserted.push(row);
                            }
                            return inserted;
                        };
                        return {
                            returning: async () => insertRows(),
                            onConflictDoNothing: async () => insertRows({ ignoreConflicts: true }),
                        };
                    },
                };
            }

            if (table === userPersonalPlaces) {
                return {
                    values(value) {
                        const row = {
                            id: state.nextPersonalPlaceId++,
                            createdAt: new Date('2026-03-14T11:07:00.000Z'),
                            updatedAt: new Date('2026-03-14T11:07:00.000Z'),
                            ...value,
                        };
                        state.personalPlaces.push(row);
                        return {
                            returning: async () => [row],
                        };
                    },
                };
            }

            if (table === myMapPersonalPlaceLinks) {
                return {
                    values(value) {
                        const rows = (Array.isArray(value) ? value : [value]).map((item) => ({
                            id: state.nextPersonalPlaceLinkId++,
                            addedAt: new Date('2026-03-14T11:07:30.000Z'),
                            ...item,
                        }));
                        state.personalPlaceLinks.push(...rows);
                        return {
                            returning: async () => rows,
                        };
                    },
                };
            }

            if (table === myMapPrintAnnotationDocuments) {
                return {
                    values(value) {
                        const row = {
                            id: state.nextPrintAnnotationDocumentId++,
                            createdAt: new Date('2026-03-14T11:07:45.000Z'),
                            updatedAt: new Date('2026-03-14T11:07:45.000Z'),
                            ...value,
                        };
                        state.printAnnotationDocuments.push(row);
                        return {
                            returning: async () => [row],
                        };
                    },
                };
            }

            if (table === myMapStudioDocuments) {
                return {
                    values(value) {
                        const row = {
                            createdAt: new Date('2026-03-14T11:07:50.000Z'),
                            updatedAt: new Date('2026-03-14T11:07:50.000Z'),
                            ...value,
                        };
                        state.studioDocuments.push(row);
                        return {
                            returning: async () => [row],
                        };
                    },
                };
            }

            if (table === myMapShareSnapshots) {
                return {
                    values(value) {
                        const row = {
                            id: state.nextShareSnapshotId++,
                            createdAt: new Date('2026-03-14T11:08:00.000Z'),
                            updatedAt: new Date('2026-03-14T11:08:00.000Z'),
                            ...value,
                        };
                        state.shareSnapshots.push(row);
                        return {
                            returning: async () => [row],
                        };
                    },
                };
            }

            throw new Error('Unexpected table insert');
        },
        update(table) {
            if (table === myMapPrintAnnotationDocuments) {
                return { set(values) { return { where: async (where) => {
                    const [mapId, revision] = getWhereParamValues(where);
                    const document = state.printAnnotationDocuments.find((item) => item.mapId === mapId && item.revision === revision);
                    if (!document) return [];
                    Object.assign(document, values);
                    return [document];
                } }; } };
            }
            if (table === myMaps) {
                return {
                    set(values) {
                        return {
                            where: async () => {
                                if (!state.maps[0]) return [];
                                const updates = { ...values };
                                if (updates.updatedAt?.queryChunks) {
                                    assert.match(new PgDialect().sqlToQuery(updates.updatedAt).sql, /clock_timestamp\(\)/);
                                    const prior = state.maps[0];
                                    updates.updatedAt = new Date(Math.max(Date.now(),
                                        (prior.updatedAt?.getTime() ?? 0) + 1, (prior.shareUpdatedAt?.getTime() ?? 0) + 1));
                                }
                                state.maps[0] = { ...state.maps[0], ...updates };
                                return [state.maps[0]];
                            },
                        };
                    },
                };
            }

            if (table === myMapAssets) {
                return {
                    set(values) {
                        return {
                            where: async () => {
                                if (!state.mapAssets[0]) return [];
                                state.mapAssets[0] = {
                                    ...state.mapAssets[0],
                                    ...values,
                                };
                                return [state.mapAssets[0]];
                            },
                        };
                    },
                };
            }

            if (table === userPersonalPlaces) {
                return {
                    set(values) {
                        return {
                            where: async () => {
                                if (!state.personalPlaces[0]) return [];
                                state.personalPlaces[0] = {
                                    ...state.personalPlaces[0],
                                    ...values,
                                };
                                return [state.personalPlaces[0]];
                            },
                        };
                    },
                };
            }

            if (table === myMapPersonalPlaceLinks) {
                return {
                    set(values) {
                        return {
                            where: async (where) => {
                                const whereValues = getWhereParamValues(where);
                                const linkIndex = state.personalPlaceLinks.findIndex((link) => (
                                    whereValues.includes(link.mapId)
                                    && whereValues.includes(link.personalPlaceId)
                                ));
                                if (linkIndex < 0) return [];
                                state.personalPlaceLinks[linkIndex] = {
                                    ...state.personalPlaceLinks[linkIndex],
                                    ...values,
                                };
                                return [state.personalPlaceLinks[linkIndex]];
                            },
                        };
                    },
                };
            }

            if (table === userPersonalPlaceCategories) {
                return {
                    set(values) {
                        return {
                            where: async () => {
                                if (!state.personalPlaceCategories[0]) return [];
                                state.personalPlaceCategories[0] = {
                                    ...state.personalPlaceCategories[0],
                                    ...values,
                                };
                                return [state.personalPlaceCategories[0]];
                            },
                        };
                    },
                };
            }

            if (table === myMapShareSnapshots) {
                return {
                    set(values) {
                        return {
                            where: async () => {
                                if (!state.shareSnapshots[0]) return [];
                                state.shareSnapshots[0] = {
                                    ...state.shareSnapshots[0],
                                    ...values,
                                };
                                return [state.shareSnapshots[0]];
                            },
                        };
                    },
                };
            }

            throw new Error('Unexpected table update');
        },
        delete(table) {
            if (table === myMaps) {
                return {
                    where: async (where) => {
                        const [mapId] = getWhereParamValues(where);
                        const removedAssets = new Set(state.mapAssets.filter(asset => asset.mapId === mapId).map(asset => asset.id));
                        state.maps = state.maps.filter(map => map.id !== mapId);
                        state.mapAssets = state.mapAssets.filter(asset => asset.mapId !== mapId);
                        state.mapAssetNotes = state.mapAssetNotes.filter(note => !removedAssets.has(note.mapAssetId));
                        state.personalPlaceLinks = state.personalPlaceLinks.filter(link => link.mapId !== mapId);
                    },
                };
            }

            if (table === myMapAssets) {
                return {
                    where: async () => {
                        state.mapAssets = [];
                        state.mapAssetNotes = [];
                        state.mapAssetShortDescriptors = [];
                    },
                };
            }

            if (table === myMapAssetNotes) {
                return {
                    where: async () => {
                        state.mapAssetNotes = [];
                    },
                };
            }

            if (table === myMapAssetShortDescriptors) {
                return {
                    where: async () => {
                        state.mapAssetShortDescriptors = [];
                    },
                };
            }

            if (table === userPersonalPlaces) {
                return {
                    where: async () => {
                        state.personalPlaces = [];
                        state.personalPlaceLinks = [];
                    },
                };
            }

            if (table === myMapPersonalPlaceLinks) {
                return {
                    where: async (where) => {
                        const values = getWhereParamValues(where);
                        state.personalPlaceLinks = state.personalPlaceLinks.filter((link) => (
                            !values.includes(link.mapId) || !values.includes(link.personalPlaceId)
                        ));
                    },
                };
            }

            if (table === myMapPersonalPlaces) {
                return {
                    where: async (where) => {
                        const values = getWhereParamValues(where);
                        state.legacyPersonalPlaces = state.legacyPersonalPlaces.filter((place) => (
                            !values.includes(place.id) || !values.includes(place.mapId)
                        ));
                    },
                };
            }

            if (table === myMapShareSnapshots) {
                return {
                    where: async () => {
                        state.shareSnapshots = [];
                    },
                };
            }

            throw new Error('Unexpected table delete');
        },
    };
}

test('personal-place notes load with images, remain private on publish and survive owner duplication', async () => {
    const db = createFakeDb({ maps: [createMap()], personalPlaces: [createPersonalPlace()],
        personalPlaceCategories: [createPersonalPlaceCategoryFixture()], personalPlaceLinks: [createPersonalPlaceLink()] });
    const bucket = new MapMediaBucket(), personalPlaceNotes = createPersonalPlaceMapNotesRepository(bucket, 7),
        noteImages = createMapNoteImageRepository(bucket, 7);
    await personalPlaceNotes.replace(3, 4, { revision: 0, notes: [{ text: 'Private personal-place note', isShared: false }] });
    const photo = await createPrivateMapMediaRepository(bucket, 7).saveAsset(png(), 'image/png');
    await noteImages.replace(3, 'personal:4', { revision: 0, images: [{ assetId: photo.assetId, isShared: false }] });
    const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT, { personalPlaceNotes, noteImages });
    assert.equal(detail.places[0].rows[0].notes.items[0].text, 'Private personal-place note');
    assert.equal(detail.personalPlaces[0].notes.revision, 1);
    assert.equal(detail.places[0].rows[0].notes.images[0].assetId, photo.assetId);
    await publishMyMap(db, DEFAULT_USER, 3, {}, DEFAULT_CONTEXT, { noteImages });
    assert.equal(JSON.stringify(db.state.shareSnapshots).includes('Private personal-place note'), false);
    const copied = await duplicateMyMap(db, DEFAULT_USER, 3, { personalPlaceNotes, noteImages });
    const copyDetail = await getMyMapDetail(db, DEFAULT_USER, copied.id, DEFAULT_CONTEXT, { personalPlaceNotes, noteImages });
    assert.equal(copyDetail.places[0].rows[0].notes.items[0].text, 'Private personal-place note');
    assert.equal(copyDetail.places[0].rows[0].notes.images[0].assetId, photo.assetId);
});
test('personal-note storage failure leaves image galleries available and disables false empty-note saves', async () => {
    const db = createFakeDb({ maps: [createMap()], personalPlaces: [createPersonalPlace()], personalPlaceLinks: [createPersonalPlaceLink()] });
    const bucket = new MapMediaBucket(), noteImages = createMapNoteImageRepository(bucket, 7);
    const photo = await createPrivateMapMediaRepository(bucket, 7).saveAsset(png(), 'image/png');
    await noteImages.replace(3, 'personal:4', { revision: 0, images: [{ assetId: photo.assetId, isShared: false }] });
    const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT, {
        noteImages, personalPlaceNotes: { read: async () => { throw new Error('Storage down'); } },
    });
    assert.equal(detail.places[0].rows[0].notes.unavailable, true);
    assert.equal(detail.places[0].rows[0].notes.images[0].assetId, photo.assetId);
});
test('failed personal-note duplication rolls back only the new private map', async () => {
    const db = createFakeDb({ maps: [createMap()], personalPlaces: [createPersonalPlace()], personalPlaceLinks: [createPersonalPlaceLink()] });
    const personalPlaceNotes = createPersonalPlaceMapNotesRepository(new MapMediaBucket(), 7);
    await personalPlaceNotes.replace(3, 4, { revision: 0, notes: [{ text: 'Source stays safe' }] });
    await assert.rejects(duplicateMyMap(db, DEFAULT_USER, 3, { personalPlaceNotes: {
        read: personalPlaceNotes.read, copy: async () => { throw new Error('Copy storage down'); },
    } }), /Copy storage down/);
    assert.deepEqual(db.state.maps.map(map => map.id), [3]);
    assert.equal((await personalPlaceNotes.read(3)).document.entries[0].items[0].text, 'Source stays safe');
});

test('listMyMaps returns user maps with asset counts', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset()],
    });

    const maps = await listMyMaps(db, DEFAULT_USER);

    assert.equal(maps.length, 1);
    assert.equal(maps[0].name, 'Community planning');
    assert.equal(maps[0].assetCount, 1);
});

test('non-guest authenticated users can access My Maps', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset()],
    });

    const maps = await listMyMaps(db, PARTNER_USER);

    assert.equal(maps.length, 1);
    assert.equal(maps[0].assetCount, 1);
});

test('createMyMap creates a named map and can seed it from saved assets', async () => {
    const db = createFakeDb({
        favorites: [createFavorite()],
    });

    const created = await createMyMap(db, DEFAULT_USER, {
        name: 'Weekend support',
        assets: [{ resourceType: 'hard', resourceId: 29 }],
    }, DEFAULT_CONTEXT);

    assert.equal(created.name, 'Weekend support');
    assert.equal(created.assetCount, 1);
    assert.equal(db.state.maps.length, 1);
    assert.equal(db.state.mapAssets.length, 1);
    assert.equal(db.state.mapAssets[0].snapshot.name, 'Saved centre snapshot');
});

test('duplicateMyMap creates a private owner copy with independent map child rows', async () => {
    const sourceStudioDocument = createMapStudioDocument({
        viewId: 'view-default',
        viewName: 'Partner overview',
        mapStyle: 'gray',
        detailMode: 'auto',
    });
    const db = createFakeDb({
        maps: [createMap({
            description: 'Planning around Teck Whye.',
            isShared: true,
            shareToken: 'live-token',
            shareIncludesHandoffNotes: true,
            shareUpdatedAt: new Date('2026-03-14T10:20:00.000Z'),
            categoryOrder: ['home care', 'active ageing centre'],
        })],
        mapAssets: [createMapAsset({
            shortDescriptor: 'Use the side entrance.',
            shortDescriptorTextColor: '#0F766E',
            shortDescriptorHighlightColor: '#FEF3C7',
            privateNote: 'Internal reminder.',
            handoffNote: 'Bring referral letter.',
            notesUpdatedAt: new Date('2026-03-14T10:30:00.000Z'),
        })],
        mapAssetNotes: [
            {
                id: 20,
                mapAssetId: 9,
                noteText: 'Bring referral letter.',
                isShared: true,
                sortOrder: 0,
                createdAt: new Date('2026-03-14T10:31:00.000Z'),
                updatedAt: new Date('2026-03-14T10:31:00.000Z'),
            },
            {
                id: 21,
                mapAssetId: 9,
                noteText: 'Internal reminder.',
                isShared: false,
                sortOrder: 1,
                createdAt: new Date('2026-03-14T10:32:00.000Z'),
                updatedAt: new Date('2026-03-14T10:32:00.000Z'),
            },
        ],
        mapAssetShortDescriptors: [{
            id: 30,
            mapAssetId: 9,
            descriptorText: 'Use the side entrance.',
            textColor: '#0F766E',
            highlightColor: '#FEF3C7',
            sortOrder: 0,
            createdAt: new Date('2026-03-14T10:33:00.000Z'),
            updatedAt: new Date('2026-03-14T10:33:00.000Z'),
        }],
        personalPlaces: [createPersonalPlace()],
        personalPlaceCategories: [createPersonalPlaceCategoryFixture()],
        personalPlaceLinks: [createPersonalPlaceLink({
            shortDescriptors: [{
                text: 'Meet beside the sheltered entrance.',
                textColor: '#1D4ED8',
                highlightColor: '#DBEAFE',
                sortOrder: 0,
            }],
        })],
        printAnnotationDocuments: [{
            mapId: 3,
            schemaVersion: 1,
            annotations: [{
                id: 'annotation_pin_1',
                type: 'pin',
                points: [[1.381, 103.741]],
                text: 'Meet here',
                resourceLinks: [{ type: 'hard', id: 29 }, { type: 'personal_place', id: 5 }],
                resourceBehaviour: 'highlight',
                style: {
                    color: '#0F766E',
                    fillColor: '#14B8A6',
                    fillOpacity: 0.14,
                    weight: 3,
                    dashed: false,
                    textColor: '#0F172A',
                    fontSize: 14,
                },
            }, {
                id: 'annotation_image_1',
                type: 'image',
                points: [[1.38, 103.74], [1.382, 103.742]],
                image: { assetId: 'a'.repeat(64), width: 100, height: 80, alt: 'Private meeting plan' },
                isShared: false,
                resourceLinks: [{ type: 'personal_place', id: 5 }],
                resourceBehaviour: 'appear',
            }],
            revision: 4,
            createdAt: new Date('2026-03-14T10:34:00.000Z'),
            updatedAt: new Date('2026-03-14T10:34:00.000Z'),
        }],
        studioDocuments: [{
            mapId: 3,
            schemaVersion: sourceStudioDocument.schemaVersion,
            document: {
                schemaVersion: sourceStudioDocument.schemaVersion,
                defaultViewId: sourceStudioDocument.defaultViewId,
                views: sourceStudioDocument.views,
            },
            revision: 4,
            createdAt: new Date('2026-03-14T10:34:30.000Z'),
            updatedAt: new Date('2026-03-14T10:34:30.000Z'),
        }],
        shareSnapshots: [{
            id: 40,
            mapId: 3,
            shareToken: 'live-token',
            snapshot: { name: 'Published copy' },
            createdAt: new Date('2026-03-14T10:35:00.000Z'),
            updatedAt: new Date('2026-03-14T10:35:00.000Z'),
        }],
    });

    const copied = await duplicateMyMap(db, DEFAULT_USER, 3);
    const sourceAsset = db.state.mapAssets.find((asset) => asset.mapId === 3);
    const copiedAsset = db.state.mapAssets.find((asset) => asset.mapId === copied.id);
    const copiedNotes = db.state.mapAssetNotes
        .filter((note) => note.mapAssetId === copiedAsset.id)
        .sort((left, right) => left.sortOrder - right.sortOrder);
    const copiedDescriptors = db.state.mapAssetShortDescriptors
        .filter((descriptor) => descriptor.mapAssetId === copiedAsset.id);
    const copiedLinks = db.state.personalPlaceLinks.filter((link) => link.mapId === copied.id);
    const copiedAnnotationDocument = db.state.printAnnotationDocuments
        .find((document) => document.mapId === copied.id);
    const sourceStudioRow = db.state.studioDocuments.find((document) => document.mapId === 3);
    const copiedStudioRow = db.state.studioDocuments.find((document) => document.mapId === copied.id);

    assert.equal(copied.name, 'Copy of Community planning');
    assert.equal(copied.description, 'Planning around Teck Whye.');
    assert.equal(copied.isShared, false);
    assert.equal(copied.shareToken, null);
    assert.equal(copied.sharePath, null);
    assert.equal(copied.assetCount, 2);
    assert.equal(copied.savedResourceCount, 1);
    assert.equal(copied.personalPlaceCount, 1);
    assert.equal(db.state.maps.length, 2);
    assert.deepEqual(db.state.maps.find((map) => map.id === copied.id).categoryOrder, [
        'home care',
        'active ageing centre',
    ]);
    assert.equal(copiedAsset.resourceType, 'hard');
    assert.equal(copiedAsset.resourceId, 29);
    assert.equal(copiedAsset.shortDescriptor, 'Use the side entrance.');
    assert.notEqual(copiedAsset.id, sourceAsset.id);
    copiedAsset.snapshot.name = 'Changed copied snapshot';
    assert.equal(sourceAsset.snapshot.name, 'Saved centre snapshot');
    assert.deepEqual(
        copiedNotes.map((note) => ({ text: note.noteText, isShared: note.isShared, sortOrder: note.sortOrder })),
        [
            { text: 'Bring referral letter.', isShared: true, sortOrder: 0 },
            { text: 'Internal reminder.', isShared: false, sortOrder: 1 },
        ],
    );
    assert.deepEqual(
        copiedDescriptors.map((descriptor) => ({
            text: descriptor.descriptorText,
            textColor: descriptor.textColor,
            highlightColor: descriptor.highlightColor,
        })),
        [{
            text: 'Use the side entrance.',
            textColor: '#0F766E',
            highlightColor: '#FEF3C7',
        }],
    );
    assert.equal(copiedLinks.length, 1);
    assert.equal(copiedLinks[0].personalPlaceId, 5);
    assert.deepEqual(copiedLinks[0].shortDescriptors, [{
        text: 'Meet beside the sheltered entrance.',
        textColor: '#1D4ED8',
        highlightColor: '#DBEAFE',
        sortOrder: 0,
    }]);
    assert.equal(db.state.personalPlaces.length, 1);
    assert.deepEqual(copiedAnnotationDocument.annotations[0].points, [[1.381, 103.741]]);
    assert.deepEqual(copiedAnnotationDocument.annotations[0].resourceLinks, [
        { type: 'hard', id: 29 }, { type: 'personal_place', id: 5 },
    ]);
    assert.equal(copiedAnnotationDocument.annotations[1].image.assetId, 'a'.repeat(64));
    assert.deepEqual(copiedAnnotationDocument.annotations[1].resourceLinks, [{ type: 'personal_place', id: 5 }]);
    assert.equal(copiedAnnotationDocument.annotations[1].resourceBehaviour, 'appear');
    copiedAnnotationDocument.annotations[1].image.alt = 'Edited private copy';
    assert.equal(db.state.printAnnotationDocuments.find((document) => document.mapId === 3).annotations[1].image.alt, 'Private meeting plan');
    assert.equal(copiedAnnotationDocument.revision, 1);
    assert.equal(copiedStudioRow.revision, 1);
    assert.equal(copiedStudioRow.document.views[0].name, 'Partner overview');
    copiedStudioRow.document.views[0].name = 'Changed copy view';
    assert.equal(sourceStudioRow.document.views[0].name, 'Partner overview');
    assert.equal(db.state.shareSnapshots.length, 1);
    assert.equal(db.state.shareSnapshots[0].mapId, 3);
});

test('duplicateMyMap creates a unique private copy name', async () => {
    const db = createFakeDb({
        maps: [
            createMap({ id: 3, name: 'Community planning' }),
            createMap({ id: 4, name: 'Copy of Community planning' }),
            createMap({ id: 5, name: 'Copy of Community planning (2)' }),
        ],
    });

    const copied = await duplicateMyMap(db, DEFAULT_USER, 3);

    assert.equal(copied.name, 'Copy of Community planning (3)');
});

test('duplicateMyMap rejects guests and maps not owned by the user', async () => {
    const db = createFakeDb({
        maps: [createMap()],
    });
    const foreignDb = createFakeDb({
        maps: [createMap()],
        denyOwnedMaps: true,
    });

    await assert.rejects(
        () => duplicateMyMap(db, { id: 11, role: 'guest' }, 3),
        (err) => {
            assert.equal(err.status, 403);
            return true;
        },
    );
    await assert.rejects(
        () => duplicateMyMap(foreignDb, { id: 99, role: 'standard' }, 3),
        (err) => {
            assert.equal(err.status, 404);
            return true;
        },
    );
});

test('duplicateMyMap rejects invalid stored Studio state before creating the copy', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        studioDocuments: [{
            mapId: 3,
            schemaVersion: 2,
            document: { schemaVersion: 2, views: [] },
            revision: 1,
        }],
    });

    await assert.rejects(
        () => duplicateMyMap(db, DEFAULT_USER, 3),
        (error) => error.status === 500,
    );
    assert.equal(db.state.maps.length, 1);
    assert.equal(db.state.studioDocuments.length, 1);
});

test('getMyMapDetail falls back to snapshot data for unavailable assets', async () => {
    const db = createFakeDb({
        maps: [createMap({ categoryOrder: ['home care', 'active ageing centre'] })],
        mapAssets: [createMapAsset()],
        hardAsset: null,
    });

    const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);

    assert.equal(detail.name, 'Community planning');
    assert.deepEqual(detail.categoryOrder, ['home care', 'active ageing centre']);
    assert.equal(detail.summary.resourceCount, 1);
    assert.equal(detail.assets[0].status, 'unavailable');
    assert.equal(detail.places[0].rows[0].name, 'Saved centre snapshot');
});

test('personal places can be created and appear only in owner directory shape', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset()],
        hardAsset: null,
    });

    const created = await createMyMapPersonalPlace(db, DEFAULT_USER, 3, {
        name: 'Useful coffee shop',
        categoryLabel: 'Shop',
        logoUrl: 'https://res.cloudinary.com/example/useful-coffee-shop.png',
        address: '21 Choa Chu Kang Avenue 4 Singapore 689812',
        postalCode: '689812',
        lat: 1.3851,
        lng: 103.7449,
        shortDescription: 'Good rest stop after appointments.',
    });
    const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
    const personalRow = detail.places.flatMap((place) => place.rows).find((row) => row.resourceType === 'personal_place');

    assert.equal(created.mapId, 3);
    assert.equal(created.name, 'Useful coffee shop');
    assert.equal(detail.summary.resourceCount, 2);
    assert.equal(detail.summary.savedResourceCount, 1);
    assert.equal(detail.summary.personalPlaceCount, 1);
    assert.equal(detail.assets.length, 1);
    assert.equal(detail.personalPlaces.length, 1);
    assert.equal(personalRow.name, 'Useful coffee shop');
    assert.equal(personalRow.logoUrl, 'https://res.cloudinary.com/example/useful-coffee-shop.png');
    assert.equal(personalRow.descriptor, 'Good rest stop after appointments.');
    assert.equal(personalRow.saveEligible, false);
    assert.equal(detail.pins.some((pin) => pin.placeKey === 'personal-place-1'), true);
});

test('uncategorized legacy personal places keep a category badge icon', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        personalPlaces: [createPersonalPlace({
            categoryId: null,
            legacyCategoryLabel: null,
        })],
        personalPlaceLinks: [createPersonalPlaceLink()],
    });

    const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
    const personalRow = detail.places
        .flatMap((place) => place.rows)
        .find((row) => row.resourceType === 'personal_place');

    assert.equal(personalRow.subCategory, 'Personal place');
    assert.equal(personalRow.categoryIconKey, 'map-pin');
    assert.equal(personalRow.categoryColor, '#64748b');
});

test('personal places can be updated and deleted on owned maps', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        personalPlaces: [createPersonalPlace()],
        personalPlaceCategories: [createPersonalPlaceCategoryFixture()],
        personalPlaceLinks: [createPersonalPlaceLink()],
    });

    const updated = await updateMyMapPersonalPlace(db, DEFAULT_USER, 3, 5, {
        name: 'Updated pickup point',
        categoryId: 2,
        logoUrl: 'https://res.cloudinary.com/example/updated-pickup-point.png',
        address: '10 Choa Chu Kang Avenue 4 Singapore 689810',
        postalCode: '689810',
        lat: 1.3862,
        lng: 103.7452,
        shortDescription: 'Better shelter.',
    });
    const deleted = await deleteMyMapPersonalPlace(db, DEFAULT_USER, 3, 5);

    assert.equal(updated.name, 'Updated pickup point');
    assert.equal(updated.logoUrl, 'https://res.cloudinary.com/example/updated-pickup-point.png');
    assert.equal(updated.categoryLabel, 'Shop');
    assert.equal(deleted.success, true);
    assert.equal(db.state.personalPlaces.length, 1);
    assert.equal(db.state.personalPlaceLinks.length, 0);
});

test('personal place mutations reject guests and maps not owned by the user', async () => {
    const guestDb = createFakeDb({
        maps: [createMap()],
    });
    const foreignDb = createFakeDb({
        maps: [createMap()],
        denyOwnedMaps: true,
    });
    const body = {
        name: 'Useful shop',
        lat: 1.3851,
        lng: 103.7449,
    };

    await assert.rejects(
        () => createMyMapPersonalPlace(guestDb, { id: 11, role: 'guest' }, 3, body),
        (err) => {
            assert.equal(err.status, 403);
            return true;
        }
    );
    await assert.rejects(
        () => createMyMapPersonalPlace(foreignDb, { id: 99, role: 'standard' }, 3, body),
        (err) => {
            assert.equal(err.status, 404);
            return true;
        }
    );
});

test('personal places can be reused across more than one owned map', async () => {
    const db = createFakeDb({
        maps: [
            createMap({ id: 3, name: 'Appointments' }),
            createMap({ id: 4, name: 'Errands' }),
        ],
        personalPlaces: [createPersonalPlace()],
        personalPlaceCategories: [createPersonalPlaceCategoryFixture()],
        personalPlaceLinks: [createPersonalPlaceLink({ mapId: 3 })],
    });

    const attached = await attachPersonalPlaceToMap(db, DEFAULT_USER, 4, 5);
    const places = await listPersonalPlaces(db, DEFAULT_USER);

    assert.equal(attached.attached, true);
    assert.deepEqual(places[0].mapIds.sort(), [3, 4]);
    assert.equal(db.state.personalPlaces.length, 1);
    assert.equal(db.state.personalPlaceLinks.length, 2);
});

test('detaching a migrated personal place removes its legacy map row without deleting the reusable place', async () => {
    const db = createFakeDb({
        maps: [
            createMap({ id: 3, name: 'Appointments' }),
            createMap({ id: 4, name: 'Errands' }),
        ],
        personalPlaces: [createPersonalPlace({ legacyMapPersonalPlaceId: 41 })],
        personalPlaceCategories: [createPersonalPlaceCategoryFixture()],
        personalPlaceLinks: [
            createPersonalPlaceLink({ id: 4, mapId: 3 }),
            createPersonalPlaceLink({ id: 5, mapId: 4 }),
        ],
        legacyPersonalPlaces: [{
            id: 41,
            mapId: 3,
            name: 'Useful coffee shop',
        }],
    });

    const deleted = await deleteMyMapPersonalPlace(db, DEFAULT_USER, 3, 5);

    assert.equal(deleted.success, true);
    assert.equal(db.state.personalPlaces.length, 1);
    assert.equal(db.state.legacyPersonalPlaces.length, 0);
    assert.deepEqual(db.state.personalPlaceLinks.map((link) => link.mapId), [4]);
});

test('custom category icon and colour update the shared library record', async () => {
    const db = createFakeDb();
    const created = await createPersonalPlaceCategory(db, DEFAULT_USER, {
        name: 'Pharmacy',
        iconKey: 'shopping-bag',
        iconUrl: 'https://res.cloudinary.com/example/pharmacy.png',
        color: '#BE123C',
    });
    const updated = await updatePersonalPlaceCategory(db, DEFAULT_USER, created.id, {
        name: 'Medication',
        iconKey: 'package-check',
        iconUrl: 'https://res.cloudinary.com/example/medication.png',
        color: '#2563EB',
    });

    assert.equal(updated.name, 'Medication');
    assert.equal(updated.iconKey, 'package-check');
    assert.equal(updated.iconUrl, 'https://res.cloudinary.com/example/medication.png');
    assert.equal(updated.color, '#2563EB');
});

test('map owners can add a short descriptor without changing the source resource', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset()],
        hardAsset: null,
    });

    const updated = await updateMyMapAssetShortDescriptor(db, DEFAULT_USER, 3, {
        resourceType: 'hard',
        resourceId: 29,
        shortDescriptor: 'Use the side entrance after 6 pm.',
        shortDescriptorTextColor: '#0f766e',
        shortDescriptorHighlightColor: '#fef3c7',
    });
    const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);

    assert.equal(updated.shortDescriptor, 'Use the side entrance after 6 pm.');
    assert.equal(updated.shortDescriptorTextColor, '#0F766E');
    assert.equal(updated.shortDescriptorHighlightColor, '#FEF3C7');
    assert.equal(detail.assets[0].shortDescriptor, 'Use the side entrance after 6 pm.');
    assert.equal(detail.assets[0].shortDescriptorTextColor, '#0F766E');
    assert.equal(detail.assets[0].shortDescriptorHighlightColor, '#FEF3C7');
    assert.equal(detail.places[0].rows[0].mapShortDescriptor, 'Use the side entrance after 6 pm.');
    assert.equal(detail.places[0].rows[0].mapShortDescriptorTextColor, '#0F766E');
    assert.equal(detail.places[0].rows[0].mapShortDescriptorHighlightColor, '#FEF3C7');
    assert.equal(detail.places[0].rows[0].descriptor, null);
});

test('map owners can keep multiple independently styled short descriptions in order', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset()],
        hardAsset: null,
    });

    const updated = await updateMyMapAssetShortDescriptor(db, DEFAULT_USER, 3, {
        resourceType: 'hard',
        resourceId: 29,
        shortDescriptors: [
            {
                text: 'Use the side entrance after 6 pm.',
                textColor: '#0f766e',
                highlightColor: '#fef3c7',
            },
            {
                text: 'Registration is on level two.',
                textColor: '#1d4ed8',
                highlightColor: '#dbeafe',
            },
        ],
    });
    const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);

    assert.deepEqual(
        updated.shortDescriptors.map(({ text, textColor, highlightColor, sortOrder }) => ({
            text,
            textColor,
            highlightColor,
            sortOrder,
        })),
        [
            {
                text: 'Use the side entrance after 6 pm.',
                textColor: '#0F766E',
                highlightColor: '#FEF3C7',
                sortOrder: 0,
            },
            {
                text: 'Registration is on level two.',
                textColor: '#1D4ED8',
                highlightColor: '#DBEAFE',
                sortOrder: 1,
            },
        ],
    );
    assert.equal(detail.assets[0].shortDescriptors.length, 2);
    assert.equal(detail.places[0].rows[0].mapShortDescriptors.length, 2);
    assert.equal(detail.places[0].rows[0].mapShortDescriptors[1].text, 'Registration is on level two.');
});

test('personal place short descriptions use the general editor data without changing other maps', async () => {
    const db = createFakeDb({
        maps: [createMap({ id: 3 }), createMap({ id: 4 })],
        personalPlaces: [createPersonalPlace({ shortDescription: 'Legacy library description.' })],
        personalPlaceCategories: [createPersonalPlaceCategoryFixture()],
        personalPlaceLinks: [
            createPersonalPlaceLink({ id: 4, mapId: 3, shortDescriptors: [] }),
            createPersonalPlaceLink({ id: 5, mapId: 4, shortDescriptors: [] }),
        ],
    });

    const updated = await updateMyMapPersonalPlaceShortDescriptor(db, DEFAULT_USER, 3, 5, {
        shortDescriptors: [{
            text: 'Meet beside the sheltered entrance.',
            textColor: '#1d4ed8',
            highlightColor: '#dbeafe',
        }],
    });
    const firstMap = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
    const secondMap = await getMyMapDetail(db, DEFAULT_USER, 4, DEFAULT_CONTEXT);
    const firstRow = firstMap.places.flatMap((place) => place.rows)
        .find((row) => row.resourceType === 'personal_place');
    const secondRow = secondMap.places.flatMap((place) => place.rows)
        .find((row) => row.resourceType === 'personal_place');

    assert.equal(updated.shortDescriptor, 'Meet beside the sheltered entrance.');
    assert.equal(updated.shortDescriptorTextColor, '#1D4ED8');
    assert.equal(updated.shortDescriptorHighlightColor, '#DBEAFE');
    assert.equal(firstRow.mapShortDescriptor, 'Meet beside the sheltered entrance.');
    assert.equal(firstRow.mapShortDescriptors.length, 1);
    assert.equal(secondRow.mapShortDescriptor, null);
    assert.equal(db.state.personalPlaces[0].shortDescription, 'Legacy library description.');
});

test('map descriptor updates preserve existing colours when an older client omits style fields', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset({
            shortDescriptor: 'Original context.',
            shortDescriptorTextColor: '#1D4ED8',
            shortDescriptorHighlightColor: '#DBEAFE',
        })],
        hardAsset: null,
    });

    const updated = await updateMyMapAssetShortDescriptor(db, DEFAULT_USER, 3, {
        resourceType: 'hard',
        resourceId: 29,
        shortDescriptor: 'Updated context.',
    });

    assert.equal(updated.shortDescriptor, 'Updated context.');
    assert.equal(updated.shortDescriptorTextColor, '#1D4ED8');
    assert.equal(updated.shortDescriptorHighlightColor, '#DBEAFE');
});

test('starter personal place categories remain unique when first loads race', async () => {
    const db = createFakeDb();

    const [firstLoad, secondLoad] = await Promise.all([
        ensureDefaultPersonalPlaceCategories(db, DEFAULT_USER.id),
        ensureDefaultPersonalPlaceCategories(db, DEFAULT_USER.id),
    ]);

    assert.equal(firstLoad.length, 6);
    assert.equal(secondLoad.length, 6);
    assert.equal(db.state.personalPlaceCategories.length, 6);
    assert.equal(
        new Set(db.state.personalPlaceCategories.map((category) => category.normalizedName)).size,
        6
    );
});

test('deleting a library place removes all map links but not the maps', async () => {
    const db = createFakeDb({
        maps: [createMap({ id: 3 }), createMap({ id: 4 })],
        personalPlaces: [createPersonalPlace()],
        personalPlaceCategories: [createPersonalPlaceCategoryFixture()],
        personalPlaceLinks: [
            createPersonalPlaceLink({ id: 4, mapId: 3 }),
            createPersonalPlaceLink({ id: 6, mapId: 4 }),
        ],
        printAnnotationDocuments: [3, 4].map((mapId) => ({
            mapId,
            schemaVersion: 1,
            annotations: [{
                id: `private_shape_${mapId}`,
                type: 'pin',
                points: [[1.381, 103.741]],
                text: 'Keep this annotation after removal',
                resourceLinks: [{ type: 'personal_place', id: 5 }],
                resourceBehaviour: 'pulse',
            }],
            revision: 2,
        })),
    });

    const result = await deletePersonalPlace(db, DEFAULT_USER, 5);

    assert.deepEqual(result.removedFromMapIds.sort(), [3, 4]);
    assert.equal(db.state.personalPlaces.length, 0);
    assert.equal(db.state.personalPlaceLinks.length, 0);
    assert.equal(db.state.maps.length, 2);
    for (const document of db.state.printAnnotationDocuments) {
        assert.equal(document.revision, 3);
        assert.equal(document.annotations[0].text, 'Keep this annotation after removal');
        assert.deepEqual(document.annotations[0].points, [[1.381, 103.741]]);
        assert.equal(Object.hasOwn(document.annotations[0], 'resourceLinks'), false);
        assert.equal(Object.hasOwn(document.annotations[0], 'resourceBehaviour'), false);
    }
});

test('updateMyMapAssetNotes stores multiple simple notes with per-note sharing', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset()],
        hardAsset: null,
    });

    const updated = await updateMyMapAssetNotes(db, DEFAULT_USER, 3, {
        resourceType: 'hard',
        resourceId: 29,
        notes: [
            { text: 'Call before visiting.', isShared: true },
            { text: 'Internal planning reminder.', isShared: false },
        ],
    });
    const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);

    assert.deepEqual(
        updated.notes.items.map((note) => ({ text: note.text, isShared: note.isShared })),
        [
            { text: 'Call before visiting.', isShared: true },
            { text: 'Internal planning reminder.', isShared: false },
        ],
    );
    assert.deepEqual(
        detail.places[0].rows[0].notes.items.map((note) => ({ text: note.text, isShared: note.isShared })),
        [
            { text: 'Call before visiting.', isShared: true },
            { text: 'Internal planning reminder.', isShared: false },
        ],
    );
    assert.deepEqual(
        detail.assets[0].notes.items.map((note) => ({ text: note.text, isShared: note.isShared })),
        [
            { text: 'Call before visiting.', isShared: true },
            { text: 'Internal planning reminder.', isShared: false },
        ],
    );
});

test('renameMyMap updates description when provided', async () => {
    const db = createFakeDb({
        maps: [createMap()],
    });

    const updated = await renameMyMap(db, DEFAULT_USER, 3, {
        name: 'Community planning',
        description: 'Curated support options around Teck Whye.',
    });

    assert.equal(updated.description, 'Curated support options around Teck Whye.');
});

test('updateMyMapCategoryOrder persists only normalized category keys for the owner', async () => {
    const db = createFakeDb({ maps: [createMap()] });

    const result = await updateMyMapCategoryOrder(db, DEFAULT_USER, 3, {
        categoryOrder: [
            ' Home care ',
            'ACTIVE AGEING CENTRE',
            'home care',
        ],
    });

    assert.deepEqual(result.categoryOrder, [
        'home care',
        'active ageing centre',
    ]);
    assert.deepEqual(db.state.maps[0].categoryOrder, result.categoryOrder);
    assert.ok(db.state.maps[0].updatedAt instanceof Date);
});

test('updateMyMapCategoryOrder keeps owner authorization intact', async () => {
    const db = createFakeDb({ maps: [createMap()] });

    await assert.rejects(
        () => updateMyMapCategoryOrder(db, { id: 9, role: 'guest' }, 3, {
            categoryOrder: ['home care'],
        }),
        (error) => error.status === 403,
    );
});

test('updateMyMapEmbedSettings enables a published map for normalized approved origins', async () => {
    const db = createFakeDb({
        maps: [createMap({ isShared: true, shareToken: 'live-token' })],
        shareSnapshots: [{
            mapId: 3,
            shareToken: 'live-token',
            snapshot: { name: 'Published map' },
        }],
    });

    const updated = await updateMyMapEmbedSettings(db, DEFAULT_USER, 3, {
        enabled: true,
        allowedOrigins: [
            'https://WWW.Example.org.sg/',
            'https://www.example.org.sg',
            'https://staging.example.org.sg',
        ],
    });

    assert.equal(updated.embedEnabled, true);
    assert.deepEqual(updated.embedAllowedOrigins, [
        'https://www.example.org.sg',
        'https://staging.example.org.sg',
    ]);
    assert.equal(updated.embedPath, '/embed/maps/live-token');
});

test('updateMyMapEmbedSettings requires a published map and an approved origin', async () => {
    const privateDb = createFakeDb({ maps: [createMap()] });
    await assert.rejects(
        () => updateMyMapEmbedSettings(privateDb, DEFAULT_USER, 3, {
            enabled: true,
            allowedOrigins: ['https://www.example.org.sg'],
        }),
        (error) => error.status === 409,
    );

    const sharedDb = createFakeDb({
        maps: [createMap({ isShared: true, shareToken: 'live-token' })],
    });
    await assert.rejects(
        () => updateMyMapEmbedSettings(sharedDb, DEFAULT_USER, 3, {
            enabled: true,
            allowedOrigins: [],
        }),
        (error) => error.status === 400,
    );

    await assert.rejects(
        () => updateMyMapEmbedSettings(sharedDb, DEFAULT_USER, 3, {
            enabled: true,
            allowedOrigins: ['https://www.example.org.sg'],
        }),
        (error) => error.status === 409 && /Update the shared link/.test(error.message),
    );
});

test('updateMyMapEmbedSettings preserves owner authorization', async () => {
    const db = createFakeDb({
        maps: [createMap({ isShared: true, shareToken: 'live-token' })],
    });

    await assert.rejects(
        () => updateMyMapEmbedSettings(db, { id: 9, role: 'guest' }, 3, {
            enabled: true,
            allowedOrigins: ['https://www.example.org.sg'],
        }),
        (error) => error.status === 403,
    );
});

test('publishMyMap enables a reusable share link', async () => {
    const db = createFakeDb({
        maps: [createMap({ categoryOrder: ['home care', 'active ageing centre'] })],
        mapAssets: [createMapAsset()],
        hardAsset: createHardAsset({
            website: 'care.example.org',
            phone: '+65 6000 1234',
            socialLinks: {
                facebook: 'https://facebook.com/care-example',
                instagram: 'javascript:alert(1)',
                linkedin: 'https://example.org/not-linkedin',
            },
        }),
    });

    const published = await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);

    assert.equal(published.isShared, true);
    assert.equal(published.shareIncludesHandoffNotes, false);
    assert.equal(typeof published.shareToken, 'string');
    assert.match(published.sharePath, /^\/shared\/maps\//);
    assert.deepEqual(db.state.shareSnapshots[0].snapshot.categoryOrder, [
        'home care',
        'active ageing centre',
    ]);
    assert.deepEqual(db.state.shareSnapshots[0].snapshot.embeddedAnnotations, []);
    assert.deepEqual(db.state.shareSnapshots[0].snapshot.embeddedResourceContacts, {
        'hard:29': {
            website: 'https://care.example.org/',
            contactPhone: '+65 6000 1234',
            socialLinks: {
                facebook: 'https://facebook.com/care-example',
            },
        },
    });
    assert.deepEqual(db.state.shareSnapshots[0].snapshot.embeddedPresentation, {
        version: 1,
        mapStyle: 'default',
        detailMode: 'auto',
        pinStyle: 'category-bubble',
        pinSize: 'standard',
        pinsVisible: true,
        annotationsVisible: true,
    });
    assert.equal(db.state.shareSnapshots[0].snapshot.places[0].rows[0].website, undefined);
    assert.equal(db.state.shareSnapshots[0].snapshot.places[0].rows[0].socialLinks, undefined);
});

test('invalid regional publish intent writes neither refreshed assets nor share state', async () => {
    const db = createFakeDb({ maps: [createMap()], mapAssets: [createMapAsset()], hardAsset: createHardAsset() });
    const before = structuredClone(db.state);
    await assert.rejects(publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT, {
        embeddedView: { mode: 'regional-discovery', revision: -1 },
    }), { status: 400 });
    assert.deepEqual(db.state, before);
});

test('publishMyMap freezes only the selected saved view public presentation', async () => {
    const studioDocument = createMapStudioDocument({
        viewId: 'partner-view',
        viewName: 'Partner planning',
        mapStyle: 'gray',
        detailMode: 'live',
    });
    studioDocument.views[0].design.pins = {
        style: 'numbered',
        size: 'extra-large',
        categoryShapes: { 'active ageing centre': 'star' },
        categoryStyles: {},
        hiddenPlaceKeys: ['hard-29', 'owner-only-place'],
    };
    studioDocument.views[0].design.layers.resources = 'hide';
    studioDocument.views[0].design.layers.annotations = 'hide';
    studioDocument.views[0].design.layers.hiddenResourceLayerKeys = [
        'resource:carearound:category:active ageing centre',
    ];
    studioDocument.views[0].design.layers.hiddenAnnotationIds = ['private-annotation'];
    studioDocument.views[0].design.layout.mapSide = 'right';
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset()],
        hardAsset: createHardAsset(),
        studioDocuments: [{
            mapId: 3,
            schemaVersion: studioDocument.schemaVersion,
            document: {
                schemaVersion: studioDocument.schemaVersion,
                defaultViewId: studioDocument.defaultViewId,
                views: studioDocument.views,
            },
            revision: 5,
        }],
    });

    await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT, {
        studioViewId: 'partner-view',
        design: { ownerOnlyInjection: true },
    });

    const snapshot = db.state.shareSnapshots[0].snapshot;
    assert.deepEqual(snapshot.embeddedPresentation, {
        version: 1,
        mapStyle: 'gray',
        detailMode: 'live',
        pinStyle: 'numbered',
        pinSize: 'extra-large',
        pinsVisible: false,
        annotationsVisible: false,
    });
    assert.deepEqual(snapshot.embeddedResourceKeys, []);
    assert.deepEqual(snapshot.embeddedHiddenPinPlaceKeys, ['hard-29']);
    assert.deepEqual(snapshot.embeddedAnnotations, []);
    assert.equal(snapshot.studioViewId, undefined);
    assert.equal(snapshot.studioDocument, undefined);
    assert.equal(snapshot.embeddedPresentation.categoryShapes, undefined);
    assert.equal(snapshot.embeddedPresentation.numberedPinShapesByCategory, undefined);
    assert.equal(snapshot.design, undefined);
    assert.equal(JSON.stringify(snapshot).includes('private-annotation'), false);
    assert.equal(JSON.stringify(snapshot).includes('hiddenResourceLayerKeys'), false);
    assert.equal(JSON.stringify(snapshot).includes('owner-only-place'), false);
    assert.equal(JSON.stringify(snapshot).includes('mapSide'), false);
    assert.equal(JSON.stringify(snapshot).includes('ownerOnlyInjection'), false);

    const frozenPresentation = structuredClone(snapshot.embeddedPresentation);
    db.state.studioDocuments[0].document.views[0].design.basemap.style = 'default';
    db.state.studioDocuments[0].document.views[0].design.pins.style = 'category-icon';
    assert.deepEqual(snapshot.embeddedPresentation, frozenPresentation);
});

test('publishMyMap rejects an unsaved selected view before mutating share state', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset()],
        hardAsset: createHardAsset(),
    });

    await assert.rejects(
        () => publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT, {
            studioViewId: 'unsaved-view',
        }),
        (error) => error.status === 409 && /Save the selected Map Studio view/.test(error.message),
    );
    assert.equal(db.state.maps[0].isShared, false);
    assert.equal(db.state.maps[0].shareToken, null);
    assert.equal(db.state.shareSnapshots.length, 0);
});

test('publishMyMap freezes only annotations explicitly marked for sharing', async () => {
    const sharedAnnotation = {
        id: 'annotation_shared',
        type: 'pin',
        isShared: true,
        points: [[1.38123, 103.75001]],
        text: 'Public meeting point',
        style: {
            color: '#0F766E',
            fillColor: '#14B8A6',
            fillOpacity: 0.14,
            weight: 3,
            dashed: false,
            textColor: '#0F172A',
            fontSize: 14,
        },
    };
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset()],
        hardAsset: createHardAsset(),
        printAnnotationDocuments: [{
            id: 91,
            mapId: 3,
            schemaVersion: 1,
            revision: 2,
            annotations: [
                { ...sharedAnnotation, resourceLinks: [{ type: 'personal_place', id: 987654321 }], resourceBehaviour: 'pulse' },
                { ...sharedAnnotation, id: 'annotation_private', isShared: false, text: 'Private note' },
                { ...sharedAnnotation, id: 'private_image', type: 'image', points: [[1.3, 103.7], [1.31, 103.71]],
                    image: { assetId: 'a'.repeat(64), width: 1, height: 1, alt: 'Private image' } },
            ],
        }],
    });

    await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);

    const annotations = db.state.shareSnapshots[0].snapshot.embeddedAnnotations;
    assert.equal(annotations.length, 1);
    assert.equal(annotations[0].id, 'annotation_shared');
    assert.equal(Object.hasOwn(annotations[0], 'isShared'), false);
    const { isShared, ...original } = sharedAnnotation;
    void isShared;
    assert.deepEqual(annotations, [original]);
    assert.doesNotMatch(JSON.stringify(db.state.shareSnapshots[0].snapshot), /resourceLinks|resourceBehaviour|987654321|private_image|Private image/);
});

test('map-resource removal detaches annotation bindings while retaining image references and published snapshot', async () => {
    const annotation = { id: 'owner_image', type: 'image', points: [[1.3, 103.7], [1.31, 103.71]],
        image: { assetId: 'a'.repeat(64), width: 1, height: 1, alt: 'Private map photo' },
        resourceLinks: [{ type: 'hard', id: 29 }], resourceBehaviour: 'highlight' };
    const frozen = { frozen: 'previous-public-directory' };
    const db = createFakeDb({ maps: [createMap()], mapAssets: [createMapAsset()],
        shareSnapshots: [{ mapId: 3, snapshot: frozen }],
        printAnnotationDocuments: [{ mapId: 3, revision: 1, annotations: [annotation] }] });
    await removeAssetFromMyMap(db, DEFAULT_USER, 3, 'hard', 29);
    const retained = db.state.printAnnotationDocuments[0];
    assert.equal(retained.revision, 2);
    assert.deepEqual(retained.annotations[0].image, annotation.image);
    assert.equal(Object.hasOwn(retained.annotations[0], 'resourceLinks'), false);
    assert.equal(Object.hasOwn(retained.annotations[0], 'resourceBehaviour'), false);
    assert.deepEqual(db.state.shareSnapshots[0].snapshot, frozen);
});

test('publishMyMap snapshots only notes marked for sharing', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset()],
        hardAsset: createHardAsset(),
    });
    await updateMyMapAssetNotes(db, DEFAULT_USER, 3, {
        resourceType: 'hard',
        resourceId: 29,
        notes: [
            { text: 'Bring referral letter.', isShared: true },
            { text: 'Internal planning reminder.', isShared: false },
        ],
    });

    const published = await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);

    assert.equal(published.isShared, true);
    assert.equal(published.shareIncludesHandoffNotes, false);
    assert.equal(db.state.shareSnapshots.length, 1);
    assert.deepEqual(
        db.state.shareSnapshots[0].snapshot.assets[0].notes.items.map((note) => note.text),
        ['Bring referral letter.'],
    );
});

test('publishMyMap excludes owner personal places from shared snapshots', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset()],
        personalPlaces: [createPersonalPlace()],
        personalPlaceCategories: [createPersonalPlaceCategoryFixture()],
        personalPlaceLinks: [createPersonalPlaceLink()],
        hardAsset: createHardAsset(),
    });

    await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);

    assert.equal(db.state.shareSnapshots.length, 1);
    const snapshot = db.state.shareSnapshots[0].snapshot;
    assert.equal(snapshot.summary.personalPlaceCount, 0);
    assert.equal(snapshot.personalPlaces.length, 0);
    assert.equal(
        snapshot.places.flatMap((place) => place.rows).some((row) => row.resourceType === 'personal_place'),
        false,
    );
});

test('publishMyMap excludes owner-only resource short descriptors', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset({
            shortDescriptor: 'Private map context.',
            shortDescriptorTextColor: '#1D4ED8',
            shortDescriptorHighlightColor: '#DBEAFE',
        })],
        hardAsset: createHardAsset(),
    });

    await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);

    const snapshot = db.state.shareSnapshots[0].snapshot;
    assert.equal(snapshot.assets[0].shortDescriptor, undefined);
    assert.equal(snapshot.assets[0].shortDescriptorTextColor, undefined);
    assert.equal(snapshot.assets[0].shortDescriptorHighlightColor, undefined);
    assert.equal(snapshot.assets[0].shortDescriptors, undefined);
    assert.equal(snapshot.places[0].rows[0].mapShortDescriptor, null);
    assert.equal(snapshot.places[0].rows[0].mapShortDescriptorTextColor, null);
    assert.equal(snapshot.places[0].rows[0].mapShortDescriptorHighlightColor, null);
    assert.deepEqual(snapshot.places[0].rows[0].mapShortDescriptors, []);
});

test('unpublishMyMap clears the active share token and disables embedding', async () => {
    const db = createFakeDb({
        maps: [createMap({
            isShared: true,
            shareToken: 'live-token',
            embedEnabled: true,
            embedAllowedOrigins: ['https://www.example.org.sg'],
        })],
        mapAssets: [createMapAsset()],
    });

    const unpublished = await unpublishMyMap(db, DEFAULT_USER, 3);

    assert.equal(unpublished.isShared, false);
    assert.equal(unpublished.shareToken, null);
    assert.equal(unpublished.embedEnabled, false);
    assert.deepEqual(unpublished.embedAllowedOrigins, ['https://www.example.org.sg']);
});

test('republishMyMap generates a fresh token after a map is unpublished', async () => {
    const db = createFakeDb({
        maps: [createMap({ isShared: true, shareToken: 'live-token' })],
        mapAssets: [createMapAsset()],
    });

    const unpublished = await unpublishMyMap(db, DEFAULT_USER, 3);
    const republished = await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);

    assert.equal(unpublished.isShared, false);
    assert.equal(unpublished.shareToken, null);
    assert.equal(republished.isShared, true);
    assert.equal(republished.embedEnabled, false);
    assert.equal(typeof republished.shareToken, 'string');
    assert.notEqual(republished.shareToken, 'live-token');
});

test('renameMyMap rejects blank names', async () => {
    const db = createFakeDb({
        maps: [createMap()],
    });

    await assert.rejects(
        () => renameMyMap(db, DEFAULT_USER, 3, { name: '   ' }),
        (err) => {
            assert.equal(err.status, 400);
            assert.equal(err.message, 'Map name is required');
            return true;
        }
    );
});

test('addAssetToMyMap rejects assets that are not saved by the user', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        favorites: [],
    });

    await assert.rejects(
        () => addAssetToMyMap(db, DEFAULT_USER, 3, { resourceType: 'hard', resourceId: 29 }),
        (err) => {
            assert.equal(err.status, 400);
            assert.equal(err.message, 'You can only add assets that are already saved');
            return true;
        }
    );
});

test('addAssetToMyMap rejects duplicate assets in the same map', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset()],
        favorites: [createFavorite()],
    });

    await assert.rejects(
        () => addAssetToMyMap(db, DEFAULT_USER, 3, { resourceType: 'hard', resourceId: 29 }),
        (err) => {
            assert.equal(err.status, 409);
            assert.equal(err.message, 'This asset is already in the map');
            return true;
        }
    );
});

test('addAssetToMyMap adds a saved asset and returns a serialized record', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        favorites: [createFavorite()],
        mapAssets: [],
    });

    const created = await addAssetToMyMap(db, DEFAULT_USER, 3, { resourceType: 'hard', resourceId: 29 });

    assert.equal(created.mapId, 3);
    assert.equal(created.resourceType, 'hard');
    assert.equal(created.resourceId, 29);
    assert.equal(created.assetKey, 'hard-29');
    assert.equal(created.snapshot.name, 'Saved centre snapshot');
    assert.equal(db.state.mapAssets.length, 1);
});

test('deleteMyMapRecord removes map links but preserves reusable personal places', async () => {
    const db = createFakeDb({
        maps: [createMap()],
        mapAssets: [createMapAsset()],
        personalPlaces: [createPersonalPlace()],
        personalPlaceCategories: [createPersonalPlaceCategoryFixture()],
        personalPlaceLinks: [createPersonalPlaceLink()],
    });

    const result = await deleteMyMapRecord(db, DEFAULT_USER, 3);

    assert.equal(result.success, true);
    assert.equal(db.state.maps.length, 0);
    assert.equal(db.state.mapAssets.length, 0);
    assert.equal(db.state.personalPlaceLinks.length, 0);
    assert.equal(db.state.personalPlaces.length, 1);
});

test('Map Notes images require a current reviewed revision and freeze only explicitly selected images', async () => {
    const bucket = new MapMediaBucket();
    const media = createPrivateMapMediaRepository(bucket, DEFAULT_USER.id);
    const first = await media.saveAsset(png(), 'image/png');
    const second = await media.saveAsset(png({ variant: 1 }), 'image/png');
    const repo = createMapNoteImageRepository(bucket, DEFAULT_USER.id);
    await repo.replace(3, 'asset:9', { revision: 0, images: [{ assetId: first.assetId, isShared: false }, { assetId: second.assetId, isShared: true }] });
    const db = createFakeDb({ maps: [createMap()], mapAssets: [createMapAsset()], hardAsset: createHardAsset() });
    const before = JSON.stringify(db.state.maps);
    for (const revision of [undefined, 0]) await assert.rejects(publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT,
        { noteImages: repo, noteImagesRevision: revision }), { status: 409 });
    assert.equal(JSON.stringify(db.state.maps), before); assert.equal(db.state.shareSnapshots.length, 0);
    await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT, { noteImages: repo, noteImagesRevision: 1 });
    const frozen = db.state.shareSnapshots[0].snapshot;
    assert.deepEqual(frozen.assets[0].notes.images, [{ ...second, isShared: true }]);
    assert.equal(JSON.stringify(frozen).includes(first.assetId), false);
    await repo.replace(3, 'asset:9', { revision: 1, images: [] });
    assert.equal(frozen.assets[0].notes.images.length, 1, 'image selection does not live-update a published snapshot');
    await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT, { noteImages: repo, noteImagesRevision: 2 });
    assert.equal(db.state.shareSnapshots[0].snapshot.assets[0].notes?.images, undefined);
});

test('owner duplication carries both resource and personal-place galleries with new membership ids', async () => {
    const bucket = new MapMediaBucket(), repo = createMapNoteImageRepository(bucket, DEFAULT_USER.id);
    const photo = await createPrivateMapMediaRepository(bucket, DEFAULT_USER.id).saveAsset(png(), 'image/png');
    await repo.replace(3, 'asset:9', { revision: 0, images: [{ assetId: photo.assetId, isShared: true }] });
    await repo.replace(3, 'personal:4', { revision: 1, images: [{ assetId: photo.assetId, isShared: false }] });
    const db = createFakeDb({ maps: [createMap()], mapAssets: [createMapAsset()], personalPlaces: [createPersonalPlace()],
        personalPlaceCategories: [createPersonalPlaceCategoryFixture()], personalPlaceLinks: [createPersonalPlaceLink()] });
    const copied = await duplicateMyMap(db, DEFAULT_USER, 3, { noteImages: repo });
    const document = (await repo.read(copied.id)).document;
    assert.equal(document.entries.length, 2);
    assert.equal(document.entries.every(entry => entry.images.every(image => !image.isShared)), true);
    assert.ok(document.entries.some(entry => entry.membershipKey === `asset:${db.state.mapAssets.find(asset => asset.mapId === copied.id).id}`));
    assert.ok(document.entries.some(entry => entry.membershipKey === `personal:${db.state.personalPlaceLinks.find(link => link.mapId === copied.id).id}`));
});

test('failed image-copy persistence rolls back the new private map while preserving its source', async () => {
    const db = createFakeDb({ maps: [createMap()], mapAssets: [createMapAsset()] });
    const noteImages = { read: async () => ({ document: { entries: [{ membershipKey: 'asset:9', images: [] }] } }),
        copy: async () => { throw Object.assign(new Error('image copy unavailable'), { status: 503 }); } };
    await assert.rejects(duplicateMyMap(db, DEFAULT_USER, 3, { noteImages }), /image copy unavailable/);
    assert.equal(db.state.maps.length, 1); assert.equal(db.state.maps[0].id, 3);
});


function scopedOfferingFixture(options = {}) {
    const { linked = true } = options;
    const scope = Object.hasOwn(options, 'scope') ? options.scope : { version: 1, placeIds: [82102] };
    const inside = createHardAsset({ id: 82102, name: 'Fictional inside venue', address: 'Fictional inside address', lat: '1.38', lng: '103.75' });
    const outside = createHardAsset({ id: 82103, name: 'Fictional outside venue', address: 'Fictional outside address', lat: '1.48', lng: '103.85' });
    const offering = { id: 9001, name: 'Fictional regional programme', assetMode: 'standalone', subCategory: 'Programme',
        audienceMode: 'public', isMemberOnly: false, isHidden: false, isDeleted: false, partner: null, audienceZones: [],
        locations: [{ hardAsset: inside }, { hardAsset: outside }] };
    const fullSnapshot = buildMyMapAssetSnapshot('soft', offering);
    const snapshot = { ...fullSnapshot, ...(scope === undefined ? {} : { mapLocationScope: scope }) };
    const db = createFakeDb({ favorites: [createFavorite({ resourceType: 'soft', resourceId: 9001, snapshot: fullSnapshot })],
        maps: [createMap({ embedEnabled: true, embedAllowedOrigins: ['https://fictional.example'] })],
        mapAssets: linked ? [createMapAsset({ resourceType: 'soft', resourceId: 9001, snapshot, privateNote: 'Private curation',
            notes: [] })] : [],
        mapAssetNotes: linked ? [{ id: 1, mapAssetId: 9, noteText: 'Published curator note', isShared: true, sortOrder: 0 }] : [],
        hardAsset: inside });
    db.state.offering = offering;
    db.query.softAssets.findFirst = async ({ where } = {}) => {
        const id = getWhereParamValues(where).find(value => Number.isInteger(value));
        return !id || id === offering.id ? db.state.offering : null;
    };
    const ownedFind = db.query.myMaps.findFirst;
    db.query.myMaps.findFirst = async (query = {}) => {
        const values = getWhereParamValues(query.where);
        const token = values.find(value => typeof value === 'string' && db.state.maps.some(map => map.shareToken === value));
        if (token) {
            const map = db.state.maps.find(map => map.shareToken === token);
            return { ...attachAssets(db.state, map), shareSnapshot: db.state.shareSnapshots.find(snapshot => snapshot.mapId === map.id) || null };
        }
        return ownedFind(query);
    };
    return { db, inside, outside, offering, fullSnapshot };
}

function assertNoPublicScope(value) {
    assert.doesNotMatch(JSON.stringify(value), /mapLocationScope|scopedResourceKeys/);
}

test('new scoped membership selects canonical venues without changing Saved and survives refresh and owner duplication', async () => {
    const { db, offering, fullSnapshot } = scopedOfferingFixture({ linked: false });
    const savedBefore = JSON.stringify(db.state.favorites);
    const added = await addAssetToMyMap(db, DEFAULT_USER, 3, { resourceType: 'soft', resourceId: 9001, selectedPlaceIds: [82102] }, DEFAULT_CONTEXT);
    assert.deepEqual(added.snapshot.mapLocationScope, { version: 1, placeIds: [82102] });
    assert.deepEqual(added.snapshot.places.map(place => place.placeId), [82102]);
    assert.equal(JSON.stringify(db.state.favorites), savedBefore);
    assert.deepEqual(fullSnapshot.places.map(place => place.placeId), [82102, 82103]);
    offering.name = 'Updated public programme';
    offering.locations.push({ hardAsset: createHardAsset({ id: 82104, name: 'New outside venue' }) });
    const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
    assert.deepEqual(detail.places.map(place => place.placeId), [82102]);
    assert.deepEqual(detail.pins.map(pin => pin.placeId), [82102]);
    assert.deepEqual(detail.assets[0].mapLocationScope, { version: 1, placeIds: [82102] });
    assert.deepEqual(db.state.mapAssets[0].snapshot.mapLocationScope.placeIds, [82102]);
    assert.equal(db.state.mapAssets[0].snapshot.name, offering.name);
    assert.deepEqual(db.state.mapAssets[0].snapshot.places.map(place => place.placeId), [82102]);
    const copied = await duplicateMyMap(db, DEFAULT_USER, 3);
    assert.deepEqual(db.state.mapAssets.find(asset => asset.mapId === copied.id).snapshot.mapLocationScope.placeIds, [82102]);
    assert.equal(JSON.stringify(db.state.favorites), savedBefore);
});

test('invalid new venue scopes fail before any create-map or membership write', async () => {
    for (const selectedPlaceIds of [[], [82102, 82102], ['82102'], [999999], Array.from({ length: 501 }, (_, i) => i + 1)]) {
        const { db } = scopedOfferingFixture({ linked: false });
        const before = JSON.stringify({ maps: db.state.maps, assets: db.state.mapAssets, favorites: db.state.favorites });
        await assert.rejects(createMyMap(db, DEFAULT_USER, { name: 'No partial map', assets: [
            { resourceType: 'soft', resourceId: 9001, selectedPlaceIds },
        ] }, DEFAULT_CONTEXT), error => error.status === 400 && error.code === 'MAP_LOCATION_SCOPE_INVALID');
        assert.equal(JSON.stringify({ maps: db.state.maps, assets: db.state.mapAssets, favorites: db.state.favorites }), before);
    }
    const { db } = scopedOfferingFixture({ linked: false });
    await assert.rejects(createMyMap(db, DEFAULT_USER, { name: 'Validate later item too', assets: [
        { resourceType: 'soft', resourceId: 9001, selectedPlaceIds: [82102] },
        { resourceType: 'soft', resourceId: 9002, selectedPlaceIds: [82103] },
    ] }, DEFAULT_CONTEXT), error => error.status === 400);
    assert.equal(db.state.maps.length, 1); assert.equal(db.state.mapAssets.length, 0);
});

test('already-present scoped map resource remains409 and never changes its selected venues', async () => {
    const { db } = scopedOfferingFixture();
    const before = JSON.stringify(db.state.mapAssets);
    await assert.rejects(addAssetToMyMap(db, DEFAULT_USER, 3, { resourceType: 'soft', resourceId: 9001, selectedPlaceIds: [82103] }, DEFAULT_CONTEXT), { status: 409 });
    assert.equal(JSON.stringify(db.state.mapAssets), before);
});

test('null legacy scopes keep all venues while malformed non-null scopes and withdrawn venues fail closed with owner notes', async () => {
    for (const scope of [null, undefined]) {
        const { db } = scopedOfferingFixture({ scope });
        const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
        assert.deepEqual(detail.places.map(place => place.placeId), [82102, 82103]);
        assert.equal(Object.hasOwn(detail.assets[0], 'mapLocationScope'), false);
    }
    for (const scope of [{ version: 2, placeIds: [82102] }, { version: 1, placeIds: [] }, { version: 1, placeIds: '82102' }]) {
        const { db } = scopedOfferingFixture({ scope });
        const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
        assert.equal(detail.pins.length, 0);
        assert.equal(detail.places.length, 1); assert.equal(detail.places[0].hasCoordinates, false);
        assert.equal(detail.places[0].rows[0].status, 'unavailable');
        assert.match(JSON.stringify(detail.assets[0].notes), /Published curator note/);
        assert.doesNotMatch(JSON.stringify(detail), /Fictional inside address|Fictional outside address/);
    }
    for (const change of ['hidden', 'removed', 'coordinates']) {
        const { db, inside, offering } = scopedOfferingFixture();
        if (change === 'hidden') inside.isHidden = true;
        if (change === 'removed') offering.locations = offering.locations.filter(entry => entry.hardAsset.id !== inside.id);
        if (change === 'coordinates') inside.lat = null;
        const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
        assert.equal(detail.pins.length, 0); assert.equal(detail.places[0].rows[0].status, 'unavailable');
        assert.doesNotMatch(JSON.stringify(detail), /Fictional inside address|Fictional outside address/);
        assert.deepEqual(detail.assets[0].mapLocationScope.placeIds, [82102]);
    }
});

test('scoped publication and copy retain frozen permitted venues and hide private flags from every public directory', async () => {
    const { db, inside } = scopedOfferingFixture();
    await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
    const token = db.state.maps.find(map => map.id === 3).shareToken;
    const stored = db.state.shareSnapshots[0].snapshot;
    assert.equal(stored.mapLocationScopeVersion, 1); assert.deepEqual(stored.scopedResourceKeys, ['soft-9001']);
    const frozenLat = stored.places[0].lat;
    db.state.mapAssets[0].snapshot = { ...db.state.mapAssets[0].snapshot, mapLocationScope: { version: 1, placeIds: [82103] } };
    inside.lat = '1.39';
    const shared = await sharedMapApi.getSharedMapDirectory(db, token, { id: 8, role: 'standard' });
    assertNoPublicScope(shared);
    assert.deepEqual(shared.places.map(place => place.placeId), [82102]); assert.equal(shared.places[0].lat, frozenLat);
    assertNoPublicScope(await sharedMapApi.getEmbeddedMapDirectory(db, token));
    assertNoPublicScope(await sharedMapApi.getSharedMapNoteImageDirectory(db, token, { id: 8, role: 'standard' }));
    const copied = await sharedMapApi.copySharedMapToMyMaps(db, { id: 8, role: 'standard' }, token);
    const asset = db.state.mapAssets.find(item => item.mapId === copied.id);
    assert.deepEqual(asset.snapshot.mapLocationScope, { version: 1, placeIds: [82102] });
    assert.equal(asset.snapshot.places[0].lat, frozenLat);
    assert.doesNotMatch(JSON.stringify(asset.snapshot), /Fictional outside address/);
});

test('scoped frozen venue privacy revocation cannot leak cached fields or expand a copied map', async () => {
    const { db, inside, offering } = scopedOfferingFixture();
    await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
    const token = db.state.maps.find(map => map.id === 3).shareToken;
    inside.isHidden = true;
    const shared = await sharedMapApi.getSharedMapDirectory(db, token, { id: 8, role: 'standard' });
    assert.equal(shared.places.length, 0); assert.equal(shared.assets.length, 0); assertNoPublicScope(shared);
    assert.equal(shared.summary.savedResourceCount, 0); assert.equal(shared.pins.length, 0);
    assert.doesNotMatch(JSON.stringify(shared), /82102|Fictional inside|Fictional outside/);
    const copied = await sharedMapApi.copySharedMapToMyMaps(db, { id: 8, role: 'standard' }, token);
    const asset = db.state.mapAssets.find(item => item.mapId === copied.id);
    assert.deepEqual(asset.snapshot.mapLocationScope, { version: 1, placeIds: [] });
    assert.deepEqual(asset.snapshot.places, []); assert.doesNotMatch(JSON.stringify(asset.snapshot), /Fictional inside|Fictional outside/);
    assert.equal(db.state.mapAssetNotes.filter(note => note.mapAssetId === asset.id).length, 1);
    const detail = await getMyMapDetail(db, { id: 8, role: 'standard' }, copied.id, DEFAULT_CONTEXT);
    assert.equal(detail.pins.length, 0); assert.equal(detail.places[0].hasCoordinates, false);
    offering.isHidden = true;
    const omittedCopy = await sharedMapApi.copySharedMapToMyMaps(db, { id: 9, role: 'standard' }, token);
    assert.equal(db.state.mapAssets.filter(item => item.mapId === omittedCopy.id).length, 0,
        'existing public-resource omission also omits its notes');
});

test('incomplete private scope markers fail closed using frozen rows, never unpublished owner scope', async () => {
    for (const corrupt of ['missing-flags', 'missing-marker', 'bad-marker', 'bad-flags']) {
        const { db } = scopedOfferingFixture();
        await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
        const token = db.state.maps.find(map => map.id === 3).shareToken;
        const stored = db.state.shareSnapshots[0].snapshot;
        if (corrupt === 'missing-flags') delete stored.scopedResourceKeys;
        if (corrupt === 'missing-marker') delete stored.mapLocationScopeVersion;
        if (corrupt === 'bad-marker') stored.mapLocationScopeVersion = 2;
        if (corrupt === 'bad-flags') stored.scopedResourceKeys = { bad: true };
        db.state.mapAssets[0].snapshot = { ...db.state.mapAssets[0].snapshot, mapLocationScope: { version: 1, placeIds: [82103] } };
        const shared = await sharedMapApi.getSharedMapDirectory(db, token, { id: 8, role: 'standard' });
        assertNoPublicScope(shared); assert.deepEqual(shared.places.map(place => place.placeId), [82102]);
        const copied = await sharedMapApi.copySharedMapToMyMaps(db, { id: 8, role: 'standard' }, token);
        assert.deepEqual(db.state.mapAssets.find(asset => asset.mapId === copied.id).snapshot.mapLocationScope.placeIds, [82102]);
    }
});


test('scoped new requests reject unavailable canonical venues and null scope keeps normal all-venue addition', async () => {
    for (const change of ['hidden', 'removed', 'coordinates', 'no-id']) {
        const { db, inside, offering } = scopedOfferingFixture({ linked: false });
        if (change === 'hidden') inside.isHidden = true;
        if (change === 'removed') offering.locations = offering.locations.filter(entry => entry.hardAsset.id !== inside.id);
        if (change === 'coordinates') inside.lat = null;
        if (change === 'no-id') delete inside.id;
        const saved = JSON.stringify(db.state.favorites);
        await assert.rejects(addAssetToMyMap(db, DEFAULT_USER, 3, { resourceType: 'soft', resourceId: 9001, selectedPlaceIds: [82102] }, DEFAULT_CONTEXT),
            error => error.status === 400 && error.code === 'MAP_LOCATION_SCOPE_INVALID');
        assert.equal(db.state.mapAssets.length, 0); assert.equal(JSON.stringify(db.state.favorites), saved);
    }
    for (const selectedPlaceIds of [undefined, null]) {
        const { db } = scopedOfferingFixture({ linked: false });
        const added = await addAssetToMyMap(db, DEFAULT_USER, 3, { resourceType: 'soft', resourceId: 9001, selectedPlaceIds }, DEFAULT_CONTEXT);
        assert.equal(Object.hasOwn(added.snapshot, 'mapLocationScope'), false);
        const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
        assert.deepEqual(detail.places.map(place => place.placeId), [82102, 82103]);
    }
});

test('valid scoped create-map prevalidates then stores only chosen venue identities', async () => {
    const { db } = scopedOfferingFixture({ linked: false });
    const saved = JSON.stringify(db.state.favorites);
    const created = await createMyMap(db, DEFAULT_USER, { name: 'Scoped new map', assets: [
        { resourceType: 'soft', resourceId: 9001, selectedPlaceIds: [82102] },
    ] }, DEFAULT_CONTEXT);
    const asset = db.state.mapAssets.find(item => item.mapId === created.id);
    assert.deepEqual(asset.snapshot.mapLocationScope, { version: 1, placeIds: [82102] });
    assert.deepEqual(asset.snapshot.places.map(place => place.placeId), [82102]);
    assert.equal(JSON.stringify(db.state.favorites), saved);
    assert.equal(db.state.mapAssets.filter(item => item.mapId === created.id).length, 1, 'no automatic host membership');
});

test('scoped500-venue owner projection uses one batched resource hydration and no per-venue database queries', async () => {
    async function profile(count) {
        const { db, offering } = scopedOfferingFixture();
        offering.locations = Array.from({ length: count }, (_, index) => ({ hardAsset: createHardAsset({
            id: 10000 + index, name: `Fictional venue ${index}`, address: `Fictional address ${index}`,
        }) }));
        const placeIds = offering.locations.map(entry => entry.hardAsset.id);
        db.state.mapAssets[0].snapshot = { ...buildMyMapAssetSnapshot('soft', offering), mapLocationScope: { version: 1, placeIds } };
        let batchReads = 0, singleReads = 0, selects = 0;
        db.query.softAssets.findMany = async () => { batchReads += 1; return [offering]; };
        db.query.softAssets.findFirst = async () => { singleReads += 1; throw new Error('Unexpected single-resource lookup'); };
        const originalSelect = db.select;
        if (typeof originalSelect === 'function') {
            db.select = (...args) => { selects += 1; return originalSelect.apply(db, args); };
        }
        const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
        assert.equal(detail.places.length, count); assert.equal(detail.pins.length, count);
        assert.equal(batchReads, 1); assert.equal(singleReads, 0);
        return selects;
    }
    assert.equal(await profile(500), await profile(1), 'venue count does not multiply eligibility/category queries');
});


test('scoped hard Place accepts only its canonical own venue and leaves its global Saved snapshot intact', async () => {
    const db = createFakeDb({ maps: [createMap()], favorites: [createFavorite()], hardAsset: createHardAsset() });
    const before = JSON.stringify(db.state.favorites);
    const item = await addAssetToMyMap(db, DEFAULT_USER, 3, { resourceType: 'hard', resourceId: 29, selectedPlaceIds: [29] }, DEFAULT_CONTEXT);
    assert.deepEqual(item.snapshot.mapLocationScope, { version: 1, placeIds: [29] });
    const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
    assert.deepEqual(detail.places.map(place => place.placeId), [29]);
    assert.equal(JSON.stringify(db.state.favorites), before);
});

test('legacy frozen publications with both scope fields absent retain normal unscoped copy behavior', async () => {
    const { db, offering } = scopedOfferingFixture({ scope: undefined });
    await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
    const token = db.state.maps.find(map => map.id === 3).shareToken;
    const stored = db.state.shareSnapshots[0].snapshot;
    assert.equal(Object.hasOwn(stored, 'mapLocationScopeVersion'), false);
    assert.equal(Object.hasOwn(stored, 'scopedResourceKeys'), false);
    offering.locations.push({ hardAsset: createHardAsset({ id: 82104 }) });
    const shared = await sharedMapApi.getSharedMapDirectory(db, token, { id: 8, role: 'standard' });
    assert.deepEqual(shared.places.map(place => place.placeId), [82102, 82103], 'old publication remains frozen');
    const copied = await sharedMapApi.copySharedMapToMyMaps(db, { id: 8, role: 'standard' }, token);
    const asset = db.state.mapAssets.find(item => item.mapId === copied.id);
    assert.equal(Object.hasOwn(asset.snapshot, 'mapLocationScope'), false);
    const detail = await getMyMapDetail(db, { id: 8, role: 'standard' }, copied.id, DEFAULT_CONTEXT);
    assert.equal(detail.places.length, 3, 'legacy unscoped copied resources keep all live venues');
});


test('scoped publication marker with empty flags cannot bypass current venue privacy', async () => {
    const { db, inside } = scopedOfferingFixture();
    await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
    const token = db.state.maps.find(map => map.id === 3).shareToken;
    const stored = db.state.shareSnapshots[0].snapshot;
    assert.equal(stored.mapLocationScopeVersion, 1);
    stored.scopedResourceKeys = [];
    inside.isHidden = true;
    const shared = await sharedMapApi.getSharedMapDirectory(db, token, { id: 8, role: 'standard' });
    assert.equal(shared.places.length, 0);
    assert.equal(shared.assets.length, 0);
    assert.doesNotMatch(JSON.stringify(shared), /82102|Fictional inside address|Fictional outside address/);
});


test('scoped membership survives legacy notes and descriptor updates which omit venue scope', async () => {
    const { db } = scopedOfferingFixture();
    const opened = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
    const snapshot = JSON.stringify(db.state.mapAssets[0].snapshot);
    const saved = JSON.stringify(db.state.favorites);
    await updateMyMapAssetNotes(db, DEFAULT_USER, 3, { resourceType: 'soft', resourceId: 9001,
        expectedNotesUpdatedAt: opened.assets[0].notes.notesUpdatedAt, notes: [{ text: 'New private note', isShared: false }] });
    await updateMyMapAssetShortDescriptor(db, DEFAULT_USER, 3, { resourceType: 'soft', resourceId: 9001,
        shortDescriptor: 'New map-only description' });
    assert.equal(JSON.stringify(db.state.mapAssets[0].snapshot), snapshot);
    const detail = await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
    assert.deepEqual(detail.places.map(place => place.placeId), [82102]);
    assert.deepEqual(detail.assets[0].mapLocationScope.placeIds, [82102]);
    assert.equal(JSON.stringify(db.state.favorites), saved);
});


test('serialized scoped server DTOs cannot regain outside or private pins through either client presentation resolver', async () => {
    const { db, inside } = scopedOfferingFixture();
    const owner = JSON.parse(JSON.stringify(await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT)));
    await publishMyMap(db, DEFAULT_USER, 3, DEFAULT_CONTEXT);
    const token = db.state.maps.find(map => map.id === 3).shareToken;
    const shared = JSON.parse(JSON.stringify(await sharedMapApi.getSharedMapDirectory(db, token, { id: 8, role: 'standard' })));
    inside.isHidden = true;
    const unavailableOwner = JSON.parse(JSON.stringify(await getMyMapDetail(db, DEFAULT_USER, 3, DEFAULT_CONTEXT)));
    const withdrawnShared = JSON.parse(JSON.stringify(await sharedMapApi.getSharedMapDirectory(db, token, { id: 8, role: 'standard' })));
    for (const [name, dto, expectedPins] of [['owner-selected', owner, 1], ['shared-selected', shared, 1],
        ['owner-unavailable', unavailableOwner, 0], ['shared-withdrawn', withdrawnShared, 0]]) {
        for (const presentationMode of ['default', 'v2-cards']) {
            const presentation = buildDirectoryPresentation(dto, { presentationMode });
            assert.equal(presentation.pins.length, expectedPins, `${name}/${presentationMode}`);
            if (expectedPins) {
                assert.equal(presentation.pins[0].lat, 1.38); assert.equal(presentation.pins[0].lng, 103.75);
            }
            assert.doesNotMatch(JSON.stringify(presentation), /82103|Fictional outside/);
            if (!expectedPins) assert.doesNotMatch(JSON.stringify(presentation), /Fictional inside/);
        }
        assert.doesNotMatch(JSON.stringify(dto), /82103|Fictional outside/);
        if (name.startsWith('shared')) assertNoPublicScope(dto);
    }
    assert.doesNotMatch(JSON.stringify(withdrawnShared), /82102|Fictional inside/);
    const capture = process.env.CAREAROUND_SCOPE_DTO_CAPTURE_DIR;
    if (capture) {
        const fs = await import('node:fs/promises');
        const path = await import('node:path');
        assert.equal(path.isAbsolute(capture), true);
        await fs.mkdir(capture, { recursive: true });
        for (const [name, dto] of Object.entries({ 'owner-selected': owner, 'shared-selected': shared,
            'owner-unavailable': unavailableOwner, 'shared-withdrawn': withdrawnShared })) {
            await fs.writeFile(path.join(capture, name + '.json'), JSON.stringify(dto, null, 2) + '\n', { flag: 'wx' });
        }
    }
});

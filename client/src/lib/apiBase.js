const DEFAULT_API_BASE = '/api';
const CAREAROUND_API_BASE = 'https://api.carearound.sg/api';

function normalizeBase(value) {
    return typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';
}

function isAbsoluteHttpUrl(value) {
    return value.startsWith('https://') || value.startsWith('http://');
}

export function getApiBaseCandidatesForEnvironment({ hostname = '', envApiUrl = '' } = {}) {
    if (hostname === 'app.carearound.sg') return [CAREAROUND_API_BASE];

    const envBase = normalizeBase(envApiUrl);
    return isAbsoluteHttpUrl(envBase)
        ? [envBase, DEFAULT_API_BASE]
        : [envBase || DEFAULT_API_BASE];
}

export function getSessionApiBaseCandidatesForEnvironment({ hostname = '', envApiUrl = '' } = {}) {
    return getApiBaseCandidatesForEnvironment({ hostname, envApiUrl }).slice(0, 1);
}

export function getApiBaseCandidates() {
    return getApiBaseCandidatesForEnvironment({
        hostname: typeof window === 'undefined' ? '' : window.location.hostname,
        envApiUrl: import.meta.env?.VITE_API_URL || '',
    });
}

export function getSessionApiBaseCandidates() {
    return getSessionApiBaseCandidatesForEnvironment({
        hostname: typeof window === 'undefined' ? '' : window.location.hostname,
        envApiUrl: import.meta.env?.VITE_API_URL || '',
    });
}

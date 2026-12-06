export const rehearsalOrigin = 'https://carearound-app-rehearsal.pages.dev';

export function onRequest({ request, env }) {
    if (new URL(request.url).origin !== rehearsalOrigin) {
        return Response.json({ error: 'The rehearsal API is available on the rehearsal site.' }, { status: 404 });
    }
    const origin = request.headers.get('Origin');
    if (origin && origin !== rehearsalOrigin) {
        return Response.json({ error: 'The request must originate from the rehearsal site.' }, { status: 403 });
    }

    const service = env.CAREAROUND_REHEARSAL_API;
    if (!service || typeof service.fetch !== 'function') {
        return Response.json({ error: 'The rehearsal API is unavailable.' }, { status: 503 });
    }
    return service.fetch(request);
}

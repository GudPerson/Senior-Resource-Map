export const MAP_NOTE_MAX_LENGTH = 3000;

function normalizeNoteText(value) {
    return String(value ?? '').trim().slice(0, MAP_NOTE_MAX_LENGTH);
}

export function buildMapNotesSavePayload(notes = [], acknowledgement) {
    // The server returns nonblank notes in submission order. A queued draft may
    // already have moved or changed, so carry only its assigned ID by clientId.
    const idsByClientId = new Map();
    if (Array.isArray(acknowledgement?.savedItems)) {
        const submitted = acknowledgement.submitted.filter(note => normalizeNoteText(note?.text));
        if (submitted.length === acknowledgement.savedItems.length) {
            submitted.forEach((note, index) => {
                const saved = acknowledgement.savedItems[index];
                if (note.clientId && Number.isSafeInteger(saved?.id) && saved.id > 0
                    && buildNoteContentSignature(note) === buildNoteContentSignature(saved)) {
                    idsByClientId.set(note.clientId, saved.id);
                }
            });
        }
    }

    const normalizedNotes = (Array.isArray(notes) ? notes : [])
        .map((note) => {
            const text = normalizeNoteText(note?.text);
            if (!text) return null;

            const id = note?.id || idsByClientId.get(note?.clientId);
            return {
                ...(id ? { id } : {}),
                text,
                isShared: Boolean(note?.isShared),
            };
        })
        .filter(Boolean);

    return { notes: normalizedNotes };
}

export function buildMapNotesAutosaveSignature(input = {}) {
    const payload = Array.isArray(input) ? buildMapNotesSavePayload(input) : buildMapNotesSavePayload(input.notes);
    return payload.notes
        .map((note) => `${note.id || ''}:${note.isShared ? 1 : 0}:${note.text}`)
        .join('|');
}

function buildNoteContentSignature(note = {}) {
    const text = normalizeNoteText(note?.text);
    return `${Boolean(note?.isShared) ? 1 : 0}:${text}`;
}

export function mergeRemoteNotesWithStableDrafts(currentNotes = [], remoteNotes = []) {
    const draftNotes = Array.isArray(currentNotes) ? currentNotes : [];
    const nextRemoteNotes = Array.isArray(remoteNotes) ? remoteNotes : [];

    return nextRemoteNotes.map((remoteNote, index) => {
        const draftNote = draftNotes[index];
        if (!draftNote?.clientId) return remoteNote;
        if (buildNoteContentSignature(draftNote) !== buildNoteContentSignature(remoteNote)) return remoteNote;

        return {
            ...remoteNote,
            clientId: draftNote.clientId,
        };
    });
}

export function shouldResetDraftsFromRemote({
    previousRowKey,
    nextRowKey,
    localSignature,
    remoteSignature,
    hasPendingSave = false,
    isSaving = false,
} = {}) {
    if (previousRowKey !== nextRowKey) return true;
    if (localSignature === remoteSignature) return true;
    return !(hasPendingSave || isSaving);
}

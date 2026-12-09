import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { useLocale } from '../contexts/LocaleContext.jsx';
import { getRowAssetKey } from '../lib/mapNotes.js';

const RecoveryContext = createContext(null);

export function useMapNoteRecovery() {
    return useContext(RecoveryContext);
}

// The owner/map key on this provider isolates even a rejection delivered after sign-out.
export function MapNoteRecoveryProvider({ loadNotes, children }) {
    const [conflicts, setConflicts] = useState({});
    const activeEditorRef = useRef(null);
    const register = useCallback((key, readDraft) => {
        const editor = { key, readDraft };
        activeEditorRef.current = editor;
        return () => { if (activeEditorRef.current === editor) activeEditorRef.current = null; };
    }, []);
    const remember = useCallback((row, notes) => {
        const key = getRowAssetKey(row);
        // Close may have returned and the owner may already be editing this row again.
        const editor = activeEditorRef.current;
        const reopenedDraft = editor?.key === key ? editor.readDraft() : null;
        setConflicts(current => {
            const copies = new Set(current[key]?.drafts);
            copies.add(notes);
            if (reopenedDraft) copies.add(reopenedDraft);
            return { ...current, [key]: { drafts: [...copies], loaded: false } };
        });
    }, []);

    async function load(row, conflict) {
        await loadNotes(row);
        const key = getRowAssetKey(row);
        setConflicts(current => current[key] === conflict
            ? { ...current, [key]: { ...conflict, loaded: true } } : current);
    }

    function dismiss(row) {
        const key = getRowAssetKey(row);
        setConflicts(current => {
            const next = { ...current };
            delete next[key];
            return next;
        });
    }

    return <RecoveryContext.Provider value={{ conflicts, remember, register, load, dismiss }}>{children}</RecoveryContext.Provider>;
}

export function MapNoteConflictPanel({ row, conflict, recovery }) {
    const { t } = useLocale();
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);

    async function readSaved() {
        setLoading(true);
        setFailed(false);
        try {
            await recovery.load(row, conflict);
        } catch {
            setFailed(true);
        } finally {
            setLoading(false);
        }
    }

    return <section aria-label={t('unsavedMapNotes')} className="mb-3 space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-slate-900">
        <h3 className="font-bold">{t('unsavedMapNotes')}</h3>
        <p>{t('mapNoteConflictHelp')}</p>
        {conflict.drafts.map((draft, index) => <ul key={index} className="space-y-2">
            {draft.filter(note => note.text).map(note => <li key={note.clientId}>
                <span className="text-xs font-bold">{t(note.isShared ? 'sharedNote' : 'privatePlanningNote')}</span>
                <p className="whitespace-pre-wrap break-words select-text">{note.text}</p>
            </li>)}
        </ul>)}
        {failed && <p role="alert">{t('failedLoadMap')}</p>}
        {conflict.loaded
            ? <button type="button" className="btn-ghost" onClick={() => recovery.dismiss(row)}>{t('dismissUnsavedNotes')}</button>
            : <button type="button" className="btn-ghost" disabled={loading} onClick={readSaved}>{t('loadCurrentMapNotes')}</button>}
    </section>;
}

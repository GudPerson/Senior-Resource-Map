import { lazy, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { applyMapNoteImagesToDirectory } from '../lib/mapNoteImages.js';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Drawer } from 'vaul';
import {
    AlignLeft,
    ArrowLeft,
    CheckCircle2,
    ChevronDown,
    EyeOff,
    Layers3,
    Link2,
    ListOrdered,
    LoaderCircle,
    MapPin,
    Menu,
    PenLine,
    Pencil,
    Plus,
    Printer,
    Search,
    SlidersHorizontal,
    Trash2,
    X,
} from 'lucide-react';

import CreateMapModal from '../components/CreateMapModal.jsx';
import { useCareMapGestures } from '../hooks/useCareMapGestures.js';
import { useConfirmDialog } from '../components/ConfirmDialog.jsx';
import DirectoryDistanceControls from '../components/DirectoryDistanceControls.jsx';
import DirectoryMap from '../components/DirectoryMap.jsx';
import NearbyAddressPicker from '../components/NearbyAddressPicker.jsx';
import MapAreaResourceWorkspace from '../components/MapAreaResourceWorkspace.jsx';
import { runAreaResourceAddition } from '../lib/mapAreaResourceSelection.js';
import { getOwnerMapCanvasMessages } from '../lib/ownerMapCanvasMessages.js';
import { createSpatialAreaFromAnnotation } from '../lib/mapSpatialGeometry.js';
import { assignAnnotationGroup, canRetryAnnotationGroupOperation, canUndoAnnotationGroupOperation } from '../lib/annotationLayerManager.js';
import { normalizePrintAnnotations } from '../lib/printAnnotations.js';
import DirectoryPrintView from '../components/DirectoryPrintView.jsx';
import DirectorySearchBar from '../components/DirectorySearchBar.jsx';
import EditMapDetailsModal from '../components/EditMapDetailsModal.jsx';
import { FIXED_TOWN_SURFACE_MIN_ZOOM } from '../components/FixedTownSurfaceLayer.jsx';
import MyMapPdfExportButton from '../components/MyMapPdfExportButton.jsx';
import MyMapExcelExportButton from '../components/MyMapExcelExportButton.jsx';
import MyMapCategoryOrderModal from '../components/MyMapCategoryOrderModal.jsx';
import MyMapV2PreviewScaffold from '../components/MyMapV2PreviewScaffold.jsx';
import OwnerMapEditingCanvas from '../components/OwnerMapEditingCanvas.jsx';
import OwnerMapLayerProbe from '../components/OwnerMapLayerProbe.jsx';
import MapAssetShortDescriptionModal from '../components/MapAssetShortDescriptionModal.jsx';
import MapStudioViewsPanel from '../components/MapStudioViewsPanel.jsx';
import PrintAnnotationLayer from '../components/PrintAnnotationLayer.jsx';
import AddPersonalPlaceChooserModal from '../components/personalPlaces/AddPersonalPlaceChooserModal.jsx';
import PersonalPlaceCategoryManagerModal from '../components/personalPlaces/PersonalPlaceCategoryManagerModal.jsx';
import PersonalPlaceEditorModal from '../components/personalPlaces/PersonalPlaceEditorModal.jsx';
import PersonalPlaceImportModal from '../components/personalPlaces/PersonalPlaceImportModal.jsx';
import ShareMapModal from '../components/ShareMapModal.jsx';
import RegionalDiscoverySettings from '../components/RegionalDiscoverySettings.jsx';
import { normalizeRegionalDiscoveryEmbeddedView } from '../features/regional-discovery/regionalDiscoverySettings.js';
import SharedMapDirectoryList from '../components/SharedMapDirectoryList.jsx';
import TownMapModeControl from '../components/TownMapModeControl.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useLocale } from '../contexts/LocaleContext.jsx';
import { useOwnerMapEditingCanvas } from '../contexts/OwnerMapEditingCanvasContext.jsx';
import { useMapStyle } from '../contexts/MapStyleContext.jsx';
import { useSavedAssets } from '../hooks/useSavedAssets.js';
import { api } from '../lib/api.js';
import { useBoundaryZoneWorkflow } from '../components/boundaries/BoundaryZoneWorkflowProvider.jsx';
import GuidedBoundaryControls from '../components/boundaries/GuidedBoundaryControls.jsx';
import { isGuidedBoundaryEntry } from '../lib/boundaryZoneWorkflow.js';
import { searchOneMap } from '../lib/geo.js';
import {
    getGroupFocusFallbackResourceIds,
    mergeGroupFocusDetailsIntoDirectory,
} from '../lib/directoryGroupFocus.js';
import {
    applyPinNumberSequence,
    buildDirectoryPresentation,
    buildDirectoryShareUrl,
    buildPinVisibilityPresentation,
    buildOwnerNumberedPinPresentation,
} from '../lib/directoryPresentation.js';
import { fetchMyMapWithResilience } from '../lib/myMapsLoading.js';
import { collectMyMapCategoryOptions } from '../lib/myMapCategoryOrder.js';
import {
    buildMyMapAssetMutationPlan,
    mergeRetainedMyMapAssets,
    isMyMapAssetSelectionReconciled,
} from '../lib/myMapResourceSelection.js';
import {
    CAREAROUND_BASEMAP_MIN_NATIVE_ZOOM,
    CAREAROUND_MAP_STYLE_DEFAULT,
    CAREAROUND_MAP_STYLE_GRAY,
} from '../lib/mapTheme.js';
import { HALF_STEP_MAP_ZOOM_DELTA } from '../lib/mapZoom.js';
import { buildMapStudioInteractiveModel } from '../lib/mapStudioInteractiveAdapter.js';
import {
    patchMapStudioRouteViewport,
    resolveMapStudioRouteViewport,
} from '../lib/mapStudioRouteViewport.js';
import {
    buildMapStudioPrintState,
    createMapStudioExportSettings,
} from '../lib/mapStudioState.js';
import {
    buildMapStudioResourceLayerCatalog,
    filterMapStudioDirectoryByLayers,
} from '../lib/mapStudioPresentationAdapter.js';
import { currentOwnerWorkspaceUrl, isOwnerMapWorkspaceEnabled } from '../lib/ownerMapWorkspace.js';
import { isMapFirstExperimentEnabled } from '../lib/mapPresentationPolicy.js';
import { MY_MAP_UI_MODE_V2, getMyMapUiMode } from '../lib/myMapUiMode.js';
import {
    FIXED_TOWN_SURFACE_EXTENDED_MAX_DECODED_BYTES,
    fetchFixedTownSurfaceManifest,
    fetchFixedTownSurfaceSource,
    isPointWithinWsenBounds,
    normalizeFixedTownAssetBaseUrl,
    resolveFixedTownSurfaceAssetBaseUrl,
    resolveFixedTownSurfaceManifestPath,
    resolveFixedTownSurfaceTier,
    selectFixedTownSurfaceForViewport,
    shouldKeepFixedTownSurfaceSelection,
} from '../lib/fixedTownSurface.js';
import { useDirectoryDistanceAnchor } from '../hooks/useDirectoryDistanceAnchor.js';
import { useMediaQuery } from '../hooks/useMediaQuery.js';
import { usePrintAnnotations } from '../hooks/usePrintAnnotations.js';
import useInteractiveMapAnnotationEditor from '../hooks/useInteractiveMapAnnotationEditor.jsx';
import useAnnotationResourceActivation from '../hooks/useAnnotationResourceActivation.js';
import usePrivateAnnotationImages from '../hooks/usePrivateAnnotationImages.js';
import { getAnnotationMessages } from '../lib/annotationMessages.js';
import {
    PRINT_MAP_ANNOTATION_LAYER_HIDE,
    PRINT_MAP_ANNOTATION_LAYER_SHOW,
    PRINT_MAP_LAYOUT_FULL,
    createOwnerPrintMapState,
    normalizePrintMapViewState,
} from '../lib/printMapState.js';
import { filterPrintMapAnnotations } from '../lib/printMapLayers.js';

const MapImageExportButton = lazy(() => import('../components/MapImageExportButton.jsx'));
const TOWN_MAP_PROOF_ENABLED = import.meta.env.VITE_TOWN_MAP_PROOF_ENABLED === 'true';
const TOWN_MAP_ASSET_BASE_URL = normalizeFixedTownAssetBaseUrl(import.meta.env.VITE_TOWN_MAP_ASSET_BASE_URL || '');
const TOWN_MAP_GRAY_ASSET_BASE_URL = normalizeFixedTownAssetBaseUrl(import.meta.env.VITE_TOWN_MAP_GRAY_ASSET_BASE_URL || '');
const TOWN_MAP_OVERVIEW_ENABLED = TOWN_MAP_PROOF_ENABLED
    && import.meta.env.VITE_TOWN_MAP_ZOOM14_OVERVIEW_ENABLED === 'true';
const TOWN_MAP_OVERVIEW_ASSET_BASE_URL = normalizeFixedTownAssetBaseUrl(
    import.meta.env.VITE_TOWN_MAP_OVERVIEW_ASSET_BASE_URL || '',
);
const TOWN_MAP_GRAY_OVERVIEW_ASSET_BASE_URL = normalizeFixedTownAssetBaseUrl(
    import.meta.env.VITE_TOWN_MAP_GRAY_OVERVIEW_ASSET_BASE_URL || '',
);
const TOWN_MAP_PROOF_MINIMUM_ZOOM_CENTER = [1.3521, 103.846];
const OWNER_PRINT_BASEMAP_OPTIONS = TOWN_MAP_PROOF_ENABLED
    ? { basemapMode: 'auto' }
    : undefined;
const MY_MAP_DETAIL_CACHE_LIMIT = 8;
const MY_MAP_ROUTE_CACHE_VERSION = '2026-07-29.1';
const myMapDetailCache = new Map();

const CLASSIC_DESKTOP_MAP_HEIGHT_CLASSES = Object.freeze({
    compact: 'h-[36vh] min-h-[340px] max-h-[500px]',
    standard: 'h-[42vh] min-h-[400px] max-h-[620px]',
    tall: 'h-[60vh] min-h-[520px] max-h-[820px]',
});
const CLASSIC_MOBILE_MAP_HEIGHT_CLASSES = Object.freeze({
    compact: 'h-[26svh] min-h-[220px] max-h-[300px]',
    standard: 'h-[32svh] min-h-[240px] max-h-[360px]',
    tall: 'h-[48svh] min-h-[360px] max-h-[560px]',
});
const CLASSIC_EMPTY_MAP_HEIGHT_CLASSES = Object.freeze({
    compact: 'h-[36vh] min-h-[280px] max-h-[500px]',
    standard: 'h-[42vh] min-h-[320px] max-h-[620px]',
    tall: 'h-[60vh] min-h-[480px] max-h-[820px]',
});

function resolveClassicMapHeightClass(mapHeight, viewport = 'desktop', empty = false) {
    const classes = empty
        ? CLASSIC_EMPTY_MAP_HEIGHT_CLASSES
        : viewport === 'mobile'
            ? CLASSIC_MOBILE_MAP_HEIGHT_CLASSES
            : CLASSIC_DESKTOP_MAP_HEIGHT_CLASSES;
    return classes[mapHeight] || classes.standard;
}

function getMyMapDetailCacheKey(user, mapId) {
    const userId = Number(user?.id);
    const resolvedMapId = Number(mapId);
    if (!Number.isSafeInteger(userId) || userId <= 0) return '';
    if (!Number.isSafeInteger(resolvedMapId) || resolvedMapId <= 0) return '';
    return `${userId}:${resolvedMapId}`;
}

function getCachedMyMapDetail(user, mapId) {
    const cacheKey = getMyMapDetailCacheKey(user, mapId);
    return cacheKey ? myMapDetailCache.get(cacheKey) || null : null;
}

function cacheMyMapDetail(user, mapId, directory) {
    const cacheKey = getMyMapDetailCacheKey(user, mapId);
    if (!cacheKey || !directory) return;

    myMapDetailCache.delete(cacheKey);
    myMapDetailCache.set(cacheKey, directory);
    while (myMapDetailCache.size > MY_MAP_DETAIL_CACHE_LIMIT) {
        const oldestKey = myMapDetailCache.keys().next().value;
        myMapDetailCache.delete(oldestKey);
    }
}

function MapDetailLoadingState() {
    return (
        <div className="space-y-5">
            <div className="h-44 animate-pulse rounded-[32px] border border-slate-200 bg-white shadow-sm" />
            <div className="h-80 animate-pulse rounded-[32px] border border-slate-200 bg-white shadow-sm" />
            <div className="h-64 animate-pulse rounded-[32px] border border-slate-200 bg-white shadow-sm" />
        </div>
    );
}

function PersonalPlaceActionStatus({ status }) {
    if (!status) return null;

    const pending = status.phase === 'pending';
    return (
        <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            data-personal-place-action-status={status.phase}
            className={`pointer-events-none flex min-h-12 w-full items-center gap-3 rounded-xl border px-4 py-3 text-sm font-bold shadow-lg backdrop-blur-sm ${
                pending
                    ? 'border-brand-200 bg-white/95 text-slate-800'
                    : 'border-emerald-200 bg-emerald-50/95 text-emerald-900'
            }`}
        >
            {pending ? (
                <LoaderCircle size={18} className="flex-shrink-0 animate-spin text-brand-700" aria-hidden="true" />
            ) : (
                <CheckCircle2 size={18} className="flex-shrink-0 text-emerald-700" aria-hidden="true" />
            )}
            <span>{status.message}</span>
        </div>
    );
}

function PersonalPlacePlacementPrompt({ message }) {
    return (
        <div
            role="status"
            aria-live="polite"
            data-personal-place-placement-prompt="true"
            className="pointer-events-none flex min-h-12 w-full items-center gap-3 rounded-xl border border-brand-200 bg-white/95 px-4 py-3 text-sm font-bold text-slate-800 shadow-lg backdrop-blur-sm"
        >
            <MapPin size={18} className="flex-shrink-0 text-brand-700" aria-hidden="true" />
            <span>{message}</span>
        </div>
    );
}

function OwnerEditContentMenu({
    onArrangeCategories,
    categoryCount = 0,
    onToggleShortDescription,
    shortDescriptionMode = false,
    onToggleAnnotations,
    annotationEditing = false,
    canEditAnnotations = false,
    annotationsReady = false,
    onToggleResourceRemoval,
    resourceRemovalMode = false,
    onTogglePinVisibility,
    pinVisibilityMode = false,
    inFlow = false,
}) {
    const { t } = useLocale();
    const menuId = useId();
    const rootRef = useRef(null);
    const menuRef = useRef(null);
    const triggerRef = useRef(null);
    const [open, setOpen] = useState(false);
    const contentModeActive = shortDescriptionMode
        || annotationEditing
        || pinVisibilityMode
        || resourceRemovalMode;

    const focusFirstAvailableItem = useCallback(() => {
        window.requestAnimationFrame(() => {
            menuRef.current?.querySelector('button:not(:disabled)')?.focus();
        });
    }, []);

    useEffect(() => {
        if (!open) return undefined;
        const handlePointerDown = (event) => {
            if (rootRef.current?.contains(event.target)) return;
            setOpen(false);
        };
        const handleKeyDown = (event) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            setOpen(false);
            triggerRef.current?.focus();
        };
        window.addEventListener('pointerdown', handlePointerDown);
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('pointerdown', handlePointerDown);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [open]);

    const runAction = useCallback((action) => {
        setOpen(false);
        action?.();
    }, []);

    return (
        <div ref={rootRef} className={`relative ${inFlow ? 'w-full' : ''}`} data-owner-edit-content-menu="true">
            <button
                ref={triggerRef}
                type="button"
                onClick={() => setOpen((current) => !current)}
                onKeyDown={(event) => {
                    if (event.key !== 'ArrowDown') return;
                    event.preventDefault();
                    setOpen(true);
                    focusFirstAvailableItem();
                }}
                className={`btn-ghost h-12 justify-center border px-3.5 text-sm sm:px-4 ${inFlow ? 'w-full' : ''} ${
                    open || contentModeActive
                        ? 'border-brand-600 bg-brand-50 text-brand-800'
                        : 'border-slate-200 text-slate-700'
                }`}
                aria-expanded={open}
                aria-haspopup="menu"
                aria-controls={menuId}
            >
                <AlignLeft size={16} aria-hidden="true" />
                {t('editContent')}
                <ChevronDown size={15} className={`transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>

            {open ? (
                <div
                    ref={menuRef}
                    id={menuId}
                    role="menu"
                    aria-label={t('editContent')}
                    className={`${inFlow ? 'mt-2 w-full' : 'absolute right-0 top-[calc(100%+8px)] z-[1140] w-64'} overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl`}
                >
                    <button
                        type="button"
                        role="menuitem"
                        onClick={() => runAction(onArrangeCategories)}
                        disabled={categoryCount < 1}
                        className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-bold text-slate-700 transition hover:bg-brand-50 focus:outline-none focus:ring-4 focus:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                        <ListOrdered size={17} className="text-brand-700" aria-hidden="true" />
                        {t('arrangeCategories')}
                    </button>
                    <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={pinVisibilityMode}
                        onClick={() => runAction(onTogglePinVisibility)}
                        className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-bold transition focus:outline-none focus:ring-4 focus:ring-brand-100 ${
                            pinVisibilityMode ? 'bg-brand-50 text-brand-800' : 'text-slate-700 hover:bg-brand-50'
                        }`}
                        data-owner-pin-visibility-mode="true"
                    >
                        <EyeOff size={17} className="text-brand-700" aria-hidden="true" />
                        {t('hideMapPins')}
                    </button>
                    <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={shortDescriptionMode}
                        onClick={() => runAction(onToggleShortDescription)}
                        className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-bold transition focus:outline-none focus:ring-4 focus:ring-brand-100 ${
                            shortDescriptionMode ? 'bg-brand-50 text-brand-800' : 'text-slate-700 hover:bg-brand-50'
                        }`}
                    >
                        <AlignLeft size={17} className="text-brand-700" aria-hidden="true" />
                        {t('addShortDescription')}
                    </button>
                    <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={annotationEditing}
                        onClick={() => runAction(onToggleAnnotations)}
                        disabled={!canEditAnnotations || !annotationsReady}
                        className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-bold transition focus:outline-none focus:ring-4 focus:ring-brand-100 disabled:cursor-wait disabled:opacity-45 ${
                            annotationEditing ? 'bg-brand-50 text-brand-800' : 'text-slate-700 hover:bg-brand-50'
                        }`}
                    >
                        <PenLine size={17} className="text-brand-700" aria-hidden="true" />
                        {t('mapStudioAnnotate')}
                    </button>
                    <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={resourceRemovalMode}
                        onClick={() => runAction(onToggleResourceRemoval)}
                        className={`mt-1 flex min-h-11 w-full items-center gap-3 border-t border-slate-100 px-3 py-2 text-left text-sm font-bold transition focus:outline-none focus:ring-4 focus:ring-red-100 ${
                            resourceRemovalMode
                                ? 'rounded-xl bg-red-50 text-red-700'
                                : 'rounded-b-xl text-red-700 hover:bg-red-50'
                        }`}
                        data-owner-resource-removal-mode="true"
                    >
                        <Trash2 size={17} className="text-red-600" aria-hidden="true" />
                        {t('removeResources')}
                    </button>
                </div>
            ) : null}
        </div>
    );
}

function OwnerHeader({
    directory,
    query,
    onQueryChange,
    anchorState,
    actionError,
    onAddAssets,
    onArrangeCategories,
    categoryCount = 0,
    onAddPersonalPlace,
    personalPlacePickerActive = false,
    onToggleShortDescription,
    shortDescriptionMode = false,
    onToggleAnnotations,
    annotationEditing = false,
    canEditAnnotations = false,
    annotationsReady = false,
    onToggleResourceRemoval,
    resourceRemovalMode = false,
    onTogglePinVisibility,
    pinVisibilityMode = false,
    onEditLayout,
    editLayoutDisabled = false,
    onEditDetails,
    onOpenPrintView,
    onOpenShare,
    renderPdfExportButton,
}) {
    const { t } = useLocale();
    const compactActionClassName = 'h-12 justify-center px-3.5 text-sm sm:w-auto sm:px-4';

    return (
        <div className="rounded-[28px] border border-slate-200 bg-white p-4 shadow-sm sm:rounded-[32px] sm:p-5 xl:p-6">
            <div className="flex flex-col gap-5">
                {/* Row 1: Title and Actions */}
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-2">
                            <h1 className="truncate text-[1.8rem] font-extrabold tracking-tight text-slate-900 sm:text-[2rem]">
                                {directory.name}
                            </h1>
                            <button
                                type="button"
                                onClick={onEditDetails}
                                className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-brand-800 focus:outline-none focus:ring-4 focus:ring-brand-100"
                                aria-label={t('editMapDetails')}
                                title={t('editMapDetails')}
                                data-owner-map-title-edit="true"
                            >
                                <Pencil size={18} aria-hidden="true" />
                            </button>
                        </div>
                        {directory.description ? (
                            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
                                {directory.description}
                            </p>
                        ) : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2" data-owner-map-toolbar="true">
                        <button type="button" onClick={onAddAssets} className={`btn-primary min-w-[172px] ${compactActionClassName}`}>
                            <Plus size={16} />
                            {t('manageResources')}
                        </button>
                        <button type="button" onClick={onAddPersonalPlace} className={`btn-ghost ${compactActionClassName} border border-slate-200 text-slate-700`} aria-pressed={personalPlacePickerActive}>
                            <Plus size={16} />
                            {personalPlacePickerActive ? t('cancelAddPersonalPlace') : t('personalPlace')}
                        </button>
                        <OwnerEditContentMenu
                            onArrangeCategories={onArrangeCategories}
                            categoryCount={categoryCount}
                            onToggleShortDescription={onToggleShortDescription}
                            shortDescriptionMode={shortDescriptionMode}
                            onToggleAnnotations={onToggleAnnotations}
                            annotationEditing={annotationEditing}
                            canEditAnnotations={canEditAnnotations}
                            annotationsReady={annotationsReady}
                            onToggleResourceRemoval={onToggleResourceRemoval}
                            resourceRemovalMode={resourceRemovalMode}
                            onTogglePinVisibility={onTogglePinVisibility}
                            pinVisibilityMode={pinVisibilityMode}
                        />
                        <button type="button" onClick={onEditLayout} disabled={editLayoutDisabled} className={`btn-ghost ${compactActionClassName} border border-slate-200 text-slate-700 disabled:cursor-wait disabled:opacity-45`} aria-haspopup="dialog" aria-controls={`map-studio-design-settings-${directory.id}`}>
                            <SlidersHorizontal size={16} aria-hidden="true" />
                            {t('editLayout')}
                        </button>
                        <button type="button" onClick={onOpenPrintView} className={`btn-ghost ${compactActionClassName} border border-slate-200 text-slate-700`}>
                            <Printer size={16} />
                            {t('print')}
                        </button>
                        {renderPdfExportButton?.(`h-12 justify-center px-3.5 text-sm sm:w-auto sm:px-4`)}
                        <button type="button" onClick={onOpenShare} className={`btn-ghost ${compactActionClassName} border border-slate-200 text-slate-700`}>
                            <Link2 size={16} />
                            {t('share')}
                        </button>
                    </div>
                </div>

                {/* Row 2: Navigation, Search, and Distance */}
                <div className="grid gap-4 lg:grid-cols-[auto_minmax(320px,1fr)_auto] lg:items-center">
                    <Link
                        to="/my-directory?section=my-maps"
                        className="btn-ghost h-12 flex-shrink-0 justify-center border border-slate-200 px-4 text-sm font-semibold text-brand-700 shadow-sm transition hover:bg-brand-50"
                    >
                        <ArrowLeft size={16} />
                        {t('myMaps')}
                    </Link>

                    <DirectorySearchBar
                        value={query}
                        onChange={onQueryChange}
                        inputId="directory-search-desktop"
                        placeholder={t('searchThisMap')}
                        compact
                        className="min-w-0"
                    />

                    <DirectoryDistanceControls anchorState={anchorState} compact className="min-w-0 lg:min-w-[520px]" />
                </div>

                {actionError ? (
                    <p className="text-sm font-medium text-red-600">{actionError}</p>
                ) : null}
                {personalPlacePickerActive ? (
                    <p className="text-sm font-semibold text-brand-700">{t('personalPlaceMapHint')}</p>
                ) : null}
            </div>
        </div>
    );
}

function MyMapMobileControls({
    directory,
    query,
    onQueryChange,
    anchorState,
    onAddAssets,
    onArrangeCategories,
    categoryCount = 0,
    onAddPersonalPlace,
    personalPlacePickerActive = false,
    onToggleShortDescription,
    shortDescriptionMode = false,
    onToggleAnnotations,
    annotationEditing = false,
    canEditAnnotations = false,
    annotationsReady = false,
    onToggleResourceRemoval,
    resourceRemovalMode = false,
    onTogglePinVisibility,
    pinVisibilityMode = false,
    onEditLayout,
    editLayoutDisabled = false,
    onEditDetails,
    onOpenPrintView,
    onOpenShare,
    renderPdfExportButton,
    mapStudioPanel = null,
    compactOverlay = false,
    desktopMapFirst = false,
    onDesktopMapStudio = null,
}) {
    const { t } = useLocale();
    const editingCanvas = useOwnerMapEditingCanvas();
    const [open, setOpen] = useState(false);
    const [studioOpen, setStudioOpen] = useState(false);
    const canvasStudioOpen = Boolean(editingCanvas?.active && editingCanvas.panel === 'studio');
    const studioVisible = studioOpen || canvasStudioOpen;
    const studioDialogRef = useRef(null);
    const headerClassName = compactOverlay
        ? 'sticky top-[56px] z-[1100] flex h-11 items-center border-b border-slate-200 bg-slate-50/95 px-4 shadow-[0_12px_24px_-24px_rgba(15,23,42,0.45)] backdrop-blur sm:top-[64px] sm:h-12 sm:px-6 xl:hidden disable-font-scaling'
        : 'sticky top-[56px] z-30 -mx-4 flex h-[60px] items-center border-b border-slate-200 bg-slate-50 px-6 backdrop-blur sm:top-[64px] sm:-mx-6 sm:h-[68px] xl:hidden disable-font-scaling';
    const menuButtonClassName = compactOverlay
        ? 'inline-flex h-8 w-10 flex-shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-slate-700 shadow-sm transition hover:bg-white active:scale-95 sm:h-9 sm:w-11'
        : 'inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm active:scale-95 transition-transform';

    const closeDrawer = useCallback(() => {
        setOpen(false);
    }, []);

    const runDrawerAction = useCallback((action) => {
        closeDrawer();
        window.requestAnimationFrame(() => {
            action?.();
        });
    }, [closeDrawer]);

    const openMapStudio = useCallback(() => {
        setOpen(false);
        if (onDesktopMapStudio) { window.requestAnimationFrame(onDesktopMapStudio); return; }
        window.requestAnimationFrame(() => setStudioOpen(true));
    }, [onDesktopMapStudio]);

    const openMapStudioLayout = useCallback(() => {
        setOpen(false);
        if (onDesktopMapStudio) {
            window.requestAnimationFrame(() => {
                onDesktopMapStudio();
                window.requestAnimationFrame(() => onEditLayout?.());
            });
            return;
        }
        window.requestAnimationFrame(() => {
            setStudioOpen(true);
            window.requestAnimationFrame(() => onEditLayout?.());
        });
    }, [onEditLayout, onDesktopMapStudio]);

    const returnToMapOptions = useCallback(() => {
        setStudioOpen(false);
        window.requestAnimationFrame(() => setOpen(true));
    }, []);

    useEffect(() => {
        if (!studioOpen) return undefined;
        const previousOverflow = document.body.style.overflow;
        const handleKeyDown = (event) => {
            if (event.defaultPrevented || event.key !== 'Escape') return;
            event.preventDefault();
            setStudioOpen(false);
        };
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', handleKeyDown);
        window.requestAnimationFrame(() => studioDialogRef.current?.focus());
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [studioOpen]);

    return (
        <>
            <div className={headerClassName} style={desktopMapFirst ? { display: 'flex' } : undefined} data-owner-map-mobile-header="true">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                    <button
                        type="button"
                        onClick={() => setOpen(true)}
                        className={menuButtonClassName}
                        aria-label={t('openMapControls')}
                    >
                        <Menu size={compactOverlay ? 18 : 20} strokeWidth={compactOverlay ? 2.3 : 2} />
                    </button>

                    <div className="flex min-w-0 flex-1 items-center gap-1">
                        <p className={`${compactOverlay ? 'text-[15px] sm:text-base' : 'text-base sm:text-[17px]'} min-w-0 flex-1 truncate font-bold text-slate-900`}>{directory.name}</p>
                        <button
                            type="button"
                            onClick={onEditDetails}
                            className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-white focus:outline-none focus:ring-4 focus:ring-brand-100"
                            aria-label={t('editMapDetails')}
                            title={t('editMapDetails')}
                            data-owner-map-title-edit="true"
                        >
                            <Pencil size={17} aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </div>

            <Drawer.Root direction="left" open={open} onOpenChange={setOpen}>
                <Drawer.Portal>
                    <Drawer.Overlay className="fixed inset-0 z-[1200] bg-slate-950/35 xl:hidden" style={desktopMapFirst ? { display: 'block' } : undefined} />
                    <Drawer.Content
                        className="fixed bottom-0 left-0 top-[56px] z-[1210] flex w-[min(92vw,380px)] flex-col border-r bg-white shadow-2xl sm:top-[64px] xl:hidden"
                        style={{
                            display: desktopMapFirst ? 'flex' : undefined,
                            borderColor: 'var(--color-border)',
                            background: 'linear-gradient(180deg, #ffffff 0%, #f6fcfb 100%)',
                        }}
                    >
                        <Drawer.Title className="sr-only">{t('mapOptions')}</Drawer.Title>
                        <Drawer.Description className="sr-only">
                            {t('mapOptionsDescription')}
                        </Drawer.Description>

                        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-4">
                            <div className="flex min-w-0 flex-1 items-center gap-1">
                                <h2 className="min-w-0 flex-1 truncate text-[17px] font-bold text-slate-900">{directory.name}</h2>
                                <button
                                    type="button"
                                    onClick={() => runDrawerAction(onEditDetails)}
                                    className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 focus:outline-none focus:ring-4 focus:ring-brand-100"
                                    aria-label={t('editMapDetails')}
                                    title={t('editMapDetails')}
                                >
                                    <Pencil size={17} aria-hidden="true" />
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={closeDrawer}
                                aria-label={t('closeMapOptions')}
                                className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4" data-mobile-map-options-panel="true">
                            <Link
                                to="/my-directory?section=my-maps"
                                onClick={closeDrawer}
                                className="inline-flex items-center gap-2 self-start px-1 text-sm font-semibold text-brand-700 transition hover:text-brand-800"
                            >
                                <ArrowLeft size={16} />
                                {t('backToMyMaps')}
                            </Link>

                            <div className="mt-4 space-y-2">
                                <button type="button" onClick={() => runDrawerAction(onAddAssets)} className="btn-primary h-12 w-full justify-center px-4 text-sm">
                                    <Plus size={16} />
                                    {t('manageResources')}
                                </button>
                                <button type="button" onClick={() => runDrawerAction(onAddPersonalPlace)} className="btn-ghost h-12 w-full justify-center border border-slate-200 px-4 text-sm text-slate-700">
                                    <Plus size={16} />
                                    {personalPlacePickerActive ? t('cancelAddPersonalPlace') : t('personalPlace')}
                                </button>
                                <OwnerEditContentMenu
                                    onArrangeCategories={() => runDrawerAction(onArrangeCategories)}
                                    categoryCount={categoryCount}
                                    onToggleShortDescription={() => runDrawerAction(onToggleShortDescription)}
                                    shortDescriptionMode={shortDescriptionMode}
                                    onToggleAnnotations={() => runDrawerAction(onToggleAnnotations)}
                                    annotationEditing={annotationEditing}
                                    canEditAnnotations={canEditAnnotations}
                                    annotationsReady={annotationsReady}
                                    onToggleResourceRemoval={() => runDrawerAction(onToggleResourceRemoval)}
                                    resourceRemovalMode={resourceRemovalMode}
                                    onTogglePinVisibility={() => runDrawerAction(onTogglePinVisibility)}
                                    pinVisibilityMode={pinVisibilityMode}
                                    inFlow
                                />
                                <button
                                    type="button"
                                    onClick={openMapStudio}
                                    disabled={!mapStudioPanel}
                                    className="btn-ghost h-12 w-full justify-center border border-slate-200 px-4 text-sm text-slate-700 disabled:cursor-wait disabled:opacity-45"
                                    aria-expanded={studioOpen}
                                    aria-controls={`mobile-map-studio-${directory.id}`}
                                    data-mobile-map-studio-trigger="true"
                                >
                                    <Layers3 size={16} aria-hidden="true" />
                                    {t('mapStudioTitle')}
                                </button>
                                <button type="button" onClick={openMapStudioLayout} disabled={editLayoutDisabled} className="btn-ghost h-12 w-full justify-center border border-slate-200 px-4 text-sm text-slate-700 disabled:cursor-wait disabled:opacity-45" aria-haspopup="dialog" aria-controls={`map-studio-design-settings-${directory.id}`}>
                                    <SlidersHorizontal size={16} aria-hidden="true" />
                                    {t('editLayout')}
                                </button>
                                <button type="button" onClick={() => runDrawerAction(onOpenPrintView)} className="btn-ghost h-12 w-full justify-center border border-slate-200 px-4 text-sm text-slate-700">
                                    <Printer size={16} />
                                    {t('print')}
                                </button>
                                {renderPdfExportButton?.('h-12 w-full justify-center px-4 text-sm')}
                                <button type="button" onClick={() => runDrawerAction(onOpenShare)} className="btn-ghost h-12 w-full justify-center border border-slate-200 px-4 text-sm text-slate-700">
                                    <Link2 size={16} />
                                    {t('share')}
                                </button>
                            </div>

                            <div className="mt-4 space-y-4 pb-4">
                                <DirectorySearchBar
                                    value={query}
                                    onChange={onQueryChange}
                                    inputId="directory-search-mobile"
                                    compact
                                    className="min-w-0"
                                />
                                <DirectoryDistanceControls
                                    anchorState={anchorState}
                                    compact
                                    compactLayout="stacked"
                                    className="min-w-0"
                                />
                            </div>
                        </div>

                    </Drawer.Content>
                </Drawer.Portal>
            </Drawer.Root>

            <button
                type="button"
                aria-label={t('closeMapOptions')}
                aria-hidden={!studioOpen}
                tabIndex={-1}
                onClick={() => setStudioOpen(false)}
                className={`fixed inset-0 z-[1200] bg-slate-950/35 transition-opacity xl:hidden ${studioOpen ? 'pointer-events-auto visible opacity-100' : 'pointer-events-none invisible opacity-0'}`}
                style={desktopMapFirst ? { display: 'block' } : undefined}
            />
            <section
                ref={studioDialogRef}
                id={`mobile-map-studio-${directory.id}`}
                role={canvasStudioOpen ? 'region' : 'dialog'}
                aria-modal={studioOpen ? 'true' : undefined}
                aria-label={t('mapStudioTitle')}
                aria-hidden={!studioVisible}
                inert={studioVisible ? undefined : true}
                tabIndex={-1}
                className={`fixed bottom-0 left-0 top-[56px] z-[1210] flex w-[min(92vw,380px)] flex-col border-r border-slate-200 bg-white shadow-2xl transition-[transform,visibility] duration-200 sm:top-[64px] xl:hidden ${studioVisible ? 'pointer-events-auto visible translate-x-0' : 'pointer-events-none invisible -translate-x-full'}`}
                data-mobile-map-studio-panel="true"
                style={desktopMapFirst ? { display: 'flex' } : undefined}
            >
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-4">
                    <button
                        type="button"
                        onClick={returnToMapOptions}
                        className="inline-flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl px-2 text-left text-[17px] font-bold text-slate-900 transition hover:bg-slate-100 focus:outline-none focus:ring-4 focus:ring-brand-100"
                        aria-label={t('mapOptions')}
                    >
                        <ArrowLeft size={18} className="flex-shrink-0" aria-hidden="true" />
                        <span className="truncate">{t('mapStudioTitle')}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setStudioOpen(false)}
                        aria-label={t('closeMapOptions')}
                        className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600"
                    >
                        <X size={18} />
                    </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto p-3">
                    {mapStudioPanel}
                </div>
            </section>
        </>
    );
}

function EmptyOwnerDirectory({ onAddAssets, onAddPersonalPlace }) {
    const { t } = useLocale();
    return (
        <div className="rounded-[32px] border border-dashed border-slate-200 bg-slate-50 px-6 py-16 text-center">
            <h2 className="text-2xl font-bold text-slate-900">{t('mapNoResourcesTitle')}</h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-slate-500">
                {t('mapNoResourcesDescription')}
            </p>
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <button type="button" onClick={onAddAssets} className="btn-primary inline-flex justify-center">
                    <Plus size={16} />
                    {t('addFromMyDirectory')}
                </button>
                <button type="button" onClick={onAddPersonalPlace} className="btn-ghost inline-flex justify-center border border-slate-200 text-slate-700">
                    <MapPin size={16} />
                    {t('addPersonalPlace')}
                </button>
            </div>
        </div>
    );
}

function formatPersonalPlaceCoordinate(value) {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed.toFixed(7) : '';
}

function extractPostalCodeFromText(value) {
    const match = String(value || '').match(/\b(\d{6})\b/);
    return match?.[1] || '';
}

function PersonalPlaceModal({
    open,
    draft,
    submitting = false,
    error = '',
    onClose,
    onSubmit,
}) {
    const { t } = useLocale();
    const [form, setForm] = useState({
        name: '',
        categoryLabel: '',
        address: '',
        postalCode: '',
        lat: '',
        lng: '',
        shortDescription: '',
    });
    const [lookupQuery, setLookupQuery] = useState('');
    const [lookupBusy, setLookupBusy] = useState(false);
    const [lookupError, setLookupError] = useState('');

    useEffect(() => {
        if (!open) return;
        setForm({
            name: draft?.name || '',
            categoryLabel: draft?.categoryLabel || '',
            address: draft?.address || '',
            postalCode: draft?.postalCode || '',
            lat: formatPersonalPlaceCoordinate(draft?.lat),
            lng: formatPersonalPlaceCoordinate(draft?.lng),
            shortDescription: draft?.shortDescription || draft?.note || '',
        });
        setLookupQuery(draft?.postalCode || draft?.address || '');
        setLookupError('');
    }, [draft, open]);

    if (!open) return null;

    const isEditing = Boolean(draft?.id);
    const parsedLat = Number.parseFloat(form.lat);
    const parsedLng = Number.parseFloat(form.lng);
    const canSubmit = Boolean(form.name.trim())
        && Number.isFinite(parsedLat)
        && Number.isFinite(parsedLng)
        && !submitting;

    function updateField(field, value) {
        setForm((current) => ({ ...current, [field]: value }));
    }

    async function handleLookup() {
        const query = String(lookupQuery || form.postalCode || form.address || '').trim();
        if (!query) return;
        setLookupBusy(true);
        setLookupError('');
        try {
            const result = await searchOneMap(query);
            if (!result) {
                setLookupError(t('personalPlaceLookupFailed'));
                return;
            }
            const nextAddress = result.address || form.address;
            const nextPostalCode = result.postalCode || extractPostalCodeFromText(nextAddress) || form.postalCode;
            setForm((current) => ({
                ...current,
                address: nextAddress,
                postalCode: nextPostalCode,
                lat: formatPersonalPlaceCoordinate(result.lat),
                lng: formatPersonalPlaceCoordinate(result.lng),
                name: current.name || result.name || '',
            }));
        } catch (err) {
            console.error(err);
            setLookupError(t('personalPlaceLookupFailed'));
        } finally {
            setLookupBusy(false);
        }
    }

    function handleSubmit(event) {
        event.preventDefault();
        if (!canSubmit) return;
        onSubmit?.({
            id: draft?.id || null,
            name: form.name.trim(),
            categoryLabel: form.categoryLabel.trim(),
            address: form.address.trim(),
            postalCode: form.postalCode.trim(),
            lat: parsedLat,
            lng: parsedLng,
            shortDescription: form.shortDescription.trim(),
        });
    }

    return (
        <div
            className="fixed inset-0 z-[1400] flex items-end bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:justify-center sm:p-6"
            role="presentation"
            onClick={() => {
                if (!submitting) onClose?.();
            }}
        >
            <section
                className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:max-w-2xl sm:rounded-[28px]"
                role="dialog"
                aria-modal="true"
                aria-label={isEditing ? t('editPersonalPlace') : t('addPersonalPlace')}
                onClick={(event) => event.stopPropagation()}
            >
                <header className="flex flex-shrink-0 items-center gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
                    <span className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                        <MapPin size={19} strokeWidth={2.2} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="text-base font-black leading-tight text-slate-900">
                            {isEditing ? t('editPersonalPlace') : t('addPersonalPlace')}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold leading-5 text-slate-500">{t('personalPlacePrivateHelp')}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:cursor-wait disabled:opacity-60"
                        aria-label={t('close')}
                    >
                        <X size={19} />
                    </button>
                </header>

                <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
                    <div className="space-y-4">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                            <label htmlFor="personal-place-lookup" className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                                {t('personalPlaceLookupLabel')}
                            </label>
                            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                                <input
                                    id="personal-place-lookup"
                                    type="text"
                                    value={lookupQuery}
                                    onChange={(event) => setLookupQuery(event.target.value)}
                                    placeholder={t('personalPlaceLookupPlaceholder')}
                                    className="input-field min-h-11 flex-1"
                                />
                                <button
                                    type="button"
                                    onClick={handleLookup}
                                    disabled={lookupBusy}
                                    className="btn-ghost min-h-11 justify-center border border-slate-200 px-4 text-sm text-slate-700 disabled:cursor-wait disabled:opacity-60"
                                >
                                    <Search size={16} />
                                    {lookupBusy ? t('loadingPage') : t('findLocation')}
                                </button>
                            </div>
                            {lookupError ? <p className="mt-2 text-xs font-semibold text-red-600">{lookupError}</p> : null}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className="space-y-1.5 sm:col-span-2">
                                <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{t('personalPlaceName')}</span>
                                <input
                                    type="text"
                                    value={form.name}
                                    onChange={(event) => updateField('name', event.target.value)}
                                    maxLength={160}
                                    required
                                    className="input-field min-h-11"
                                    placeholder={t('personalPlaceNamePlaceholder')}
                                />
                            </label>
                            <label className="space-y-1.5">
                                <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{t('personalPlaceCategory')}</span>
                                <input
                                    type="text"
                                    value={form.categoryLabel}
                                    onChange={(event) => updateField('categoryLabel', event.target.value)}
                                    maxLength={120}
                                    className="input-field min-h-11"
                                    placeholder={t('personalPlaceCategoryPlaceholder')}
                                />
                            </label>
                            <label className="space-y-1.5">
                                <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{t('personalPlacePostalCode')}</span>
                                <input
                                    type="text"
                                    value={form.postalCode}
                                    onChange={(event) => updateField('postalCode', event.target.value)}
                                    maxLength={20}
                                    inputMode="numeric"
                                    className="input-field min-h-11"
                                    placeholder="680153"
                                />
                            </label>
                            <label className="space-y-1.5 sm:col-span-2">
                                <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{t('personalPlaceAddress')}</span>
                                <input
                                    type="text"
                                    value={form.address}
                                    onChange={(event) => updateField('address', event.target.value)}
                                    maxLength={500}
                                    className="input-field min-h-11"
                                    placeholder={t('personalPlaceAddressPlaceholder')}
                                />
                            </label>
                            <label className="space-y-1.5">
                                <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{t('latitude')}</span>
                                <input
                                    type="number"
                                    step="0.0000001"
                                    value={form.lat}
                                    onChange={(event) => updateField('lat', event.target.value)}
                                    required
                                    className="input-field min-h-11"
                                />
                            </label>
                            <label className="space-y-1.5">
                                <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{t('longitude')}</span>
                                <input
                                    type="number"
                                    step="0.0000001"
                                    value={form.lng}
                                    onChange={(event) => updateField('lng', event.target.value)}
                                    required
                                    className="input-field min-h-11"
                                />
                            </label>
                            <label className="space-y-1.5 sm:col-span-2">
                                <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{t('personalPlaceShortDescription')}</span>
                                <textarea
                                    value={form.shortDescription}
                                    onChange={(event) => updateField('shortDescription', event.target.value)}
                                    maxLength={240}
                                    rows={2}
                                    className="input-field min-h-[76px] resize-y"
                                    placeholder={t('personalPlaceShortDescriptionPlaceholder')}
                                />
                            </label>
                        </div>

                        {error ? <p className="text-sm font-semibold text-red-600">{error}</p> : null}

                        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={submitting}
                                className="btn-ghost min-h-11 justify-center border border-slate-200 px-4 text-sm text-slate-700 disabled:cursor-wait disabled:opacity-60"
                            >
                                {t('cancel')}
                            </button>
                            <button
                                type="submit"
                                disabled={!canSubmit}
                                className="btn-primary min-h-11 justify-center px-4 text-sm disabled:cursor-wait disabled:opacity-60"
                            >
                                {submitting ? t('saving') : t('save')}
                            </button>
                        </div>
                    </div>
                </form>
            </section>
        </div>
    );
}

function applyResourceNotesToDirectory(directory, resourceType, resourceId, notes) {
    if (!directory) return directory;
    const matchesResource = (item) => item?.resourceType === resourceType && Number(item?.resourceId) === Number(resourceId);
    const patchItem = (item) => (matchesResource(item) ? { ...item, notes: {
        ...notes, ...(item.notes?.images ? { images: item.notes.images } : {}),
    } } : item);

    return {
        ...directory,
        assets: (directory.assets || []).map(patchItem),
        personalPlaces: (directory.personalPlaces || []).map(patchItem),
        places: (directory.places || []).map((place) => ({
            ...place,
            rows: (place.rows || []).map(patchItem),
        })),
    };
}

function applyResourceShortDescriptorToDirectory(directory, resourceType, resourceId, descriptorPatch) {
    if (!directory) return directory;
    const matchesResource = (item) => item?.resourceType === resourceType
        && Number(item?.resourceId) === Number(resourceId);
    const {
        shortDescriptor,
        shortDescriptorTextColor,
        shortDescriptorHighlightColor,
        shortDescriptors = [],
    } = descriptorPatch;

    return {
        ...directory,
        assets: (directory.assets || []).map((asset) => (
            matchesResource(asset) ? {
                ...asset,
                shortDescriptor,
                shortDescriptorTextColor,
                shortDescriptorHighlightColor,
                shortDescriptors,
            } : asset
        )),
        personalPlaces: (directory.personalPlaces || []).map((place) => (
            matchesResource(place) ? {
                ...place,
                shortDescription: shortDescriptor,
                shortDescriptor,
                shortDescriptorTextColor,
                shortDescriptorHighlightColor,
                shortDescriptors,
            } : place
        )),
        places: (directory.places || []).map((place) => ({
            ...place,
            rows: (place.rows || []).map((row) => (
                matchesResource(row) ? {
                    ...row,
                    mapShortDescriptor: shortDescriptor,
                    mapShortDescriptorTextColor: shortDescriptorTextColor,
                    mapShortDescriptorHighlightColor: shortDescriptorHighlightColor,
                    mapShortDescriptors: shortDescriptors,
                } : row
            )),
        })),
    };
}

function normalizeCategoryMetaKey(value) {
    if (value === undefined || value === null) return '';
    return String(value).trim().toLowerCase();
}

function normalizeMapAddress(value) {
    const text = String(value || '').trim();
    return text || '';
}

function buildSubCategoryMetaLookup(subcategories = []) {
    const lookup = new Map();

    (Array.isArray(subcategories) ? subcategories : []).forEach((subcategory) => {
        const key = normalizeCategoryMetaKey(subcategory?.name);
        if (!key) return;
        lookup.set(key, {
            color: subcategory?.color || null,
            iconUrl: subcategory?.iconUrl || null,
        });
    });

    return lookup;
}

function applySubCategoryMetaToRow(row, lookup) {
    if (!row || !lookup.size) return row;
    const categoryMeta = lookup.get(normalizeCategoryMetaKey(row.iconKey || row.subCategory));
    const mapCategoryMeta = lookup.get(normalizeCategoryMetaKey(row.mapIconKey || row.mapSubCategory || row.mapCategoryLabel));
    if (!categoryMeta && !mapCategoryMeta) return row;
    const nextCategoryColor = row.categoryColor || categoryMeta?.color || null;
    const nextCategoryIconUrl = row.categoryIconUrl || categoryMeta?.iconUrl || null;
    const nextMapCategoryColor = row.mapCategoryColor || mapCategoryMeta?.color || null;
    const nextMapCategoryIconUrl = row.mapCategoryIconUrl || mapCategoryMeta?.iconUrl || null;

    if (
        nextCategoryColor === (row.categoryColor || null)
        && nextCategoryIconUrl === (row.categoryIconUrl || null)
        && nextMapCategoryColor === (row.mapCategoryColor || null)
        && nextMapCategoryIconUrl === (row.mapCategoryIconUrl || null)
    ) {
        return row;
    }

    return {
        ...row,
        categoryColor: nextCategoryColor,
        categoryIconUrl: nextCategoryIconUrl,
        ...(row.mapSubCategory || row.mapCategoryLabel || row.mapIconKey ? {
            mapCategoryColor: nextMapCategoryColor,
            mapCategoryIconUrl: nextMapCategoryIconUrl,
        } : {}),
    };
}

function applySubCategoryMetaToDirectory(directory, subcategories = []) {
    if (!directory) return directory;
    const lookup = buildSubCategoryMetaLookup(subcategories);
    if (!lookup.size) return directory;

    return {
        ...directory,
        assets: (directory.assets || []).map((asset) => applySubCategoryMetaToRow(asset, lookup)),
        places: (directory.places || []).map((place) => ({
            ...place,
            rows: (place.rows || []).map((row) => applySubCategoryMetaToRow(row, lookup)),
        })),
    };
}

function getMissingHardAddressIds(directory) {
    const ids = new Set();

    (directory?.places || []).forEach((place) => {
        if (normalizeMapAddress(place?.address)) return;
        (place?.rows || []).forEach((row) => {
            if (row?.resourceType !== 'hard' || row?.status === 'unavailable') return;
            const id = Number(row.resourceId);
            if (Number.isInteger(id) && id > 0) {
                ids.add(id);
            }
        });
    });

    return [...ids];
}

function applyHardAddressBackfillsToDirectory(directory, addressByHardAssetId) {
    if (!directory || !addressByHardAssetId?.size) return directory;

    return {
        ...directory,
        places: (directory.places || []).map((place) => {
            const hardRow = (place.rows || []).find((row) => row?.resourceType === 'hard' && addressByHardAssetId.has(Number(row.resourceId)));
            const backfilledAddress = hardRow ? addressByHardAssetId.get(Number(hardRow.resourceId)) : '';
            const nextAddress = normalizeMapAddress(place.address) || backfilledAddress || null;
            let changed = nextAddress !== (place.address || null);
            const nextRows = (place.rows || []).map((row) => {
                if (row?.resourceType !== 'hard') return row;
                const rowAddress = addressByHardAssetId.get(Number(row.resourceId));
                if (!rowAddress || normalizeMapAddress(row.address)) return row;
                changed = true;
                return {
                    ...row,
                    address: rowAddress,
                };
            });

            if (!changed) return place;

            return {
                ...place,
                address: nextAddress,
                rows: nextRows,
            };
        }),
    };
}

async function backfillMissingHardPlaceAddresses(directory) {
    const missingHardAddressIds = getMissingHardAddressIds(directory);
    if (!missingHardAddressIds.length) return directory;

    const details = await Promise.all(
        missingHardAddressIds.map((id) => api.getHardAsset(id, { suppressAuthExpired: true }).catch(() => null)),
    );
    const addressByHardAssetId = new Map();
    details.forEach((detail, index) => {
        const address = normalizeMapAddress(detail?.address);
        if (address) {
            addressByHardAssetId.set(missingHardAddressIds[index], address);
        }
    });

    return applyHardAddressBackfillsToDirectory(directory, addressByHardAssetId);
}

async function backfillGroupFocusPlaceKeys(directory) {
    const resourceIds = getGroupFocusFallbackResourceIds(directory);
    if (!resourceIds.length) return directory;

    const details = await Promise.all(
        resourceIds.map((id) => api.getSoftAsset(id, { suppressAuthExpired: true }).catch(() => null)),
    );
    const groupDetailsByResourceId = new Map();
    details.forEach((detail, index) => {
        if (detail?.assetMode === 'group') {
            groupDetailsByResourceId.set(resourceIds[index], detail);
        }
    });

    return mergeGroupFocusDetailsIntoDirectory(directory, groupDetailsByResourceId);
}

function createTownMapManifestState(status = 'idle') {
    return {
        status,
        sourceType: 'none',
        index: null,
        manifest: null,
        activeSurfaceId: '',
        activeAssetBaseUrl: '',
        activeManifestStatus: status,
        manifestsById: {},
    };
}

function isTownMapManifestStateError(state) {
    return state?.status === 'error' || state?.activeManifestStatus === 'error';
}

function isTownMapManifestStateLoading(state) {
    return state?.status === 'loading' || state?.activeManifestStatus === 'loading';
}

function isTownMapPointCoveredByState(point, state) {
    if (!point || !state) return false;
    if (state.index?.surfaces?.length) {
        return state.index.surfaces.some((surface) => (
            isPointWithinWsenBounds(point, surface.bounds?.surface || surface.bounds?.nominal)
        ));
    }
    return isPointWithinWsenBounds(point, state.manifest?.bounds?.nominal);
}

function buildTownMapSelectionKey({ style, surfaceId, viewportBounds, points }) {
    const viewportKey = Array.isArray(viewportBounds)
        ? viewportBounds.map((value) => Number(value).toFixed(6)).join(',')
        : '';
    const pointsKey = Array.isArray(points)
        ? points
            .map((point) => `${point.id || ''}:${Number(point.lat).toFixed(6)},${Number(point.lng).toFixed(6)}`)
            .join('|')
        : '';
    return `${style || ''}:${surfaceId || ''}:${viewportKey}:${pointsKey}`;
}

function useTownMapOverviewManifestStates({
    enabled,
    viewportBounds,
    coveragePoints,
    focusSurfaceId,
    reloadVersion = 0,
}) {
    const [states, setStates] = useState({
        [CAREAROUND_MAP_STYLE_DEFAULT]: createTownMapManifestState(),
        [CAREAROUND_MAP_STYLE_GRAY]: createTownMapManifestState(),
    });
    const selectionKeyRef = useRef({});

    useEffect(() => {
        if (!enabled) return undefined;

        selectionKeyRef.current = {};
        const controller = new AbortController();
        const assetBaseUrls = {
            [CAREAROUND_MAP_STYLE_DEFAULT]: TOWN_MAP_OVERVIEW_ASSET_BASE_URL,
            [CAREAROUND_MAP_STYLE_GRAY]: TOWN_MAP_GRAY_OVERVIEW_ASSET_BASE_URL,
        };
        setStates(Object.fromEntries(
            Object.entries(assetBaseUrls).map(([style, assetBaseUrl]) => [
                style,
                createTownMapManifestState(assetBaseUrl ? 'loading' : 'error'),
            ]),
        ));

        Object.entries(assetBaseUrls).forEach(([style, assetBaseUrl]) => {
            if (!assetBaseUrl) return;
            fetchFixedTownSurfaceSource(assetBaseUrl, { signal: controller.signal })
                .then((source) => {
                    setStates((current) => ({
                        ...current,
                        [style]: source.type === 'index'
                            ? {
                                ...createTownMapManifestState('ready'),
                                sourceType: 'index',
                                index: source.index,
                                activeManifestStatus: 'idle',
                            }
                            : {
                                ...createTownMapManifestState('ready'),
                                sourceType: 'manifest',
                                manifest: source.manifest,
                                activeSurfaceId: source.manifest.map?.id || '',
                                activeAssetBaseUrl: assetBaseUrl,
                                activeManifestStatus: 'ready',
                            },
                    }));
                })
                .catch((error) => {
                    if (error?.name === 'AbortError') return;
                    setStates((current) => ({
                        ...current,
                        [style]: createTownMapManifestState('error'),
                    }));
                });
        });

        return () => controller.abort();
    }, [enabled, reloadVersion]);

    useEffect(() => {
        if (!enabled) return undefined;

        const assetBaseUrls = {
            [CAREAROUND_MAP_STYLE_DEFAULT]: TOWN_MAP_OVERVIEW_ASSET_BASE_URL,
            [CAREAROUND_MAP_STYLE_GRAY]: TOWN_MAP_GRAY_OVERVIEW_ASSET_BASE_URL,
        };
        Object.entries(states).forEach(([style, state]) => {
            if (state?.status !== 'ready' || state.sourceType !== 'index' || !state.index) return;

            const selectedSurface = focusSurfaceId
                ? state.index.surfaces.find((surface) => surface?.id === focusSurfaceId) || null
                : selectFixedTownSurfaceForViewport(
                    state.index,
                    viewportBounds,
                    coveragePoints,
                );
            const activeSurfaceId = selectedSurface?.id || '';
            const selectionKey = buildTownMapSelectionKey({
                style,
                surfaceId: activeSurfaceId,
                viewportBounds,
                points: coveragePoints,
            });
            if (!activeSurfaceId) {
                if (state.activeSurfaceId || state.manifest || state.activeManifestStatus !== 'idle') {
                    setStates((current) => ({
                        ...current,
                        [style]: {
                            ...current[style],
                            manifest: null,
                            activeSurfaceId: '',
                            activeAssetBaseUrl: '',
                            activeManifestStatus: 'idle',
                        },
                    }));
                }
                selectionKeyRef.current[style] = selectionKey;
                return;
            }
            if (shouldKeepFixedTownSurfaceSelection({
                activeSurfaceId: state.activeSurfaceId,
                nextSurfaceId: activeSurfaceId,
                hasManifest: Boolean(state.manifest),
                activeManifestStatus: state.activeManifestStatus,
                previousSelectionKey: selectionKeyRef.current[style],
                nextSelectionKey: selectionKey,
            })) {
                selectionKeyRef.current[style] = selectionKey;
                return;
            }
            selectionKeyRef.current[style] = selectionKey;

            const cachedManifest = state.manifestsById?.[activeSurfaceId] || null;
            const activeAssetBaseUrl = resolveFixedTownSurfaceAssetBaseUrl(
                assetBaseUrls[style],
                selectedSurface,
            );
            const manifestPath = resolveFixedTownSurfaceManifestPath(selectedSurface);
            if (!activeAssetBaseUrl || !manifestPath) {
                setStates((current) => ({
                    ...current,
                    [style]: {
                        ...current[style],
                        manifest: null,
                        activeSurfaceId,
                        activeAssetBaseUrl: '',
                        activeManifestStatus: 'error',
                    },
                }));
                return;
            }
            if (cachedManifest) {
                setStates((current) => ({
                    ...current,
                    [style]: {
                        ...current[style],
                        manifest: cachedManifest,
                        activeSurfaceId,
                        activeAssetBaseUrl,
                        activeManifestStatus: 'ready',
                    },
                }));
                return;
            }

            setStates((current) => ({
                ...current,
                [style]: {
                    ...current[style],
                    manifest: null,
                    activeSurfaceId,
                    activeAssetBaseUrl,
                    activeManifestStatus: 'loading',
                },
            }));
            fetchFixedTownSurfaceManifest(assetBaseUrls[style], { manifestPath })
                .then((manifest) => {
                    setStates((current) => {
                        const currentStyleState = current[style]
                            || createTownMapManifestState('ready');
                        if (currentStyleState.activeSurfaceId !== activeSurfaceId) return current;
                        return {
                            ...current,
                            [style]: {
                                ...currentStyleState,
                                manifest,
                                activeSurfaceId,
                                activeAssetBaseUrl,
                                activeManifestStatus: 'ready',
                                manifestsById: {
                                    ...(currentStyleState.manifestsById || {}),
                                    [activeSurfaceId]: manifest,
                                },
                            },
                        };
                    });
                })
                .catch((error) => {
                    if (error?.name === 'AbortError') return;
                    setStates((current) => {
                        const currentStyleState = current[style]
                            || createTownMapManifestState('ready');
                        if (currentStyleState.activeSurfaceId !== activeSurfaceId) return current;
                        return {
                            ...current,
                            [style]: {
                                ...currentStyleState,
                                manifest: null,
                                activeManifestStatus: 'error',
                            },
                        };
                    });
                });
        });
        return undefined;
    }, [coveragePoints, enabled, focusSurfaceId, states, viewportBounds]);

    return states;
}

export default function MyMapDetailPage() {
    const { mapId } = useParams();
    const boundaryWorkflow = useBoundaryZoneWorkflow();
    const boundaryLocation = useLocation();
    const guidedEntries = useRef(new Set());
    const guidedReturnFlight = useRef(false);
    const [guidedBusy, setGuidedBusy] = useState(false);
    const [guidedError, setGuidedError] = useState('');
    const [guidedNeedsReview,setGuidedNeedsReview]=useState(false);
    const guidedSelectionRef=useRef(null);
    const [searchParams, setSearchParams] = useSearchParams();
    // A presentation is selected once per page load; changing it never reparents a live save controller.
    const [splitWorkspaceSelected] = useState(() => isOwnerMapWorkspaceEnabled(searchParams, import.meta.env.VITE_OWNER_MAP_WORKSPACE_ENABLED));
    const [studioSaveState, setStudioSaveState] = useState(null);
    const [editingCanvasOpen, setEditingCanvasOpen] = useState(false);
    const { user } = useAuth();
    const { t, locale } = useLocale();
    const annotationMessages = getAnnotationMessages(locale);
    const { confirm: requestConfirmation, confirmDialog } = useConfirmDialog();
    const { mapStyle } = useMapStyle();
    const {
        savedAssets,
        savedAssetsLoading,
        savedAssetsLoadError,
        toggleSavedAsset,
        applySavedAssetsSnapshot,
    } = useSavedAssets();
    const currentMapCacheKey = getMyMapDetailCacheKey(user, mapId);
    const notesContext = useMemo(() => ({ key: currentMapCacheKey }), [currentMapCacheKey]);
    const activeNotesContextRef = useRef(notesContext);
    activeNotesContextRef.current = notesContext;
    const activeImportContextRef = useRef(currentMapCacheKey);
    activeImportContextRef.current = currentMapCacheKey;
    const [directory, setDirectory] = useState(() => getCachedMyMapDetail(user, mapId));
    const [loading, setLoading] = useState(() => !getCachedMyMapDetail(user, mapId));
    const directoryCacheKeyRef = useRef(directory ? currentMapCacheKey : '');
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');
    const [query, setQuery] = useState('');
    const mapFirstPresentationEnabled = isMapFirstExperimentEnabled();
    const [requestedMapFirstOpen, setMapFirstOpen] = useState(mapFirstPresentationEnabled);
    const mapFirstOpen = mapFirstPresentationEnabled && requestedMapFirstOpen;
    useEffect(() => { setMapFirstOpen(mapFirstPresentationEnabled); }, [mapId, mapFirstPresentationEnabled]);
    const [focusedPlaceKey, setFocusedPlaceKey] = useState(null);
    const [focusedPlaceKeys, setFocusedPlaceKeys] = useState([]);
    const [highlightPlaceKey, setHighlightPlaceKey] = useState(null);
    const [hoveredPlaceKey, setHoveredPlaceKey] = useState(null);
    const [hoveredClusterPlaceKeys, setHoveredClusterPlaceKeys] = useState([]);
    const [selectedClusterPlaceKeys, setSelectedClusterPlaceKeys] = useState([]);
    const [selectionScrollRequest, setSelectionScrollRequest] = useState(0);
    const [editOpen, setEditOpen] = useState(false);
    const [editSubmitting, setEditSubmitting] = useState(false);
    const [editError, setEditError] = useState('');
    const [shareOpen, setShareOpen] = useState(false);
    const [shareSubmitting, setShareSubmitting] = useState(false);
    const [shareError, setShareError] = useState('');
    const [addOpen, setAddOpen] = useState(false);
    const [addLoading, setAddLoading] = useState(false);
    const [addReady, setAddReady] = useState(false);
    const [addSubmitting, setAddSubmitting] = useState(false);
    const [addError, setAddError] = useState('');
    const [addSection, setAddSection] = useState('saved');
    const areaResourceOperationRef = useRef(null);
    const [categoryOrderOpen, setCategoryOrderOpen] = useState(false);
    const [categoryOrderSubmitting, setCategoryOrderSubmitting] = useState(false);
    const [categoryOrderError, setCategoryOrderError] = useState('');
    const [personalPlacePickerActive, setPersonalPlacePickerActive] = useState(false);
    const [personalPlaceModalOpen, setPersonalPlaceModalOpen] = useState(false);
    const [personalPlaceDraft, setPersonalPlaceDraft] = useState(null);
    const [nearbyAddressSelection, setNearbyAddressSelection] = useState(null);
    const [areaSelection, setAreaSelection] = useState(null);
    const areaSelectionRef = useRef(areaSelection);
    areaSelectionRef.current = areaSelection;
    const spatialContextRef = useRef(currentMapCacheKey);
    spatialContextRef.current = currentMapCacheKey;
    const nearbyAddressPoint = nearbyAddressSelection?.contextKey === currentMapCacheKey ? nearbyAddressSelection.point : null;
    const spatialArea = areaSelection?.contextKey === currentMapCacheKey ? areaSelection.area : null;
    useEffect(() => {
        setAddOpen(false); setAddSubmitting(false); setAddReady(false); setAddSection('saved');
        return () => { areaResourceOperationRef.current?.abort(); areaResourceOperationRef.current = null; };
    }, [currentMapCacheKey]);
    const [personalPlaceSubmitting, setPersonalPlaceSubmitting] = useState(false);
    const [personalPlaceError, setPersonalPlaceError] = useState('');
    const [personalPlacesLibrary, setPersonalPlacesLibrary] = useState([]);
    const [personalPlaceCategories, setPersonalPlaceCategories] = useState([]);
    const [personalPlaceChooserOpen, setPersonalPlaceChooserOpen] = useState(false);
    const [personalPlaceImportOpen, setPersonalPlaceImportOpen] = useState(false);
    const [personalPlaceChooserSubmitting, setPersonalPlaceChooserSubmitting] = useState(false);
    const [personalPlaceChooserError, setPersonalPlaceChooserError] = useState('');
    const [personalPlaceActionStatus, setPersonalPlaceActionStatus] = useState(null);
    const [personalPlaceCategoryManagerOpen, setPersonalPlaceCategoryManagerOpen] = useState(false);
    const [personalPlaceCategoryBusy, setPersonalPlaceCategoryBusy] = useState(false);
    const [personalPlaceCategoryError, setPersonalPlaceCategoryError] = useState('');
    const [shortDescriptionRow, setShortDescriptionRow] = useState(null);
    const [shortDescriptionSubmitting, setShortDescriptionSubmitting] = useState(false);
    const [shortDescriptionError, setShortDescriptionError] = useState('');
    const [basemapMode, setBasemapMode] = useState(() => (TOWN_MAP_PROOF_ENABLED ? 'auto' : 'live'));
    const mapStudioControllerRef = useRef(null);
    const [mapStudioRuntimeSnapshot, setMapStudioRuntimeSnapshot] = useState(null);
    const mapStudioRouteViewportRef = useRef(null);
    const [mapStudioRouteViewport, setMapStudioRouteViewport] = useState(null);
    const mapStudioInteractiveModel = useMemo(() => (
        mapStudioRuntimeSnapshot?.design
            ? buildMapStudioInteractiveModel(mapStudioRuntimeSnapshot.design)
            : null
    ), [mapStudioRuntimeSnapshot?.design]);
    const interactiveMapStyle = mapStudioInteractiveModel?.directoryMap?.mapStyleOverride
        || mapStyle;
    const interactiveBasemapMode = mapStudioInteractiveModel?.directoryMap?.basemapMode
        || basemapMode;
    const mapStudioLayoutSignature = mapStudioRuntimeSnapshot
        ? [
            'studio',
            mapStudioRuntimeSnapshot.activeViewId,
            mapStudioRuntimeSnapshot.design?.camera?.mode,
            mapStudioInteractiveModel?.layout?.mapHeight,
            mapStudioInteractiveModel?.layout?.preset,
            mapStudioInteractiveModel?.layout?.mapSide,
            mapStudioInteractiveModel?.layout?.mapWidth,
            mapStudioInteractiveModel?.layout?.resourceColumnCount,
            mapStudioInteractiveModel?.layout?.sideResourceColumnCount,
        ].join(':')
        : 'legacy';
    const mapStudioViewportContext = useMemo(() => ({
        mapId,
        viewId: mapStudioRuntimeSnapshot?.activeViewId || '',
        heightPreset: mapStudioInteractiveModel?.layout?.mapHeight || 'standard',
    }), [
        mapId,
        mapStudioInteractiveModel?.layout?.mapHeight,
        mapStudioRuntimeSnapshot?.activeViewId,
    ]);
    const resolvedMapStudioRouteViewport = useMemo(() => (
        resolveMapStudioRouteViewport(mapStudioRouteViewport, mapStudioViewportContext)
    ), [mapStudioRouteViewport, mapStudioViewportContext]);
    const interactiveMapViewState = resolvedMapStudioRouteViewport.cameraView
        || mapStudioRuntimeSnapshot?.exploration?.cameraView
        || mapStudioInteractiveModel?.directoryMap?.mapViewState
        || null;
    // Hydrated fixed owner views retain their controlled camera through layout work.
    const preserveFixedViewOnLayoutChange = directory?.viewer?.isOwner === true
        && mapStudioRuntimeSnapshot?.design?.camera?.mode === 'fixed'
        && Boolean(normalizePrintMapViewState(interactiveMapViewState));
    const [printMapState, setPrintMapState] = useState(() => (
        createOwnerPrintMapState(mapStyle, OWNER_PRINT_BASEMAP_OPTIONS)
    ));
    const [activePrintStudioView, setActivePrintStudioView] = useState(null);
    const [printStudioLoadError, setPrintStudioLoadError] = useState('');
    const pendingPrintStudioViewRef = useRef(null);
    const [printAnnotationEditorOpen, setPrintAnnotationEditorOpen] = useState(false);
    const [printShortDescriptionMode, setPrintShortDescriptionMode] = useState(false);
    const [interactiveAnnotationEditorOpen, setInteractiveAnnotationEditorOpen] = useState(false);
    useEffect(() => {
        if (!splitWorkspaceSelected && (interactiveAnnotationEditorOpen || personalPlacePickerActive)) setMapFirstOpen(false);
    }, [interactiveAnnotationEditorOpen, personalPlacePickerActive, splitWorkspaceSelected]);
    const [interactiveShortDescriptionMode, setInteractiveShortDescriptionMode] = useState(false);
    const [pinVisibilityMode, setPinVisibilityMode] = useState(false);
    const [resourceRemovalMode, setResourceRemovalMode] = useState(false);
    const [townMapManifestStates, setTownMapManifestStates] = useState({
        [CAREAROUND_MAP_STYLE_DEFAULT]: createTownMapManifestState(),
        [CAREAROUND_MAP_STYLE_GRAY]: createTownMapManifestState(),
    });
    const [townMapManifestReloadVersion, setTownMapManifestReloadVersion] = useState(0);
    const [townMapViewportBounds, setTownMapViewportBounds] = useState(null);
    const [townMapFocusSurfaceId, setTownMapFocusSurfaceId] = useState('');
    const [townMapFallbackReason, setTownMapFallbackReason] = useState('');
    const townMapRootAssetBaseUrl = interactiveMapStyle === CAREAROUND_MAP_STYLE_GRAY
        ? TOWN_MAP_GRAY_ASSET_BASE_URL
        : TOWN_MAP_ASSET_BASE_URL;
    const townMapManifestState = townMapManifestStates[interactiveMapStyle]
        || createTownMapManifestState();
    const townMapAssetBaseUrl = townMapManifestState.activeAssetBaseUrl || townMapRootAssetBaseUrl;
    const mapAssetMutationInFlightRef = useRef(false);
    const mapCardRemovalInFlightRef = useRef(false);
    const personalPlaceMutationInFlightRef = useRef(false);
    const pendingFocusFrameRef = useRef(null);
    const townMapFocusSurfaceClearTimerRef = useRef(null);
    const desktopSelectionSnapRef = useRef(null);
    const townMapSelectionKeyRef = useRef({});
    const useDesktopOwnerLayout = useMediaQuery('(min-width: 1024px)');
    const useDesktopDirectoryBodyLayout = useMediaQuery('(min-width: 1024px)');
    const suspendMapInteraction = shareOpen
        || editOpen
        || addOpen
        || categoryOrderOpen
        || personalPlaceModalOpen
        || Boolean(nearbyAddressPoint)
        || Boolean(spatialArea)
        || personalPlaceChooserOpen
        || personalPlaceImportOpen
        || personalPlaceCategoryManagerOpen
        || Boolean(shortDescriptionRow);
    const directoryMapInteractionSuspended = suspendMapInteraction && !personalPlacePickerActive;
    const personalPlaceMapSurfaceStatus = personalPlacePickerActive ? (
        <PersonalPlacePlacementPrompt message={t('personalPlaceMapHint')} />
    ) : personalPlaceActionStatus ? (
        <PersonalPlaceActionStatus status={personalPlaceActionStatus} />
    ) : null;
    const isPrintView = searchParams.get('view') === 'print';
    useEffect(() => { setEditingCanvasOpen(false); }, [mapId, isPrintView]);
    useEffect(() => {
        setNearbyAddressSelection(null);
        setAreaSelection(null);
    }, [currentMapCacheKey, isPrintView]);
    const splitWorkspace = splitWorkspaceSelected && !isPrintView;
    const careMapGestures = useCareMapGestures({
        scopeKey: `${mapId}:${mapStudioRuntimeSnapshot?.activeViewId || ''}`,
        paused: interactiveAnnotationEditorOpen || (personalPlacePickerActive && !isPrintView),
        desktopWheelPolicy: 'page-scroll-pinch',
        pinchZoomGain: 1.5,
    });
    const printStudioViewId = searchParams.get('studioView') || '';
    const exportCareMapGestures = useCareMapGestures({
        scopeKey: `export:${mapId}:${mapStudioRuntimeSnapshot?.activeViewId || activePrintStudioView?.id || printStudioViewId}`,
        paused: printAnnotationEditorOpen || (personalPlacePickerActive && isPrintView),
    });
    const previousPrintViewRef = useRef(isPrintView);
    const myMapUiMode = getMyMapUiMode(searchParams);
    const isV2View = myMapUiMode === MY_MAP_UI_MODE_V2 && !isPrintView;
    const canEditPrintAnnotations = Boolean(mapId && user?.id && user?.role !== 'guest');
    const printAnnotations = usePrintAnnotations({
        mapId,
        userId: user?.id,
        enabled: Boolean(mapId && user?.id),
        restoreLocalDraft: true,
        onDraftRecoveryNotice: setActionError,
        autosave: isPrintView || interactiveAnnotationEditorOpen,
    });
    const printAnnotationsReady = ['saved', 'unsaved', 'saving'].includes(printAnnotations.status);
    const annotationGroupOperationRef = useRef(null);
    useEffect(() => { annotationGroupOperationRef.current = null; }, [mapId]);
    const visibleOwnerAnnotations = useMemo(() => (
        mapStudioInteractiveModel
            ? filterPrintMapAnnotations(printAnnotations.annotations, {
                annotationLayer: mapStudioInteractiveModel.annotationLayer.visible
                    ? PRINT_MAP_ANNOTATION_LAYER_SHOW
                    : PRINT_MAP_ANNOTATION_LAYER_HIDE,
                hiddenAnnotationIds: mapStudioInteractiveModel.annotationLayer.hiddenAnnotationIds,
            })
            : printAnnotations.annotations
    ), [mapStudioInteractiveModel, printAnnotations.annotations]);
    const annotationActivation = useAnnotationResourceActivation({
        mapId,
        viewId: mapStudioRuntimeSnapshot?.activeViewId || '',
        directory,
        annotations: printAnnotations.annotations,
        visibleAnnotationIds: visibleOwnerAnnotations.map((annotation) => annotation.id),
        enabled: Boolean(user?.id) && !isPrintView && !interactiveAnnotationEditorOpen
            && !personalPlacePickerActive && !suspendMapInteraction && !resourceRemovalMode && !pinVisibilityMode,
    });
    const privateAnnotationImages = usePrivateAnnotationImages({
        mapId,
        ownerKey: user?.id,
        annotations: interactiveAnnotationEditorOpen || isPrintView
            ? printAnnotations.annotations
            : annotationActivation.visibleAnnotations,
        enabled: Boolean(mapId && user?.id && printAnnotationsReady),
    });
    const ownerReadOnlyAnnotationOverlay = useMemo(() => {
        if (isPrintView || interactiveAnnotationEditorOpen || !printAnnotations.annotations.length) return null;
        const annotations = annotationActivation.visibleAnnotations;
        if (!annotations.length) return null;
        return (
            <PrintAnnotationLayer
                key={personalPlacePickerActive ? 'point-picker' : 'browse'}
                annotations={annotations}
                editable={false}
                browseInteractive={!personalPlacePickerActive && !suspendMapInteraction && !resourceRemovalMode && !pinVisibilityMode}
                onActivate={annotationActivation.activateAnnotation}
                onDeactivate={annotationActivation.clearAnnotation}
                annotationGlowColors={annotationActivation.annotationEffects.annotationGlowColors}
                activeIds={annotationActivation.annotationEffects.activeIds}
                pulseIds={annotationActivation.annotationEffects.pulseIds}
                activationVersion={annotationActivation.annotationEffects.activationVersion}
                privateImageSources={privateAnnotationImages.sources}
            />
        );
    }, [
        annotationActivation.activateAnnotation, annotationActivation.clearAnnotation, annotationActivation.annotationEffects,
        annotationActivation.visibleAnnotations, interactiveAnnotationEditorOpen, isPrintView,
        personalPlacePickerActive, pinVisibilityMode, printAnnotations.annotations.length, privateAnnotationImages.sources,
        resourceRemovalMode, suspendMapInteraction,
    ]);
    const interactiveAnnotationEditor = useInteractiveMapAnnotationEditor({
        mapId,
        directory,
        privateImageSources: privateAnnotationImages.sources,
        enabled: interactiveAnnotationEditorOpen && !isPrintView,
        annotations: printAnnotations.annotations,
        visibleAnnotationIds: visibleOwnerAnnotations.map(annotation => annotation.id),
        boundaryLibraryEnabled: !isPrintView && !boundaryWorkflow?.loggingOut,
        boundaryWorkflowSession: boundaryWorkflow?.session,
        ownerKey: user?.id,
        savedRevision: printAnnotations.revision,
        flushPendingChanges: printAnnotations.flushPendingChanges,
        status: printAnnotations.status,
        error: printAnnotations.error,
        replaceAnnotations: printAnnotations.replaceAnnotations,
        saveNow: printAnnotations.saveNow,
        undo: printAnnotations.undo,
        redo: printAnnotations.redo,
        canUndo: printAnnotations.canUndo,
        canRedo: printAnnotations.canRedo,
        onClose: () => setInteractiveAnnotationEditorOpen(false),
        toolbarInInspector: splitWorkspace,
        temporaryMeasurementEnabled: editingCanvasOpen,
        measurementScopeKey: studioSaveState?.activeViewId || '',
        onFindWithinArea: handleFindWithinArea,
    });
    const hasAnnotationAttention = annotationActivation.annotationEffects.activeIds.size > 0;
    const ownerAnnotationSurfaceOverlay = interactiveAnnotationEditor.surfaceOverlay
        || hasAnnotationAttention || privateAnnotationImages.error ? (
            <>
                {interactiveAnnotationEditor.surfaceOverlay}
                {hasAnnotationAttention || privateAnnotationImages.error ? (
                    <div
                        className="absolute bottom-14 right-3 z-[1100] max-w-[min(288px,calc(100%-1.5rem))] space-y-2 rounded-md border border-slate-200 bg-white/95 p-2 shadow-sm"
                        onPointerDown={(event) => event.stopPropagation()}
                    >
                        {hasAnnotationAttention ? (
                            <button
                                type="button"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    annotationActivation.clearActivation();
                                }}
                                className="min-h-11 rounded-md px-3 py-2 text-xs font-bold text-brand-800 hover:bg-brand-50"
                            >
                                {annotationMessages.clearSelection}
                            </button>
                        ) : null}
                        {privateAnnotationImages.error ? (
                            <div className="space-y-1">
                                <p role="alert" className="text-xs font-semibold text-red-700">
                                    {annotationMessages.imageLoadFailed}
                                </p>
                                <button type="button" onClick={privateAnnotationImages.retry}
                                    className="min-h-11 rounded-md px-3 py-2 text-xs font-bold text-brand-800 hover:bg-brand-50">
                                    {t('retry')}
                                </button>
                            </div>
                        ) : null}
                    </div>
                ) : null}
            </>
        ) : null;
    const isFullMapPrintLayout = printMapState.layoutPreset === PRINT_MAP_LAYOUT_FULL;
    const anchorState = useDirectoryDistanceAnchor({
        storageKey: mapId ? `my-map:no-default:${mapId}` : 'my-map:no-default',
        userPostalCode: user?.postalCode || '',
        defaultActiveMode: null,
    });

    const handleOwnerMapStudioSessionChange = useCallback((snapshot) => {
        // Print route unmounts the owner panel and reports a transient null snapshot.
        // Keep the last same-map runtime so Back can restore the live camera and frame immediately.
        if (snapshot) setMapStudioRuntimeSnapshot(snapshot);
    }, []);

    const handleMapStudioMapStyleChange = useCallback((nextStyle) => {
        if (!mapStudioRuntimeSnapshot) return;
        mapStudioControllerRef.current?.patchDesign(
            { basemap: { style: nextStyle } },
            { enterDesign: true },
        );
    }, [mapStudioRuntimeSnapshot]);

    const updateMapStudioRouteViewport = useCallback((patch) => {
        const next = patchMapStudioRouteViewport(
            mapStudioRouteViewportRef.current,
            mapStudioViewportContext,
            patch,
        );
        mapStudioRouteViewportRef.current = next;
        setMapStudioRouteViewport(next);
    }, [mapStudioViewportContext]);

    const handleInteractiveMapViewStateChange = useCallback((cameraView) => {
        updateMapStudioRouteViewport({ cameraView });
        mapStudioControllerRef.current?.patchExploration({ cameraView });
    }, [updateMapStudioRouteViewport]);

    const handleInteractiveMapHeightChange = useCallback((heightPx) => {
        updateMapStudioRouteViewport({ heightPx });
    }, [updateMapStudioRouteViewport]);

    useEffect(() => {
        setMapStudioRuntimeSnapshot(null);
        mapStudioRouteViewportRef.current = null;
        setMapStudioRouteViewport(null);
        setResourceRemovalMode(false);
    }, [mapId]);

    useEffect(() => {
        if (!mapStudioRuntimeSnapshot) return;
        const cleanFocusedPlaceKey = focusedPlaceKey
            ? String(focusedPlaceKey).replace(/:zoom$/, '')
            : '';
        mapStudioControllerRef.current?.patchExploration({
            query,
            hoveredPlaceKey: hoveredPlaceKey || hoveredClusterPlaceKeys[0] || null,
            focusedPlaceKeys: focusedPlaceKeys.length
                ? focusedPlaceKeys
                : cleanFocusedPlaceKey ? [cleanFocusedPlaceKey] : [],
            selectedPlaceKeys: selectedClusterPlaceKeys.length
                ? selectedClusterPlaceKeys
                : highlightPlaceKey ? [highlightPlaceKey] : [],
        });
    }, [
        focusedPlaceKey,
        focusedPlaceKeys,
        highlightPlaceKey,
        hoveredClusterPlaceKeys,
        hoveredPlaceKey,
        mapStudioRuntimeSnapshot?.activeViewId,
        query,
        selectedClusterPlaceKeys,
    ]);

    const loadMap = useCallback(async () => {
        if (!mapId) return null;
        const cachedDirectory = getCachedMyMapDetail(user, mapId);
        if (cachedDirectory) {
            directoryCacheKeyRef.current = currentMapCacheKey;
            setDirectory(cachedDirectory);
            setLoading(false);
        } else {
            directoryCacheKeyRef.current = '';
            setDirectory(null);
            setLoading(true);
        }
        setError('');
        try {
            const [item, subcategories, libraryPlaces, categories] = await Promise.all([
                fetchMyMapWithResilience(() => api.getMyMap(mapId)),
                api.getSubCategories({ suppressAuthExpired: true }).catch(() => []),
                api.getPersonalPlaces().catch(() => []),
                api.getPersonalPlaceCategories().catch(() => []),
            ]);
            setPersonalPlacesLibrary(Array.isArray(libraryPlaces) ? libraryPlaces : []);
            setPersonalPlaceCategories(Array.isArray(categories) ? categories : []);
            const enrichedDirectory = applySubCategoryMetaToDirectory(item, subcategories);
            const addressBackfilledDirectory = await backfillMissingHardPlaceAddresses(enrichedDirectory);
            const nextDirectory = await backfillGroupFocusPlaceKeys(addressBackfilledDirectory);
            cacheMyMapDetail(user, mapId, nextDirectory);
            directoryCacheKeyRef.current = currentMapCacheKey;
            setDirectory(nextDirectory);
            return nextDirectory;
        } catch (err) {
            console.error(err);
            if (!cachedDirectory) {
                setError(err.message || t('failedLoadMap'));
            }
            return null;
        } finally {
            setLoading(false);
        }
    }, [currentMapCacheKey, mapId, t, user]);

    useEffect(() => {
        loadMap();
    }, [loadMap]);

    useEffect(() => {
        if (personalPlaceActionStatus?.phase !== 'success') return undefined;
        const completedStatus = personalPlaceActionStatus;
        const timeoutId = window.setTimeout(() => {
            setPersonalPlaceActionStatus((current) => (
                current === completedStatus ? null : current
            ));
        }, 2400);
        return () => window.clearTimeout(timeoutId);
    }, [personalPlaceActionStatus]);

    useEffect(() => {
        if (directoryCacheKeyRef.current !== currentMapCacheKey) return;
        cacheMyMapDetail(user, mapId, directory);
    }, [currentMapCacheKey, directory, mapId, user]);

    useEffect(() => {
        setBasemapMode(TOWN_MAP_PROOF_ENABLED ? 'auto' : 'live');
        setTownMapFocusSurfaceId('');
        setTownMapFallbackReason('');
    }, [mapId]);

    useEffect(() => {
        const wasPrintView = previousPrintViewRef.current;
        previousPrintViewRef.current = isPrintView;
        if (isPrintView && !wasPrintView && !printStudioViewId) {
            setPrintMapState(createOwnerPrintMapState(mapStyle, OWNER_PRINT_BASEMAP_OPTIONS));
            setActivePrintStudioView(null);
            pendingPrintStudioViewRef.current = null;
            setPrintAnnotationEditorOpen(false);
            setPrintShortDescriptionMode(false);
        }
    }, [isPrintView, mapStyle, printStudioViewId]);

    useEffect(() => {
        if (!isPrintView) return undefined;
        if (!printStudioViewId) {
            if (activePrintStudioView) {
                setActivePrintStudioView(null);
                pendingPrintStudioViewRef.current = null;
                setPrintMapState(createOwnerPrintMapState(mapStyle, OWNER_PRINT_BASEMAP_OPTIONS));
            }
            setPrintStudioLoadError('');
            return undefined;
        }
        if (
            activePrintStudioView?.id === printStudioViewId
            || pendingPrintStudioViewRef.current?.id === printStudioViewId
        ) {
            return undefined;
        }

        let cancelled = false;
        setPrintStudioLoadError('');
        api.getMyMapStudio(mapId)
            .then((response) => {
                if (cancelled) return;
                const document = response?.document;
                const selectedView = document?.views?.find((view) => view.id === printStudioViewId);
                if (!selectedView) throw new Error('The selected Map Studio view is no longer available.');
                const snapshot = {
                    id: selectedView.id,
                    name: selectedView.name,
                    design: selectedView.design,
                    designDirty: false,
                };
                pendingPrintStudioViewRef.current = snapshot;
                setActivePrintStudioView(snapshot);
                setPrintMapState(buildMapStudioPrintState(
                    snapshot.design,
                    createMapStudioExportSettings(),
                ));
                setPrintAnnotationEditorOpen(false);
            })
            .catch((error) => {
                if (cancelled) return;
                console.error('Failed to load the selected Map Studio export view:', error);
                pendingPrintStudioViewRef.current = null;
                setActivePrintStudioView(null);
                setPrintStudioLoadError(t('mapStudioExportLoadFailed'));
                setPrintMapState(createOwnerPrintMapState(mapStyle, OWNER_PRINT_BASEMAP_OPTIONS));
            });

        return () => {
            cancelled = true;
        };
    }, [activePrintStudioView, isPrintView, mapId, mapStyle, printStudioViewId, t]);

    useEffect(() => {
        if (isPrintView && canEditPrintAnnotations) return;
        setPrintAnnotationEditorOpen(false);
    }, [canEditPrintAnnotations, isPrintView]);

    useEffect(() => {
        if (isFullMapPrintLayout) return;
        setPrintAnnotationEditorOpen(false);
    }, [isFullMapPrintLayout]);

    useEffect(() => {
        if (!TOWN_MAP_PROOF_ENABLED) {
            return undefined;
        }

        townMapSelectionKeyRef.current = {};
        const controller = new AbortController();
        const assetBaseUrls = {
            [CAREAROUND_MAP_STYLE_DEFAULT]: TOWN_MAP_ASSET_BASE_URL,
            [CAREAROUND_MAP_STYLE_GRAY]: TOWN_MAP_GRAY_ASSET_BASE_URL,
        };

        setTownMapManifestStates(Object.fromEntries(
            Object.entries(assetBaseUrls).map(([style, assetBaseUrl]) => [
                style,
                createTownMapManifestState(assetBaseUrl ? 'loading' : 'error'),
            ]),
        ));

        Object.entries(assetBaseUrls).forEach(([style, assetBaseUrl]) => {
            if (!assetBaseUrl) return;
            fetchFixedTownSurfaceSource(assetBaseUrl, { signal: controller.signal })
                .then((source) => {
                    setTownMapManifestStates((current) => ({
                        ...current,
                        [style]: source.type === 'index'
                            ? {
                                ...createTownMapManifestState('ready'),
                                sourceType: 'index',
                                index: source.index,
                                activeManifestStatus: 'idle',
                            }
                            : {
                                ...createTownMapManifestState('ready'),
                                sourceType: 'manifest',
                                manifest: source.manifest,
                                activeSurfaceId: source.manifest.map?.id || '',
                                activeAssetBaseUrl: assetBaseUrl,
                                activeManifestStatus: 'ready',
                            },
                    }));
                })
                .catch((error) => {
                    if (error?.name === 'AbortError') return;
                    setTownMapManifestStates((current) => ({
                        ...current,
                        [style]: createTownMapManifestState('error'),
                    }));
                });
        });

        return () => controller.abort();
    }, [townMapManifestReloadVersion]);

    const existingAssetKeys = useMemo(
        () => new Set((directory?.assets || []).map((asset) => asset.assetKey || `${asset.resourceType}-${asset.resourceId}`)),
        [directory?.assets]
    );
    const existingAssetKeyList = useMemo(
        () => [...existingAssetKeys].sort(),
        [existingAssetKeys],
    );
    const activeAnchor = anchorState.activeAnchor;
    const townMapCoveragePresentation = useMemo(() => (
        buildDirectoryPresentation(directory, { activeAnchor, presentationMode: 'v2-cards' })
    ), [activeAnchor, directory]);
    const mapStudioResourceLayerCatalog = useMemo(() => (
        buildMapStudioResourceLayerCatalog(townMapCoveragePresentation)
    ), [townMapCoveragePresentation]);
    const mapStudioFilteredDirectory = useMemo(() => (
        mapStudioInteractiveModel
            ? filterMapStudioDirectoryByLayers(
                directory,
                mapStudioResourceLayerCatalog,
                mapStudioInteractiveModel.resourceLayer.hiddenResourceLayerKeys,
            )
            : directory
    ), [directory, mapStudioInteractiveModel, mapStudioResourceLayerCatalog]);
    const interactivePresentation = useMemo(() => (
        buildDirectoryPresentation(mapStudioFilteredDirectory, { query, activeAnchor })
    ), [activeAnchor, mapStudioFilteredDirectory, query]);
    const v2Presentation = useMemo(() => (
        buildDirectoryPresentation(mapStudioFilteredDirectory, { query, activeAnchor, presentationMode: 'v2-cards' })
    ), [activeAnchor, mapStudioFilteredDirectory, query]);
    const assetExportPresentation = useMemo(() => (
        buildDirectoryPresentation(mapStudioFilteredDirectory, { presentationMode: 'v2-cards' })
    ), [mapStudioFilteredDirectory]);
    const hiddenPinPlaceKeys = useMemo(() => (
        mapStudioInteractiveModel?.directoryMap?.hiddenPlaceKeys || []
    ), [mapStudioInteractiveModel?.directoryMap?.hiddenPlaceKeys]);
    const visiblePinSequencePresentation = useMemo(() => (
        buildPinVisibilityPresentation(assetExportPresentation, hiddenPinPlaceKeys)
    ), [assetExportPresentation, hiddenPinPlaceKeys]);
    const categoryOrderOptions = useMemo(() => (
        collectMyMapCategoryOptions(townMapCoveragePresentation)
    ), [townMapCoveragePresentation]);
    const baseOwnerPresentation = isV2View ? v2Presentation : interactivePresentation;
    const mapPinBasePresentation = useMemo(() => (
        applyPinNumberSequence(
            buildPinVisibilityPresentation(baseOwnerPresentation, hiddenPinPlaceKeys),
            visiblePinSequencePresentation,
            hiddenPinPlaceKeys,
        )
    ), [baseOwnerPresentation, hiddenPinPlaceKeys, visiblePinSequencePresentation]);
    const ownerCardPresentation = useMemo(() => (
        applyPinNumberSequence(
            baseOwnerPresentation,
            visiblePinSequencePresentation,
            hiddenPinPlaceKeys,
        )
    ), [baseOwnerPresentation, hiddenPinPlaceKeys, visiblePinSequencePresentation]);
    const ownerPresentation = useMemo(() => (
        mapStudioInteractiveModel?.directoryMap?.markerMode === 'print-badge'
            ? buildOwnerNumberedPinPresentation(ownerCardPresentation)
            : ownerCardPresentation
    ), [mapStudioInteractiveModel?.directoryMap?.markerMode, ownerCardPresentation]);
    const mapOwnerPresentation = useMemo(() => (
        mapStudioInteractiveModel?.directoryMap?.markerMode === 'print-badge'
            ? buildOwnerNumberedPinPresentation(mapPinBasePresentation)
            : mapPinBasePresentation
    ), [mapPinBasePresentation, mapStudioInteractiveModel?.directoryMap?.markerMode]);
    const ownerInteractiveAnnotationOverlay = interactiveAnnotationEditor.mapOverlay || ownerReadOnlyAnnotationOverlay;
    const ownerMapInspectionOverlay = !isPrintView && directory?.viewer?.isOwner === true ? <OwnerMapLayerProbe
            annotations={interactiveAnnotationEditorOpen ? printAnnotations.annotations : annotationActivation.visibleAnnotations}
            presentation={mapOwnerPresentation}
            showPins={mapStudioInteractiveModel?.resourceLayer?.visible ?? true}
            scopeKey={`${user?.id || ''}:${mapId}:${mapStudioRuntimeSnapshot?.activeViewId || ''}`} /> : null;
    const pdfPresentation = useMemo(() => (
        buildDirectoryPresentation(directory)
    ), [directory]);
    const sharedDirectoryUrl = useMemo(() => (
        buildDirectoryShareUrl(directory?.share?.sharePath)
    ), [directory?.share?.sharePath]);
    const ownerInteractiveDirectoryUrl = useMemo(() => {
        if (!mapId || typeof window === 'undefined') return '';
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('view');
        const queryString = nextParams.toString();
        return `${window.location.origin}/my-directory/maps/${encodeURIComponent(mapId)}${queryString ? `?${queryString}` : ''}`;
    }, [mapId, searchParams]);
    const printQrDirectoryUrl = sharedDirectoryUrl || ownerInteractiveDirectoryUrl;
    const flushMapStudioChanges = useCallback(async () => {
        const flush = mapStudioControllerRef.current?.flushPendingSave;
        if (!flush) return mapStudioRuntimeSnapshot || true;
        return flush();
    }, [mapStudioRuntimeSnapshot]);
    const renderPdfExportButton = useCallback((className = '') => (
        <>
            <MyMapPdfExportButton
                directory={directory}
                presentation={pdfPresentation}
                className={className}
            />
            <MyMapExcelExportButton
                directory={directory}
                presentation={assetExportPresentation}
                mapNumberPresentation={visiblePinSequencePresentation}
                hiddenPlaceKeys={hiddenPinPlaceKeys}
                beforeDownload={flushMapStudioChanges}
                className={className}
            />
        </>
    ), [
        assetExportPresentation,
        directory,
        flushMapStudioChanges,
        hiddenPinPlaceKeys,
        pdfPresentation,
        visiblePinSequencePresentation,
    ]);

    const townMapCoveragePoints = useMemo(() => {
        const pinPoints = (townMapCoveragePresentation.pins || []).map((pin) => ({
            id: pin.placeKey,
            lat: pin.lat,
            lng: pin.lng,
        }));
        const anchorPoint = activeAnchor
            ? [{ id: 'active-anchor', lat: activeAnchor.lat, lng: activeAnchor.lng }]
            : [];
        return [...pinPoints, ...anchorPoint];
    }, [activeAnchor, townMapCoveragePresentation.pins]);
    const townMapOverviewManifestStates = useTownMapOverviewManifestStates({
        enabled: TOWN_MAP_OVERVIEW_ENABLED,
        viewportBounds: townMapViewportBounds,
        coveragePoints: townMapCoveragePoints,
        focusSurfaceId: townMapFocusSurfaceId,
        reloadVersion: townMapManifestReloadVersion,
    });
    const townMapOverviewRootAssetBaseUrl = interactiveMapStyle === CAREAROUND_MAP_STYLE_GRAY
        ? TOWN_MAP_GRAY_OVERVIEW_ASSET_BASE_URL
        : TOWN_MAP_OVERVIEW_ASSET_BASE_URL;
    const townMapOverviewManifestState = townMapOverviewManifestStates[interactiveMapStyle]
        || createTownMapManifestState();
    const townMapOverviewAssetBaseUrl = townMapOverviewManifestState.activeAssetBaseUrl
        || townMapOverviewRootAssetBaseUrl;
    const townMapOverviewViewportSurface = useMemo(() => {
        if (
            !TOWN_MAP_OVERVIEW_ENABLED
            || townMapOverviewManifestState.status !== 'ready'
            || townMapOverviewManifestState.sourceType !== 'index'
            || !townMapOverviewManifestState.index
        ) {
            return null;
        }
        return selectFixedTownSurfaceForViewport(
            townMapOverviewManifestState.index,
            townMapViewportBounds,
            townMapCoveragePoints,
        );
    }, [
        townMapCoveragePoints,
        townMapOverviewManifestState.index,
        townMapOverviewManifestState.sourceType,
        townMapOverviewManifestState.status,
        townMapViewportBounds,
    ]);
    const townMapOverviewViewportSurfaceId = townMapOverviewViewportSurface?.id || '';
    const townMapOverviewSurfaceResolving = Boolean(
        TOWN_MAP_OVERVIEW_ENABLED
        && townMapOverviewManifestState.status === 'ready'
        && townMapOverviewManifestState.sourceType === 'index'
        && townMapOverviewViewportSurfaceId
        && townMapOverviewViewportSurfaceId !== townMapOverviewManifestState.activeSurfaceId
    );
    const townMapOverviewFocusSurfaceMismatch = Boolean(
        TOWN_MAP_OVERVIEW_ENABLED
        && townMapOverviewManifestState.status === 'ready'
        && townMapOverviewManifestState.sourceType === 'index'
        && townMapFocusSurfaceId
        && townMapFocusSurfaceId !== townMapOverviewManifestState.activeSurfaceId
    );
    const townMapOverviewFocusSurfacePending = Boolean(
        TOWN_MAP_OVERVIEW_ENABLED
        && townMapOverviewManifestState.status === 'ready'
        && townMapOverviewManifestState.sourceType === 'index'
        && townMapFocusSurfaceId
        && townMapFocusSurfaceId !== townMapOverviewManifestState.activeSurfaceId
    );
    const townMapOverviewAvailable = Boolean(
        TOWN_MAP_OVERVIEW_ENABLED
        && townMapOverviewAssetBaseUrl
        && townMapOverviewManifestState.status === 'ready'
        && townMapOverviewManifestState.manifest
        && townMapOverviewManifestState.activeManifestStatus === 'ready'
        && !townMapOverviewSurfaceResolving
        && !townMapOverviewFocusSurfaceMismatch
        && townMapCoveragePoints.length
    );
    const townMapOverviewSurfacePending = Boolean(
        TOWN_MAP_OVERVIEW_ENABLED
        && (
            townMapOverviewManifestState.status === 'loading'
            || (
                townMapOverviewManifestState.status === 'ready'
                && townMapOverviewManifestState.sourceType === 'index'
                && (
                    townMapOverviewManifestState.activeManifestStatus === 'loading'
                    || townMapOverviewSurfaceResolving
                    || townMapOverviewFocusSurfacePending
                )
            )
        )
    );
    const townMapViewportSurface = useMemo(() => {
        if (
            !TOWN_MAP_PROOF_ENABLED
            || townMapManifestState.status !== 'ready'
            || townMapManifestState.sourceType !== 'index'
            || !townMapManifestState.index
        ) {
            return null;
        }
        return selectFixedTownSurfaceForViewport(
            townMapManifestState.index,
            townMapViewportBounds,
            townMapCoveragePoints,
        );
    }, [
        townMapCoveragePoints,
        townMapManifestState.index,
        townMapManifestState.sourceType,
        townMapManifestState.status,
        townMapViewportBounds,
    ]);
    const townMapViewportSurfaceId = townMapViewportSurface?.id || '';

    useEffect(() => {
        if (!TOWN_MAP_PROOF_ENABLED) return undefined;

        const assetBaseUrls = {
            [CAREAROUND_MAP_STYLE_DEFAULT]: TOWN_MAP_ASSET_BASE_URL,
            [CAREAROUND_MAP_STYLE_GRAY]: TOWN_MAP_GRAY_ASSET_BASE_URL,
        };

        Object.entries(townMapManifestStates).forEach(([style, state]) => {
            if (state?.status !== 'ready' || state.sourceType !== 'index' || !state.index) return;

            const selectedSurface = townMapFocusSurfaceId
                ? state.index.surfaces.find((surface) => surface?.id === townMapFocusSurfaceId) || null
                : selectFixedTownSurfaceForViewport(
                    state.index,
                    townMapViewportBounds,
                    townMapCoveragePoints,
                );
            const activeSurfaceId = selectedSurface?.id || '';
            const selectionKey = buildTownMapSelectionKey({
                style,
                surfaceId: activeSurfaceId,
                viewportBounds: townMapViewportBounds,
                points: townMapCoveragePoints,
            });
            if (!activeSurfaceId) {
                if (state.activeSurfaceId || state.manifest || state.activeManifestStatus !== 'idle') {
                    setTownMapManifestStates((current) => ({
                        ...current,
                        [style]: {
                            ...current[style],
                            manifest: null,
                            activeSurfaceId: '',
                            activeAssetBaseUrl: '',
                            activeManifestStatus: 'idle',
                        },
                    }));
                }
                townMapSelectionKeyRef.current[style] = selectionKey;
                return;
            }
            if (shouldKeepFixedTownSurfaceSelection({
                activeSurfaceId: state.activeSurfaceId,
                nextSurfaceId: activeSurfaceId,
                hasManifest: Boolean(state.manifest),
                activeManifestStatus: state.activeManifestStatus,
                previousSelectionKey: townMapSelectionKeyRef.current[style],
                nextSelectionKey: selectionKey,
            })) {
                townMapSelectionKeyRef.current[style] = selectionKey;
                return;
            }
            townMapSelectionKeyRef.current[style] = selectionKey;

            const cachedManifest = state.manifestsById?.[activeSurfaceId] || null;
            const activeAssetBaseUrl = resolveFixedTownSurfaceAssetBaseUrl(
                assetBaseUrls[style],
                selectedSurface,
            );
            const manifestPath = resolveFixedTownSurfaceManifestPath(selectedSurface);
            if (!activeAssetBaseUrl || !manifestPath) {
                setTownMapManifestStates((current) => ({
                    ...current,
                    [style]: {
                        ...current[style],
                        manifest: null,
                        activeSurfaceId,
                        activeAssetBaseUrl: '',
                        activeManifestStatus: 'error',
                    },
                }));
                return;
            }

            if (cachedManifest) {
                setTownMapManifestStates((current) => ({
                    ...current,
                    [style]: {
                        ...current[style],
                        manifest: cachedManifest,
                        activeSurfaceId,
                        activeAssetBaseUrl,
                        activeManifestStatus: 'ready',
                    },
                }));
                return;
            }

            setTownMapManifestStates((current) => ({
                ...current,
                [style]: {
                    ...current[style],
                    manifest: null,
                    activeSurfaceId,
                    activeAssetBaseUrl,
                    activeManifestStatus: 'loading',
                },
            }));
            fetchFixedTownSurfaceManifest(assetBaseUrls[style], {
                manifestPath,
            })
                .then((manifest) => {
                    setTownMapManifestStates((current) => {
                        const currentStyleState = current[style] || createTownMapManifestState('ready');
                        if (currentStyleState.activeSurfaceId !== activeSurfaceId) return current;
                        return {
                            ...current,
                            [style]: {
                                ...currentStyleState,
                                manifest,
                                activeSurfaceId,
                                activeAssetBaseUrl,
                                activeManifestStatus: 'ready',
                                manifestsById: {
                                    ...(currentStyleState.manifestsById || {}),
                                    [activeSurfaceId]: manifest,
                                },
                            },
                        };
                    });
                })
                .catch((error) => {
                    if (error?.name === 'AbortError') return;
                    setTownMapManifestStates((current) => {
                        const currentStyleState = current[style] || createTownMapManifestState('ready');
                        if (currentStyleState.activeSurfaceId !== activeSurfaceId) return current;
                        return {
                            ...current,
                            [style]: {
                                ...currentStyleState,
                                manifest: null,
                                activeManifestStatus: 'error',
                            },
                        };
                    });
                });
        });

        return undefined;
    }, [townMapCoveragePoints, townMapFocusSurfaceId, townMapManifestStates, townMapViewportBounds]);

    const townMapSurfaceResolving = Boolean(
        TOWN_MAP_PROOF_ENABLED
        && townMapManifestState.status === 'ready'
        && townMapManifestState.sourceType === 'index'
        && townMapViewportSurfaceId
        && townMapViewportSurfaceId !== townMapManifestState.activeSurfaceId
    );
    const townMapFocusSurfaceMismatch = Boolean(
        TOWN_MAP_PROOF_ENABLED
        && townMapManifestState.status === 'ready'
        && townMapManifestState.sourceType === 'index'
        && townMapFocusSurfaceId
        && townMapFocusSurfaceId !== townMapManifestState.activeSurfaceId
    );
    const townMapFocusSurfacePending = Boolean(
        TOWN_MAP_PROOF_ENABLED
        && townMapManifestState.status === 'ready'
        && townMapManifestState.sourceType === 'index'
        && townMapFocusSurfaceId
        && townMapFocusSurfaceId !== townMapManifestState.activeSurfaceId
    );
    const townMapAvailable = Boolean(
        TOWN_MAP_PROOF_ENABLED
        && townMapAssetBaseUrl
        && townMapManifestState.status === 'ready'
        && townMapManifestState.manifest
        && townMapManifestState.activeManifestStatus === 'ready'
        && !townMapSurfaceResolving
        && !townMapFocusSurfaceMismatch
        && townMapCoveragePoints.length
    );
    const townMapSurfacePending = Boolean(
        TOWN_MAP_PROOF_ENABLED
        && (
            townMapManifestState.status === 'loading'
            || (
                townMapManifestState.status === 'ready'
                && townMapManifestState.sourceType === 'index'
                && (
                    townMapManifestState.activeManifestStatus === 'loading'
                    || townMapSurfaceResolving
                    || townMapFocusSurfacePending
                )
            )
        )
    );

    useEffect(() => {
        if (!townMapFocusSurfaceId) return;
        if (
            !TOWN_MAP_PROOF_ENABLED
            || townMapManifestState.sourceType !== 'index'
            || interactiveBasemapMode === 'live'
        ) {
            setTownMapFocusSurfaceId('');
            return;
        }
        if (
            townMapManifestState.activeSurfaceId === townMapFocusSurfaceId
            && townMapManifestState.activeManifestStatus === 'ready'
        ) {
            const clearTimer = window.setTimeout(() => {
                townMapFocusSurfaceClearTimerRef.current = null;
                setTownMapFocusSurfaceId('');
            }, 1200);
            townMapFocusSurfaceClearTimerRef.current = clearTimer;
            return () => {
                window.clearTimeout(clearTimer);
                if (townMapFocusSurfaceClearTimerRef.current === clearTimer) {
                    townMapFocusSurfaceClearTimerRef.current = null;
                }
            };
        }
        return undefined;
    }, [
        interactiveBasemapMode,
        townMapFocusSurfaceId,
        townMapManifestState.activeManifestStatus,
        townMapManifestState.activeSurfaceId,
        townMapManifestState.sourceType,
    ]);
    const printTownMapRootAssetBaseUrl = printMapState.mapStyle === CAREAROUND_MAP_STYLE_GRAY
        ? TOWN_MAP_GRAY_ASSET_BASE_URL
        : TOWN_MAP_ASSET_BASE_URL;
    const printTownMapManifestState = townMapManifestStates[printMapState.mapStyle]
        || createTownMapManifestState();
    const printTownMapAssetBaseUrl = printTownMapManifestState.activeAssetBaseUrl
        || printTownMapRootAssetBaseUrl;
    const printTownMapOverviewRootAssetBaseUrl = printMapState.mapStyle === CAREAROUND_MAP_STYLE_GRAY
        ? TOWN_MAP_GRAY_OVERVIEW_ASSET_BASE_URL
        : TOWN_MAP_OVERVIEW_ASSET_BASE_URL;
    const printTownMapOverviewManifestState = townMapOverviewManifestStates[printMapState.mapStyle]
        || createTownMapManifestState();
    const printTownMapOverviewAssetBaseUrl = printTownMapOverviewManifestState.activeAssetBaseUrl
        || printTownMapOverviewRootAssetBaseUrl;
    const printTownMapViewportSurface = useMemo(() => {
        if (
            !TOWN_MAP_PROOF_ENABLED
            || printTownMapManifestState.status !== 'ready'
            || printTownMapManifestState.sourceType !== 'index'
            || !printTownMapManifestState.index
        ) {
            return null;
        }
        return selectFixedTownSurfaceForViewport(
            printTownMapManifestState.index,
            townMapViewportBounds,
            townMapCoveragePoints,
        );
    }, [
        printTownMapManifestState.index,
        printTownMapManifestState.sourceType,
        printTownMapManifestState.status,
        townMapCoveragePoints,
        townMapViewportBounds,
    ]);
    const printTownMapViewportSurfaceId = printTownMapViewportSurface?.id || '';
    const printTownMapSurfaceResolving = Boolean(
        TOWN_MAP_PROOF_ENABLED
        && printTownMapManifestState.status === 'ready'
        && printTownMapManifestState.sourceType === 'index'
        && printTownMapViewportSurfaceId
        && printTownMapViewportSurfaceId !== printTownMapManifestState.activeSurfaceId
    );
    const printTownMapSurfacePending = Boolean(
        TOWN_MAP_PROOF_ENABLED
        && (
            printTownMapManifestState.status === 'loading'
            || (
                printTownMapManifestState.status === 'ready'
                && printTownMapManifestState.sourceType === 'index'
                && (
                    printTownMapManifestState.activeManifestStatus === 'loading'
                    || printTownMapSurfaceResolving
                )
            )
        )
    );
    const printTownMapOverviewViewportSurface = useMemo(() => {
        if (
            !TOWN_MAP_OVERVIEW_ENABLED
            || printTownMapOverviewManifestState.status !== 'ready'
            || printTownMapOverviewManifestState.sourceType !== 'index'
            || !printTownMapOverviewManifestState.index
        ) {
            return null;
        }
        return selectFixedTownSurfaceForViewport(
            printTownMapOverviewManifestState.index,
            townMapViewportBounds,
            townMapCoveragePoints,
        );
    }, [
        printTownMapOverviewManifestState.index,
        printTownMapOverviewManifestState.sourceType,
        printTownMapOverviewManifestState.status,
        townMapCoveragePoints,
        townMapViewportBounds,
    ]);
    const printTownMapOverviewViewportSurfaceId = printTownMapOverviewViewportSurface?.id || '';
    const printTownMapOverviewSurfaceResolving = Boolean(
        TOWN_MAP_OVERVIEW_ENABLED
        && printTownMapOverviewManifestState.status === 'ready'
        && printTownMapOverviewManifestState.sourceType === 'index'
        && printTownMapOverviewViewportSurfaceId
        && printTownMapOverviewViewportSurfaceId !== printTownMapOverviewManifestState.activeSurfaceId
    );
    const printTownMapOverviewSurfacePending = Boolean(
        TOWN_MAP_OVERVIEW_ENABLED
        && (
            printTownMapOverviewManifestState.status === 'loading'
            || (
                printTownMapOverviewManifestState.status === 'ready'
                && printTownMapOverviewManifestState.sourceType === 'index'
                && (
                    printTownMapOverviewManifestState.activeManifestStatus === 'loading'
                    || printTownMapOverviewSurfaceResolving
                )
            )
        )
    );
    const printTownMapOverviewOutsidePointCount = useMemo(() => {
        if (
            !printTownMapOverviewManifestState.index
            && !printTownMapOverviewManifestState.manifest
        ) {
            return 0;
        }
        return townMapCoveragePoints.filter((point) => (
            !isTownMapPointCoveredByState(point, printTownMapOverviewManifestState)
        )).length;
    }, [printTownMapOverviewManifestState, townMapCoveragePoints]);
    const printTownMapOverviewAvailable = Boolean(
        TOWN_MAP_OVERVIEW_ENABLED
        && printTownMapOverviewAssetBaseUrl
        && printTownMapOverviewManifestState.status === 'ready'
        && printTownMapOverviewManifestState.manifest
        && printTownMapOverviewManifestState.activeManifestStatus === 'ready'
        && !printTownMapOverviewSurfaceResolving
        && townMapCoveragePoints.length
        && printTownMapOverviewOutsidePointCount === 0
    );
    const printTownMapOutsidePointCount = useMemo(() => {
        if (!printTownMapManifestState.index && !printTownMapManifestState.manifest) return 0;
        return townMapCoveragePoints.filter((point) => (
            !isTownMapPointCoveredByState(point, printTownMapManifestState)
        )).length;
    }, [printTownMapManifestState, townMapCoveragePoints]);
    const printTownMapAvailable = Boolean(
        TOWN_MAP_PROOF_ENABLED
        && printTownMapAssetBaseUrl
        && printTownMapManifestState.status === 'ready'
        && printTownMapManifestState.manifest
        && printTownMapManifestState.activeManifestStatus === 'ready'
        && !printTownMapSurfaceResolving
        && townMapCoveragePoints.length
        && printTownMapOutsidePointCount === 0
    );

    const handleBasemapModeChange = useCallback((nextMode) => {
        if (nextMode === 'live') {
            setTownMapFallbackReason('');
            if (mapStudioRuntimeSnapshot) {
                mapStudioControllerRef.current?.patchDesign(
                    { basemap: { detailMode: 'live' } },
                    { enterDesign: true },
                );
            }
            return;
        }
        if (nextMode !== 'town') return;
        if (!townMapAvailable && !townMapOverviewAvailable) {
            return;
        }
        setTownMapFallbackReason('');
        if (mapStudioRuntimeSnapshot) {
            mapStudioControllerRef.current?.patchDesign(
                { basemap: { detailMode: 'auto' } },
                { enterDesign: true },
            );
            return;
        }
        setBasemapMode('auto');
    }, [mapStudioRuntimeSnapshot, townMapAvailable, townMapOverviewAvailable]);

    const handleFixedTownSurfaceFallback = useCallback(({ reason } = {}) => {
        if (!mapStudioRuntimeSnapshot) setBasemapMode('live');
        setTownMapFallbackReason(reason || 'surface-unavailable');
    }, [mapStudioRuntimeSnapshot]);

    const retryTownMapManifests = useCallback(() => {
        setTownMapFallbackReason('');
        setTownMapManifestReloadVersion((current) => current + 1);
    }, []);

    const renderTownMapModeControl = useCallback(({
        mode = 'live',
        townAvailable: activeTownMapAvailable = false,
        townPending = false,
        townViewportEligible = true,
        townZoomEligible = false,
        zoom = null,
        fallbackReason = '',
        surfaceTier = '',
        onModeChange,
        controlVariant = 'overlay',
    } = {}) => {
        const usingOverview = surfaceTier
            ? surfaceTier === 'overview'
            : resolveFixedTownSurfaceTier({
                zoom,
                nativeMinZoom: FIXED_TOWN_SURFACE_MIN_ZOOM,
                overviewConfigured: TOWN_MAP_OVERVIEW_ENABLED,
            }) === 'overview';
        const activeManifestState = usingOverview
            ? townMapOverviewManifestState
            : townMapManifestState;
        const activeAssetBaseUrl = usingOverview
            ? townMapOverviewAssetBaseUrl
            : townMapAssetBaseUrl;
        const activeManifestError = isTownMapManifestStateError(activeManifestState);
        const activeManifestLoading = isTownMapManifestStateLoading(activeManifestState);
        const activeStatus = activeManifestLoading
            ? {
                message: 'Preparing the detailed map…',
                compactMessage: 'Loading detailed…',
            }
            : activeManifestError || !activeAssetBaseUrl
                ? {
                    message: 'Detailed map is unavailable. The regular map is still shown.',
                    compactMessage: 'Detailed unavailable',
                }
                : townMapFallbackReason
                    ? {
                        message: 'Detailed map could not load. The regular map is still shown.',
                        compactMessage: 'Detailed unavailable',
                    }
                    : { message: '', compactMessage: '' };
        const townUnavailableMessage = interactiveBasemapMode === 'auto'
            && activeTownMapAvailable
            && townViewportEligible
            && !townZoomEligible
            ? `Zoom in to level ${FIXED_TOWN_SURFACE_MIN_ZOOM}. Detailed map will turn on automatically.`
            : '';
        const townUnavailableCompactMessage = townUnavailableMessage
            ? `Zoom in to ${FIXED_TOWN_SURFACE_MIN_ZOOM} for Detailed.`
            : '';
        const viewportStatusMessage = !townViewportEligible && townMapAvailable
            ? 'Detailed map is not ready for this area. The regular map is still shown here.'
            : '';
        const compactViewportStatusMessage = viewportStatusMessage
            ? 'Outside Detailed area'
            : '';
        const pendingStatusMessage = townPending
            ? 'Loading detailed map…'
            : activeStatus.message;
        const pendingCompactStatusMessage = townPending
            ? 'Loading detailed…'
            : activeStatus.compactMessage;
        const fallbackStatusMessage = fallbackReason === 'outside-surface'
            ? 'Detailed map is not ready for this area. The regular map is still shown here.'
            : 'Detailed map could not load. The regular map is still shown.';
        const statusMessage = fallbackReason
            ? fallbackStatusMessage
            : (viewportStatusMessage || pendingStatusMessage);
        const compactStatusMessage = fallbackReason
            ? (fallbackReason === 'outside-surface' ? 'Outside Detailed area' : 'Detailed unavailable')
            : (compactViewportStatusMessage || pendingCompactStatusMessage);
        return (
            <TownMapModeControl
                mode={mode}
                townAvailable={activeTownMapAvailable && townViewportEligible && townZoomEligible}
                statusMessage={statusMessage}
                compactStatusMessage={compactStatusMessage}
                townUnavailableMessage={townUnavailableMessage}
                townUnavailableCompactMessage={townUnavailableCompactMessage}
                onModeChange={onModeChange}
                retryLabel={activeManifestError ? 'Retry detailed map' : ''}
                onRetry={retryTownMapManifests}
                variant={controlVariant}
            />
        );
    }, [
        interactiveBasemapMode,
        retryTownMapManifests,
        townMapAssetBaseUrl,
        townMapFallbackReason,
        townMapManifestState,
        townMapOverviewAssetBaseUrl,
        townMapOverviewManifestState,
    ]);
    const mapModeControl = TOWN_MAP_PROOF_ENABLED ? renderTownMapModeControl : null;
    const renderPrintTownMapModeControl = useCallback(({
        mode = 'live',
        townAvailable: activeTownMapAvailable = false,
        townPending = false,
        townZoomEligible = false,
        zoom = null,
        fallbackReason = '',
        surfaceTier = '',
        onModeChange,
        controlVariant = 'overlay',
    } = {}) => {
        const usingOverview = surfaceTier
            ? surfaceTier === 'overview'
            : resolveFixedTownSurfaceTier({
                zoom,
                nativeMinZoom: FIXED_TOWN_SURFACE_MIN_ZOOM,
                overviewConfigured: TOWN_MAP_OVERVIEW_ENABLED,
            }) === 'overview';
        const activeManifestState = usingOverview
            ? printTownMapOverviewManifestState
            : printTownMapManifestState;
        const activeAssetBaseUrl = usingOverview
            ? printTownMapOverviewAssetBaseUrl
            : printTownMapAssetBaseUrl;
        const activeOutsidePointCount = usingOverview
            ? printTownMapOverviewOutsidePointCount
            : printTownMapOutsidePointCount;
        const activeManifestError = isTownMapManifestStateError(activeManifestState);
        const wantsDetailed = printMapState.basemapMode === 'auto';
        const townUnavailableMessage = wantsDetailed && activeTownMapAvailable && !townZoomEligible
            ? `Zoom in to level ${FIXED_TOWN_SURFACE_MIN_ZOOM}. Detailed map will turn on automatically.`
            : '';
        const unavailable = activeManifestError
            || !activeAssetBaseUrl
            || activeOutsidePointCount > 0
            || fallbackReason;
        const statusMessage = unavailable
            ? (activeOutsidePointCount > 0
                ? 'Some places are outside the detailed map area. The regular map is still shown.'
                : 'Detailed map is unavailable. The regular map is still shown.')
            : (townPending ? 'Loading detailed map…' : '');
        const compactStatusMessage = unavailable
            ? statusMessage
            : (townPending ? 'Loading detailed…' : '');
        const canRequestDetailed = activeTownMapAvailable || townPending;
        const handleModeChange = (nextMode) => {
            setPrintMapState((current) => ({
                ...current,
                basemapMode: nextMode === 'town' ? 'auto' : 'live',
            }));
            onModeChange?.(nextMode);
        };
        return (
            <TownMapModeControl
                mode={mode}
                townAvailable={activeTownMapAvailable && townZoomEligible}
                statusMessage={statusMessage}
                compactStatusMessage={compactStatusMessage}
                townUnavailableMessage={townUnavailableMessage}
                townUnavailableCompactMessage={townUnavailableMessage ? `Zoom in to ${FIXED_TOWN_SURFACE_MIN_ZOOM} for Detailed.` : ''}
                onModeChange={handleModeChange}
                onUnavailableTownSelect={() => {
                    if (!canRequestDetailed) return;
                    setPrintMapState((current) => ({ ...current, basemapMode: 'auto' }));
                }}
                retryLabel={activeManifestError ? 'Retry detailed map' : ''}
                onRetry={retryTownMapManifests}
                variant={controlVariant}
            />
        );
    }, [
        printMapState.basemapMode,
        printTownMapAssetBaseUrl,
        printTownMapManifestState,
        printTownMapOverviewAssetBaseUrl,
        printTownMapOverviewManifestState,
        printTownMapOverviewOutsidePointCount,
        printTownMapOutsidePointCount,
        retryTownMapManifests,
    ]);
    const printMapModeControl = TOWN_MAP_PROOF_ENABLED ? renderPrintTownMapModeControl : null;

    const clearMapSelection = useCallback((options = {}) => {
        const preserveTownMapFocusSurface = Boolean(options?.preserveTownMapFocusSurface);
        if (pendingFocusFrameRef.current !== null) {
            window.cancelAnimationFrame(pendingFocusFrameRef.current);
            pendingFocusFrameRef.current = null;
        }
        if (townMapFocusSurfaceClearTimerRef.current !== null) {
            window.clearTimeout(townMapFocusSurfaceClearTimerRef.current);
            townMapFocusSurfaceClearTimerRef.current = null;
        }
        if (!preserveTownMapFocusSurface) {
            setTownMapFocusSurfaceId('');
            annotationActivation.clearActivation();
        }
        setFocusedPlaceKey(null);
        setFocusedPlaceKeys([]);
        setHighlightPlaceKey(null);
        setHoveredPlaceKey(null);
        setHoveredClusterPlaceKeys([]);
        setSelectedClusterPlaceKeys([]);
    }, [annotationActivation.clearActivation]);

    const handleMapFocusHandled = useCallback((handledPlaceKey) => {
        setFocusedPlaceKey((current) => (current === handledPlaceKey ? null : current));
        setFocusedPlaceKeys((current) => (current.join('|') === handledPlaceKey ? [] : current));
    }, []);

    const getHoverPlaceKeys = useCallback((placeKey) => {
        const normalizedPlaceKey = placeKey ? String(placeKey) : '';
        return ownerPresentation.mapFocusPlaceKeysByKey?.[normalizedPlaceKey]
            || ownerPresentation.hoverPlaceKeysByKey?.[normalizedPlaceKey]
            || (normalizedPlaceKey ? [normalizedPlaceKey] : []);
    }, [ownerPresentation.hoverPlaceKeysByKey, ownerPresentation.mapFocusPlaceKeysByKey]);

    const activePlaceKey = (hoveredClusterPlaceKeys.length || selectedClusterPlaceKeys.length)
        ? null
        : (hoveredPlaceKey || highlightPlaceKey || null);
    const activePlaceKeys = hoveredClusterPlaceKeys.length
        ? hoveredClusterPlaceKeys
        : (selectedClusterPlaceKeys.length
            ? selectedClusterPlaceKeys
            : (hoveredPlaceKey ? getHoverPlaceKeys(hoveredPlaceKey) : (activePlaceKey ? getHoverPlaceKeys(activePlaceKey) : [])));
    const effectiveFocusedPlaceKey = (hoveredClusterPlaceKeys.length || selectedClusterPlaceKeys.length)
        ? null
        : focusedPlaceKey;

    async function handleUpdateDetails(nextValues) {
        if (!directory) return;
        setEditSubmitting(true);
        setEditError('');
        try {
            await api.updateMyMap(directory.id, nextValues);
            setEditOpen(false);
            await loadMap();
        } catch (err) {
            console.error(err);
            setEditError(err.message || t('failedUpdateMap'));
        } finally {
            setEditSubmitting(false);
        }
    }

    function openCategoryOrder() {
        if (categoryOrderOptions.length < 1) return;
        setCategoryOrderError('');
        setCategoryOrderOpen(true);
    }

    async function handleUpdateCategoryOrder({ categoryOrder, categoryShapes, categoryStyles }) {
        if (!directory || categoryOrderSubmitting) return;
        setCategoryOrderSubmitting(true);
        setCategoryOrderError('');
        try {
            await api.updateMyMapCategoryOrder(directory.id, { categoryOrder });
            if (mapStudioRuntimeSnapshot) {
                mapStudioControllerRef.current?.patchDesign({
                    pins: { categoryShapes, categoryStyles },
                }, { enterDesign: true });
            }
            const refreshedDirectory = await loadMap();
            if (!refreshedDirectory) {
                setCategoryOrderError(t('failedLoadMap'));
                return;
            }
            setCategoryOrderOpen(false);
        } catch (err) {
            console.error(err);
            setCategoryOrderError(err.message || t('failedUpdateCategoryOrder'));
        } finally {
            setCategoryOrderSubmitting(false);
        }
    }

    async function handleManageAssets({ assets, retainedExistingKeys = [] }) {
        if (!directory || mapAssetMutationInFlightRef.current) return;
        mapAssetMutationInFlightRef.current = true;
        setAddSubmitting(true);
        setAddError('');
        try {
            const { targetKeys, toAdd, toRemove } = buildMyMapAssetMutationPlan(
                directory.assets,
                mergeRetainedMyMapAssets(directory.assets, assets, new Set(retainedExistingKeys)),
            );
            if (toRemove.length && !await printAnnotations.flushPendingChanges()) {
                setAddError(t('failedUpdateMapResources'));
                return;
            }
            await Promise.allSettled([
                ...toAdd.map((asset) => api.addMyMapAsset(directory.id, asset)),
                ...toRemove.map((asset) => api.removeMyMapAsset(directory.id, asset.resourceType, asset.resourceId))
            ]);

            if (toRemove.length) printAnnotations.reload();

            const refreshedDirectory = await loadMap();
            if (!refreshedDirectory) {
                setAddReady(false);
                setAddError(t('failedLoadMap'));
                return;
            }

            setAddReady(true);
            if (!isMyMapAssetSelectionReconciled(refreshedDirectory.assets, targetKeys)) {
                setAddError(t('failedUpdateMapResources'));
                return;
            }

            setAddOpen(false);
        } catch (err) {
            console.error(err);
            setAddError(err.message || t('failedUpdateMapResources'));
        } finally {
            mapAssetMutationInFlightRef.current = false;
            setAddSubmitting(false);
        }
    }

    async function handleAddAreaResources(items, { signal, onProgress } = {}) {
        if (!addReady || !directory || directory.viewer?.isOwner !== true || mapAssetMutationInFlightRef.current) {
            throw new Error(t('failedUpdateMapResources'));
        }
        const targetId = directory.id, targetContext = currentMapCacheKey, targetArea = areaSelectionRef.current;
        const contextController = new AbortController();
        const workSignal = signal ? AbortSignal.any([signal, contextController.signal]) : contextController.signal;
        const operation = { abort: () => contextController.abort() };
        areaResourceOperationRef.current = operation;
        mapAssetMutationInFlightRef.current = true;
        const isCurrent = () => spatialContextRef.current === targetContext && areaSelectionRef.current === targetArea
            && areaResourceOperationRef.current === operation && !contextController.signal.aborted;
        const readOptions = reconcile => ({ cache: 'no-store', networkAttemptsPerBase: 1, signal: reconcile ? contextController.signal : workSignal });
        try {
            const result = await runAreaResourceAddition({ items,
                isCurrent, shouldStop: () => workSignal.aborted || !isCurrent(),
                getMap: ({ reconcile = false } = {}) => api.getMyMap(targetId, readOptions(reconcile)),
                getSaved: ({ reconcile = false } = {}) => api.getSavedAssets(readOptions(reconcile)),
                ensureSaved: ref => api.ensureSavedAsset(ref.resourceType, ref.resourceId, { signal: workSignal, networkAttemptsPerBase: 1 }),
                addToMap: ref => api.addMyMapAsset(targetId, ref, { signal: workSignal, networkAttemptsPerBase: 1 }),
                onProgress: value => { if (isCurrent()) onProgress?.(value); },
            });
            if (isCurrent() && result.map) {
                cacheMyMapDetail(user, targetId, result.map);
                directoryCacheKeyRef.current = targetContext;
                setDirectory(result.map);
            }
            if (isCurrent() && result.savedAssets) applySavedAssetsSnapshot(result.savedAssets, user.id);
            return result;
        } finally {
            mapAssetMutationInFlightRef.current = false;
            if (areaResourceOperationRef.current === operation) areaResourceOperationRef.current = null;
        }
    }

    async function handleSaveManageCatalogAsset(asset) {
        const key = `${asset.resourceType}-${asset.resourceId}`;
        const existing = savedAssets.find((savedAsset) => (
            `${savedAsset.resourceType}-${savedAsset.resourceId}` === key
        ));
        if (existing) return existing;

        const result = await toggleSavedAsset(
            asset.resourceType,
            asset.resourceId,
            asset,
        );
        if (!result?.saved || !result?.item) {
            throw new Error(t('failedSaveResourceFromMap'));
        }
        return result.item;
    }

    async function openManageAssets(options = {}) {
        if (addLoading || addSubmitting) return;
        if (interactiveAnnotationEditor.hasUnfinishedDraft) {
            setActionError(getOwnerMapCanvasMessages(locale).finishDraft);
            return;
        }
        if (interactiveAnnotationEditorOpen && interactiveAnnotationEditor.closeEditor() === false) return;
        setAddSection(options.section === 'area' ? 'area' : 'saved');
        if (!options.area) setAreaSelection(null);
        setPersonalPlacePickerActive(false);
        setAddError('');
        setAddReady(false);
        setAddOpen(true);
        setAddLoading(true);
        const refreshedDirectory = await loadMap();
        setAddLoading(false);
        if (!refreshedDirectory) {
            setAddError(t('failedLoadMap'));
            return;
        }
        setAddReady(true);
    }

    function openPersonalPlacePicker() {
        if (interactiveAnnotationEditorOpen) {
            printAnnotations.saveNow();
            setInteractiveAnnotationEditorOpen(false);
        }
        if (personalPlacePickerActive) {
            setPersonalPlacePickerActive(false);
            setPersonalPlaceError('');
            return;
        }
        setAddOpen(false);
        setEditOpen(false);
        setShareOpen(false);
        setPersonalPlaceModalOpen(false);
        setPersonalPlaceDraft(null);
        setPersonalPlaceError('');
        setPersonalPlaceChooserError('');
        clearMapSelection();
        setPersonalPlaceChooserOpen(true);
    }

    function startCreatingPersonalPlaceOnMap() {
        setPersonalPlaceChooserOpen(false);
        setPersonalPlaceChooserError('');
        setPersonalPlacePickerActive(true);
    }

    function openPersonalPlaceImport() {
        setPersonalPlaceChooserOpen(false);
        setPersonalPlacePickerActive(false);
        setPersonalPlaceImportOpen(true);
    }

    async function refreshPersonalPlaceImport() {
        // Import completion requires both authoritative reads. The ordinary
        // route loader intentionally tolerates library failures.
        const [personalPlaces, map, subcategories] = await Promise.all([
            api.getPersonalPlaces(),
            fetchMyMapWithResilience(() => api.getMyMap(mapId)),
            api.getSubCategories({ suppressAuthExpired: true }).catch(() => []),
        ]);
        if (!Array.isArray(personalPlaces) || !map || Number(map.id) !== Number(mapId)) {
            throw new Error('Places may have been added. Refresh the map before confirming the result.');
        }
        const enrichedDirectory = applySubCategoryMetaToDirectory(map, subcategories);
        const addressBackfilledDirectory = await backfillMissingHardPlaceAddresses(enrichedDirectory);
        const nextDirectory = await backfillGroupFocusPlaceKeys(addressBackfilledDirectory);
        if (activeImportContextRef.current !== currentMapCacheKey) {
            throw new Error('The active map changed. Reopen the map to review the import result.');
        }
        setPersonalPlacesLibrary(personalPlaces);
        cacheMyMapDetail(user, mapId, nextDirectory);
        directoryCacheKeyRef.current = currentMapCacheKey;
        setDirectory(nextDirectory);
        return { personalPlaces, map: nextDirectory };
    }

    function closePersonalPlaceModal() {
        if (personalPlaceSubmitting) return;
        setPersonalPlaceModalOpen(false);
        setPersonalPlaceDraft(null);
        setPersonalPlaceError('');
    }

    function handlePersonalPlaceMapClick({ lat, lng } = {}) {
        if (!personalPlacePickerActive || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
        setPersonalPlaceError('');
        setPersonalPlacePickerActive(false);
        setNearbyAddressSelection({ contextKey: currentMapCacheKey, point: { lat, lng } });
    }

    function finishPersonalPlaceLocation(candidate = null, snapshot = null, manualAddress = false) {
        if (!nearbyAddressPoint || spatialContextRef.current !== currentMapCacheKey) return;
        const hasAddress = candidate && /^\d{6}$/.test(candidate.postalCode);
        setPersonalPlaceDraft({
            id: null, name: candidate?.building && candidate.building !== 'NIL' ? candidate.building : '',
            logoUrl: '', categoryLabel: '',
            address: hasAddress ? candidate.address : '', postalCode: hasAddress ? candidate.postalCode : '',
            lat: hasAddress ? candidate.lat : nearbyAddressPoint.lat,
            lng: hasAddress ? candidate.lng : nearbyAddressPoint.lng,
            locationMode: hasAddress || manualAddress ? 'addressed' : 'map_only',
            addressSnapshot: snapshot, selectedPoint: { ...nearbyAddressPoint },
        });
        setNearbyAddressSelection(null);
        setPersonalPlaceError('');
        setPersonalPlaceModalOpen(true);
    }

    function handleFindWithinArea(annotation) {
        const area = createSpatialAreaFromAnnotation(annotation);
        if (!area) return;
        setAreaSelection({ contextKey: currentMapCacheKey, area, annotationId: annotation.id,
            label: String(annotation.text || '').trim() || String(annotation.type || '') });
        openManageAssets({ section: 'area', area });
    }

    function handleEditPersonalPlace(row) {
        if (!row) return;
        setPersonalPlacePickerActive(false);
        setPersonalPlaceError('');
        setPersonalPlaceDraft({
            id: row.personalPlaceId || row.resourceId,
            name: row.name || '',
            logoUrl: row.logoUrl || '',
            categoryId: row.categoryId || row.personalPlaceCategory?.id || null,
            category: row.personalPlaceCategory || null,
            categoryLabel: row.subCategory || row.categoryLabel || '',
            address: row.address || '',
            postalCode: row.postalCode || '',
            lat: row.lat ?? row.placeLat ?? null,
            lng: row.lng ?? row.placeLng ?? null,
        });
        setPersonalPlaceModalOpen(true);
    }

    async function handleSavePersonalPlace(values) {
        if (!directory || personalPlaceMutationInFlightRef.current) return;
        personalPlaceMutationInFlightRef.current = true;
        setPersonalPlaceSubmitting(true);
        setPersonalPlaceError('');
        setActionError('');
        const editing = Boolean(values?.id);
        try {
            if (editing) {
                await api.updateMyMapPersonalPlace(directory.id, values.id, values);
            } else {
                await api.createMyMapPersonalPlace(directory.id, values);
            }
            setPersonalPlaceModalOpen(false);
            setPersonalPlaceDraft(null);
            setPersonalPlaceActionStatus({
                phase: 'pending',
                message: t('personalPlaceUpdatingMap'),
            });
            const refreshed = await loadMap();
            if (!refreshed) {
                setPersonalPlaceActionStatus(null);
                setActionError(t('failedLoadMap'));
                return;
            }
            setPersonalPlaceActionStatus({
                phase: 'success',
                message: t(editing ? 'personalPlaceUpdated' : 'personalPlaceAddedToMap'),
            });
        } catch (err) {
            console.error(err);
            setPersonalPlaceActionStatus(null);
            setPersonalPlaceError(err.message || t('personalPlaceSaveFailed'));
        } finally {
            personalPlaceMutationInFlightRef.current = false;
            setPersonalPlaceSubmitting(false);
        }
    }

    async function handleAttachPersonalPlaces(personalPlaceIds) {
        if (
            !directory
            || personalPlaceMutationInFlightRef.current
            || !Array.isArray(personalPlaceIds)
            || personalPlaceIds.length === 0
        ) return;
        personalPlaceMutationInFlightRef.current = true;
        setPersonalPlaceChooserSubmitting(true);
        setPersonalPlaceChooserError('');
        setActionError('');
        try {
            await Promise.all(personalPlaceIds.map((personalPlaceId) => (
                api.attachMyMapPersonalPlace(directory.id, personalPlaceId)
            )));
            setPersonalPlaceChooserOpen(false);
            setPersonalPlaceActionStatus({
                phase: 'pending',
                message: t('personalPlaceUpdatingMap'),
            });
            const refreshed = await loadMap();
            if (!refreshed) {
                setPersonalPlaceActionStatus(null);
                setActionError(t('failedLoadMap'));
                return;
            }
            setPersonalPlaceActionStatus({
                phase: 'success',
                message: t(personalPlaceIds.length === 1
                    ? 'personalPlaceAddedToMap'
                    : 'personalPlacesAddedToMap'),
            });
        } catch (err) {
            console.error(err);
            setPersonalPlaceActionStatus(null);
            setPersonalPlaceChooserError(err.message || 'Failed to add personal places to this map.');
        } finally {
            personalPlaceMutationInFlightRef.current = false;
            setPersonalPlaceChooserSubmitting(false);
        }
    }

    async function handleCreatePersonalPlaceCategory(values) {
        setPersonalPlaceCategoryBusy(true);
        setPersonalPlaceCategoryError('');
        try {
            const created = await api.createPersonalPlaceCategory(values);
            setPersonalPlaceCategories((current) => [...current, created]);
        } catch (err) {
            console.error(err);
            setPersonalPlaceCategoryError(err.message || 'Failed to create category.');
        } finally {
            setPersonalPlaceCategoryBusy(false);
        }
    }

    async function handleUpdatePersonalPlaceCategory(categoryId, values) {
        setPersonalPlaceCategoryBusy(true);
        setPersonalPlaceCategoryError('');
        try {
            const updated = await api.updatePersonalPlaceCategory(categoryId, values);
            setPersonalPlaceCategories((current) => current.map((category) => (
                category.id === updated.id ? updated : category
            )));
            setPersonalPlacesLibrary((current) => current.map((place) => (
                place.categoryId === updated.id
                    ? { ...place, categoryLabel: updated.name, category: updated }
                    : place
            )));
            await loadMap();
        } catch (err) {
            console.error(err);
            setPersonalPlaceCategoryError(err.message || 'Failed to update category.');
        } finally {
            setPersonalPlaceCategoryBusy(false);
        }
    }

    async function handleRemoveResource(row) {
        if (!directory) return false;
        const personalPlace = row?.resourceType === 'personal_place';
        if (personalPlace && personalPlaceMutationInFlightRef.current) return false;
        if (!personalPlace && mapCardRemovalInFlightRef.current) return false;
        if (personalPlace) {
            personalPlaceMutationInFlightRef.current = true;
            setPersonalPlaceActionStatus({
                phase: 'pending',
                message: t('personalPlaceRemovingFromMap'),
            });
        } else {
            mapCardRemovalInFlightRef.current = true;
            const confirmed = await requestConfirmation({
                title: t('removeMapResourceTitle'),
                message: t('removeMapResourceMessage', { name: row?.name || t('resource') }),
                details: [t('removeMapResourceDetail')],
                tone: 'danger',
                confirmLabel: t('removeFromMap'),
                cancelLabel: t('cancel'),
            });
            if (!confirmed) {
                mapCardRemovalInFlightRef.current = false;
                return false;
            }
        }
        setActionError('');
        try {
            if (!await printAnnotations.flushPendingChanges()) {
                if (personalPlace) setPersonalPlaceActionStatus(null);
                setActionError(t('failedRemoveMapResource'));
                return false;
            }
            if (personalPlace) {
                await api.deleteMyMapPersonalPlace(directory.id, row.personalPlaceId || row.resourceId);
            } else {
                await api.removeMyMapAsset(directory.id, row.resourceType, row.resourceId);
            }
            printAnnotations.reload();
            if (personalPlace) {
                setPersonalPlaceActionStatus({
                    phase: 'pending',
                    message: t('personalPlaceUpdatingMap'),
                });
            }
            const refreshed = await loadMap();
            if (!refreshed) {
                if (personalPlace) setPersonalPlaceActionStatus(null);
                setActionError(t('failedLoadMap'));
                return false;
            }
            if (personalPlace) {
                setPersonalPlaceActionStatus({
                    phase: 'success',
                    message: t('personalPlaceRemovedFromMap'),
                });
            }
            return true;
        } catch (err) {
            console.error(err);
            if (personalPlace) setPersonalPlaceActionStatus(null);
            setActionError(err.message || (personalPlace ? t('personalPlaceDeleteFailed') : t('failedRemoveMapResource')));
            return false;
        } finally {
            if (personalPlace) personalPlaceMutationInFlightRef.current = false;
            if (!personalPlace) mapCardRemovalInFlightRef.current = false;
        }
    }

    async function handlePublishShare(options = {}) {
        if (!directory) return false;
        const savedStudioSnapshot = await flushMapStudioChanges();
        if (!savedStudioSnapshot) {
            setShareError(t('mapStudioSaveBeforeShare'));
            return false;
        }
        const shareStudioSnapshot = savedStudioSnapshot === true
            ? mapStudioRuntimeSnapshot
            : savedStudioSnapshot;
        setShareSubmitting(true);
        setShareError('');
        try {
            if (typeof options?.includeAnnotations === 'boolean') {
                printAnnotations.replaceAnnotations((current) => current.map((annotation) => (
                    annotation.type === 'image' || annotation.boundarySource ? annotation : {
                        ...annotation,
                        isShared: options.includeAnnotations,
                    }
                )), { recordHistory: false });
            }
            const annotationsReadyForShare = await printAnnotations.flushPendingChanges();
            if (!annotationsReadyForShare) {
                setShareError(t('failedPublishShare'));
                return false;
            }
            const embeddedView = normalizeRegionalDiscoveryEmbeddedView(options.embeddedView);
            await api.publishMyMapShare(directory.id, {
                ...(shareStudioSnapshot?.documentRevision > 0 ? { studioViewId: shareStudioSnapshot.activeViewId } : {}),
                ...(options.noteImagesRevision !== undefined ? { noteImagesRevision: options.noteImagesRevision } : {}),
                ...(embeddedView ? { embeddedView } : {}),
            });
            await loadMap();
            return true;
        } catch (err) {
            console.error(err);
            setShareError(err.message || t('failedPublishShare'));
            return false;
        } finally {
            setShareSubmitting(false);
        }
    }

    function applyConfirmedResourceNotes(row, notes, errorMessage) {
        if (activeNotesContextRef.current !== notesContext || !Array.isArray(notes?.items) || notes.unavailable) {
            throw new Error(errorMessage);
        }
        const versionValid = row.resourceType === 'personal_place'
            ? Number.isSafeInteger(notes.revision) && notes.revision >= 0
            : notes.notesUpdatedAt === null || (typeof notes.notesUpdatedAt === 'string' && Number.isFinite(Date.parse(notes.notesUpdatedAt)));
        if (!versionValid) throw new Error(errorMessage);
        setDirectory(current => activeNotesContextRef.current === notesContext && current?.id === directory.id
            ? applyResourceNotesToDirectory(current, row.resourceType, row.resourceId, notes) : current);
    }

    async function handleLoadResourceNotes(row) {
        if (activeNotesContextRef.current !== notesContext) throw new Error(t('failedLoadMap'));
        const latest = await api.getMyMap(directory.id, { cache: 'no-store' });
        const rows = row.resourceType === 'personal_place' ? latest?.personalPlaces : latest?.assets;
        const saved = rows?.find(item => item.resourceType === row.resourceType && Number(item.resourceId) === Number(row.resourceId));
        if (latest?.id !== directory.id || !saved) throw new Error(t('failedLoadMap'));
        applyConfirmedResourceNotes(row, saved.notes, t('failedLoadMap'));
    }

    async function handleUpdateResourceNotes(row, notes, options = {}) {
        if (!directory || activeNotesContextRef.current !== notesContext || !row?.resourceType || !row?.resourceId || row.notes?.unavailable) throw new Error(t('failedSaveMapNotes'));
        setActionError('');
        const updated = row.resourceType === 'personal_place'
            ? await api.updateMyMapPersonalPlaceNotes(directory.id, row.resourceId, notes, options)
            : await api.updateMyMapAssetNotes(directory.id, row.resourceType, row.resourceId, notes, options);
        applyConfirmedResourceNotes(row, updated?.notes, t('failedSaveMapNotes'));
        return updated;
    }

    function handleUpdateResourceImages(row, images, metadata) {
        setDirectory(current => ({ ...applyMapNoteImagesToDirectory(current, row, images),
            noteImagesRevision: metadata.revision, noteImagesUpdatedAt: metadata.updatedAt }));
    }

    function handleEditResourceShortDescription(row) {
        if (!row) return;
        setShortDescriptionError('');
        setShortDescriptionRow(row);
    }

    function closeResourceShortDescription() {
        if (shortDescriptionSubmitting) return;
        setShortDescriptionRow(null);
        setShortDescriptionError('');
    }

    async function handleSaveResourceShortDescription(descriptorPatch) {
        if (!directory || !shortDescriptionRow) return;
        setShortDescriptionSubmitting(true);
        setShortDescriptionError('');
        try {
            const updated = shortDescriptionRow.resourceType === 'personal_place'
                ? await api.updateMyMapPersonalPlaceShortDescriptor(
                    directory.id,
                    shortDescriptionRow.personalPlaceId || shortDescriptionRow.resourceId,
                    descriptorPatch
                )
                : await api.updateMyMapAssetShortDescriptor(
                    directory.id,
                    shortDescriptionRow.resourceType,
                    shortDescriptionRow.resourceId,
                    descriptorPatch
                );
            setDirectory((current) => applyResourceShortDescriptorToDirectory(
                current,
                shortDescriptionRow.resourceType,
                shortDescriptionRow.resourceId,
                {
                    shortDescriptor: updated?.shortDescriptor ?? descriptorPatch.shortDescriptor,
                    shortDescriptorTextColor: updated?.shortDescriptorTextColor ?? null,
                    shortDescriptorHighlightColor: updated?.shortDescriptorHighlightColor ?? null,
                    shortDescriptors: updated?.shortDescriptors ?? descriptorPatch.shortDescriptors ?? [],
                }
            ));
            setShortDescriptionRow(null);
        } catch (err) {
            console.error(err);
            setShortDescriptionError(err.message || 'Failed to update short description.');
        } finally {
            setShortDescriptionSubmitting(false);
        }
    }

    async function handleUnpublishShare() {
        if (!directory) return;
        setShareSubmitting(true);
        setShareError('');
        try {
            await api.unpublishMyMapShare(directory.id);
            await loadMap();
        } catch (err) {
            console.error(err);
            setShareError(err.message || t('failedUnpublishShare'));
        } finally {
            setShareSubmitting(false);
        }
    }

    async function handleUpdateEmbed(settings) {
        if (!directory) return false;
        setShareSubmitting(true);
        setShareError('');
        try {
            await api.updateMyMapEmbed(directory.id, settings);
            const refreshed = await loadMap();
            return refreshed !== false;
        } catch (err) {
            console.error(err);
            setShareError(err.message || t('failed'));
            return false;
        } finally {
            setShareSubmitting(false);
        }
    }

    function focusPlaceOnMap(placeKey) {
        const mapFocusPlaceKeys = ownerPresentation.mapFocusPlaceKeysByKey?.[placeKey] || [];
        const resolvedPlaceKey = ownerPresentation.groupKeyByPlaceKey?.[placeKey] || placeKey;
        const singleFocusPlaceKey = mapFocusPlaceKeys.length === 1
            ? (ownerPresentation.groupKeyByPlaceKey?.[mapFocusPlaceKeys[0]] || mapFocusPlaceKeys[0])
            : resolvedPlaceKey;
        if (!singleFocusPlaceKey && !mapFocusPlaceKeys.length) return;
        clearMapSelection({ preserveTownMapFocusSurface: true });
        let nextTownMapFocusSurfaceId = '';
        if (
            TOWN_MAP_PROOF_ENABLED
            && mapFocusPlaceKeys.length <= 1
            && townMapManifestState.status === 'ready'
            && townMapManifestState.sourceType === 'index'
            && townMapManifestState.index
            && interactiveBasemapMode !== 'live'
        ) {
            const focusKeys = [
                singleFocusPlaceKey,
                resolvedPlaceKey,
                placeKey,
                ...mapFocusPlaceKeys.map((key) => ownerPresentation.groupKeyByPlaceKey?.[key] || key),
            ].filter(Boolean).map((key) => String(key));
            const focusKeySet = new Set(focusKeys);
            const focusPin = (ownerPresentation.pins || []).find((pin) => {
                if (!pin) return false;
                if (focusKeySet.has(String(pin.placeKey))) return true;
                return (pin.memberPlaceKeys || []).some((key) => focusKeySet.has(String(key)));
            });
            const focusSurface = focusPin
                ? selectFixedTownSurfaceForViewport(
                    townMapManifestState.index,
                    null,
                    [{ id: focusPin.placeKey, lat: focusPin.lat, lng: focusPin.lng }],
                )
                : null;
            nextTownMapFocusSurfaceId = focusSurface?.id || '';
        }
        flushSync(() => {
            setTownMapFocusSurfaceId(nextTownMapFocusSurfaceId);
        });
        pendingFocusFrameRef.current = window.requestAnimationFrame(() => {
            pendingFocusFrameRef.current = null;
            setSelectionScrollRequest((value) => value + 1);
            if (mapFocusPlaceKeys.length > 1) {
                setFocusedPlaceKeys(mapFocusPlaceKeys);
                setHighlightPlaceKey(String(placeKey));
                return;
            }
            setFocusedPlaceKey(`${singleFocusPlaceKey}:zoom`);
            setHighlightPlaceKey(String(placeKey));
        });
    }

    function handleViewSection(placeKey) {
        setQuery('');
        focusPlaceOnMap(placeKey);
    }

    function handleViewOnMap(placeKey) {
        focusPlaceOnMap(placeKey);
    }

    const handleMapHoverStart = useCallback((placeKey) => {
        if (suspendMapInteraction || !placeKey) return;
        setHighlightPlaceKey(null);
        setHoveredClusterPlaceKeys([]);
        setSelectedClusterPlaceKeys([]);
        setHoveredPlaceKey(String(placeKey));
    }, [suspendMapInteraction]);

    const handleMapHoverEnd = useCallback((placeKey) => {
        setHoveredPlaceKey((current) => (String(current) === String(placeKey) ? null : current));
    }, []);

    const handleMapClusterHoverStart = useCallback((placeKeys) => {
        if (suspendMapInteraction || !placeKeys?.length) return;
        setHighlightPlaceKey(null);
        setHoveredPlaceKey(null);
        setSelectedClusterPlaceKeys([]);
        setHoveredClusterPlaceKeys(placeKeys.map((value) => String(value)));
    }, [suspendMapInteraction]);

    const handleMapClusterHoverEnd = useCallback((placeKeys) => {
        const normalizedKeys = new Set((placeKeys || []).map((value) => String(value)));
        setHoveredClusterPlaceKeys((current) => current.filter((value) => !normalizedKeys.has(String(value))));
    }, []);

    const handleMapClusterSelect = useCallback((placeKeys) => {
        if (suspendMapInteraction || !placeKeys?.length) return;
        setFocusedPlaceKey(null);
        setFocusedPlaceKeys([]);
        setHighlightPlaceKey(null);
        setHoveredPlaceKey(null);
        setHoveredClusterPlaceKeys([]);
        setSelectedClusterPlaceKeys(placeKeys.map((value) => String(value)));
        setSelectionScrollRequest((value) => value + 1);
    }, [suspendMapInteraction]);

    useEffect(() => () => {
        if (pendingFocusFrameRef.current !== null) {
            window.cancelAnimationFrame(pendingFocusFrameRef.current);
        }
    }, []);

    async function openPrintView() {
        if (interactiveAnnotationEditorOpen) {
            printAnnotations.saveNow();
            setInteractiveAnnotationEditorOpen(false);
        }
        const savedStudioSnapshot = await flushMapStudioChanges();
        if (!savedStudioSnapshot) {
            setActionError(t('mapStudioSaveFailed'));
            return;
        }
        const currentStudioSnapshot = savedStudioSnapshot === true
            ? mapStudioRuntimeSnapshot
            : savedStudioSnapshot;
        const studioSnapshot = currentStudioSnapshot?.design
            ? {
                id: currentStudioSnapshot.activeViewId,
                name: currentStudioSnapshot.activeViewName,
                design: currentStudioSnapshot.design,
                designDirty: Boolean(currentStudioSnapshot.designDirty),
            }
            : null;
        const routeViewport = resolveMapStudioRouteViewport(
            mapStudioRouteViewportRef.current,
            mapStudioViewportContext,
        );
        const runtimeCameraView = routeViewport.cameraView
            || currentStudioSnapshot?.exploration?.cameraView
            || null;
        pendingPrintStudioViewRef.current = studioSnapshot;
        setActivePrintStudioView(studioSnapshot);
        setPrintStudioLoadError('');
        exportCareMapGestures.onBearingChange(careMapGestures.bearing);
        setPrintMapState(studioSnapshot
            ? buildMapStudioPrintState(
                studioSnapshot.design,
                createMapStudioExportSettings(),
                {
                    cameraView: runtimeCameraView,
                    heightPx: routeViewport.heightPx,
                },
            )
            : createOwnerPrintMapState(mapStyle, OWNER_PRINT_BASEMAP_OPTIONS));
        setPrintAnnotationEditorOpen(false);
        setPrintShortDescriptionMode(false);
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set('view', 'print');
        if (studioSnapshot) nextParams.set('studioView', studioSnapshot.id);
        else nextParams.delete('studioView');
        setSearchParams(nextParams);
    }

    function toggleInteractiveAnnotationEditor() {
        if (!canEditPrintAnnotations || !printAnnotationsReady) return;
        if (interactiveAnnotationEditorOpen) {
            printAnnotations.saveNow();
            setInteractiveAnnotationEditorOpen(false);
            return;
        }
        setPersonalPlacePickerActive(false);
        setInteractiveShortDescriptionMode(false);
        setPinVisibilityMode(false);
        setResourceRemovalMode(false);
        printAnnotations.reload();
        setInteractiveAnnotationEditorOpen(true);
    }

    function toggleInteractiveShortDescription() {
        if (interactiveAnnotationEditorOpen) {
            printAnnotations.saveNow();
            setInteractiveAnnotationEditorOpen(false);
        }
        setPinVisibilityMode(false);
        setResourceRemovalMode(false);
        setInteractiveShortDescriptionMode((current) => !current);
    }

    function togglePinVisibilityMode() {
        if (!pinVisibilityMode) {
            if (interactiveAnnotationEditorOpen) {
                printAnnotations.saveNow();
                setInteractiveAnnotationEditorOpen(false);
            }
            setInteractiveShortDescriptionMode(false);
            setResourceRemovalMode(false);
        }
        setPinVisibilityMode((current) => !current);
    }

    function toggleResourceRemovalMode() {
        if (!resourceRemovalMode) {
            if (interactiveAnnotationEditorOpen) {
                printAnnotations.saveNow();
                setInteractiveAnnotationEditorOpen(false);
            }
            setInteractiveShortDescriptionMode(false);
            setPinVisibilityMode(false);
        }
        setResourceRemovalMode((current) => !current);
    }

    function handleTogglePinVisibility(placeKey) {
        const normalizedPlaceKey = String(placeKey || '').trim();
        if (!normalizedPlaceKey || !mapStudioRuntimeSnapshot?.design) return;

        const hiddenPlaceKeys = new Set(
            mapStudioRuntimeSnapshot.design.pins?.hiddenPlaceKeys || [],
        );
        if (hiddenPlaceKeys.has(normalizedPlaceKey)) hiddenPlaceKeys.delete(normalizedPlaceKey);
        else hiddenPlaceKeys.add(normalizedPlaceKey);

        mapStudioControllerRef.current?.patchDesign(
            { pins: { hiddenPlaceKeys: [...hiddenPlaceKeys].sort() } },
            { enterDesign: true },
        );
        clearMapSelection();
    }

    function openMapDetailsEditor() {
        setEditError('');
        setEditOpen(true);
    }

    function openMapShare() {
        setShareError('');
        setShareOpen(true);
    }

    function openExistingDesktopMapStudio() {
        setMapFirstOpen(false);
        window.requestAnimationFrame(() => document.querySelector('[data-map-studio-top-row] button')?.focus());
    }

    function openMapStudioLayoutSettings() {
        mapStudioControllerRef.current?.openLayoutSettings();
    }

    function closePrintView() {
        printAnnotations.saveNow();
        setPrintAnnotationEditorOpen(false);
        setPrintShortDescriptionMode(false);
        setActivePrintStudioView(null);
        setPrintStudioLoadError('');
        pendingPrintStudioViewRef.current = null;
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('view');
        nextParams.delete('studioView');
        setSearchParams(nextParams);
    }

    function togglePrintAnnotationEditor() {
        if (!printAnnotationsReady) return;
        if (printAnnotationEditorOpen) {
            setPrintAnnotationEditorOpen(false);
            return;
        }

        printAnnotations.reload();
        setPrintMapState((current) => ({
            ...current,
            annotationLayer: PRINT_MAP_ANNOTATION_LAYER_SHOW,
            ...(!isFullMapPrintLayout ? {
                layoutPreset: PRINT_MAP_LAYOUT_FULL,
            } : {}),
        }));
        setPrintAnnotationEditorOpen(true);
    }

    const spatialDialogs = (<>
        {nearbyAddressPoint ? <NearbyAddressPicker key={`nearby:${currentMapCacheKey}`} point={nearbyAddressPoint}
            onClose={() => setNearbyAddressSelection(null)} onChoose={finishPersonalPlaceLocation}
            onMapOnly={() => finishPersonalPlaceLocation()} onManual={() => finishPersonalPlaceLocation(null, null, true)} /> : null}
    </>);

    const spatialAreaChoices = useMemo(() => !addOpen || isPrintView ? [] : printAnnotations.annotations.flatMap((annotation, index) => {
        const area = createSpatialAreaFromAnnotation(annotation);
        return area ? [{ id: annotation.id, area,
            label: String(annotation.text || '').trim() || `${String(annotation.type || '')} ${index + 1}` }] : [];
    }), [addOpen, isPrintView, printAnnotations.annotations]);
    const withinAreaContent = !isPrintView ? <MapAreaResourceWorkspace areas={spatialAreaChoices}
        selection={spatialArea ? areaSelection : null} mapName={directory?.name} existingAssets={directory?.assets || []}
        scopeKey={currentMapCacheKey} disabled={!addReady || Boolean(savedAssetsLoadError)} busy={addSubmitting}
        onSelectArea={choice => setAreaSelection(choice ? { contextKey: currentMapCacheKey, area: choice.area, annotationId: choice.id, label: choice.label } : null)}
        onDrawArea={({ canvas = false } = {}) => {
            if (addSubmitting) return;
            setAddOpen(false); setAddReady(false); setAreaSelection(null);
            if (!canvas && !interactiveAnnotationEditorOpen) toggleInteractiveAnnotationEditor();
        }}
        onSaveAndAdd={handleAddAreaResources} onBusyChange={setAddSubmitting} /> : null;

    guidedSelectionRef.current={annotation:interactiveAnnotationEditor.selectedAnnotation,hasUnfinishedDraft:interactiveAnnotationEditor.hasUnfinishedDraft};
    const guidedDraft = boundaryWorkflow?.draft;
    const guidedActive = Boolean(guidedDraft && !boundaryWorkflow.loggingOut && !isPrintView
        && directory?.viewer?.isOwner === true
        && isGuidedBoundaryEntry({draft:guidedDraft,state:boundaryLocation.state,mapId,ownerId:user?.id}));
    const guidedEntryKey = guidedActive ? `${guidedDraft.workflowId}:${mapId}:${boundaryLocation.key}` : '';
    useEffect(() => {
        if (!guidedActive || !printAnnotationsReady || guidedEntries.current.has(guidedEntryKey)) return;
        const session=boundaryWorkflow.session,token=session.capture();let active=true;
        // The established focus helper flushes synchronously for user events.
        // Guided admission runs after this lifecycle, under the same entry fence.
        queueMicrotask(() => {
            if (!active || !session.isCurrent(token) || guidedEntries.current.has(guidedEntryKey)) return;
            const placeKey=`hard-${guidedDraft.hardAssetId}`;
            const place=(directory.places || []).find(place=>place.placeKey===placeKey);
            const pin=(ownerPresentation.pins || []).find(pin=>pin.placeKey===placeKey || pin.memberPlaceKeys?.includes(placeKey));
            if (!place?.hasCoordinates || !Number.isFinite(Number(place.lat)) || !Number.isFinite(Number(place.lng)) || !pin) return;
            focusPlaceOnMap(placeKey);
            guidedEntries.current.add(guidedEntryKey);
            setInteractiveAnnotationEditorOpen(true);
            interactiveAnnotationEditor.selectTool('polygon');
            if (!splitWorkspace) setEditingCanvasOpen(true);
        });
        return () => {active=false;};
    }, [guidedActive,guidedEntryKey,printAnnotationsReady,directory,ownerPresentation.pins]);
    async function returnGuidedBoundary() {
        if (!guidedActive || guidedReturnFlight.current) return;
        const token=boundaryWorkflow.session.capture();
        guidedReturnFlight.current=true;setGuidedBusy(true);setGuidedError('');setGuidedNeedsReview(false);
        try {
            await boundaryWorkflow.acceptSavedBoundary({mapId,selectedAnnotation:interactiveAnnotationEditor.selectedAnnotation,
                hasUnfinishedDraft:interactiveAnnotationEditor.hasUnfinishedDraft,flushPendingChanges:printAnnotations.flushPendingChanges,
                readSavedDocument:()=>api.getMyMapPrintAnnotations(mapId),readCurrentSelection:()=>guidedSelectionRef.current});
        } catch(failure) {if(boundaryWorkflow.session.isCurrent(token)){setGuidedError(failure.message);setGuidedNeedsReview(failure.code==='BOUNDARY_SOURCE_REVIEW_REQUIRED');}}
        finally {guidedReturnFlight.current=false;if(boundaryWorkflow.session.isCurrent(token))setGuidedBusy(false);}
    }
    const guidedControls = guidedActive ? <GuidedBoundaryControls workflow={guidedDraft} busy={guidedBusy} error={guidedError}
        hasUnfinishedDraft={interactiveAnnotationEditor.hasUnfinishedDraft} returnInCanvas={editingCanvasOpen}
        onUseBoundary={returnGuidedBoundary} onReviewSaved={guidedNeedsReview ? ()=>{printAnnotations.reload();setGuidedError('');setGuidedNeedsReview(false);} : null} onCancel={async()=>{const pending=boundaryWorkflow.cancel();const token=boundaryWorkflow.session.capture();const message=await pending;if(boundaryWorkflow.session.isCurrent(token))setActionError(message);}} /> : null;

    if (loading || (directory && directoryCacheKeyRef.current !== currentMapCacheKey)) {
        return (
            <div className="min-h-[calc(100vh-4rem)] bg-slate-50" data-route-cache-version={MY_MAP_ROUTE_CACHE_VERSION}>
                <div className="mx-auto w-full max-w-[1800px] px-4 py-6 sm:px-6 xl:px-10 2xl:px-14">
                    <MapDetailLoadingState />
                </div>
            </div>
        );
    }

    if (error || !directory) {
        return (
            <div className="min-h-[calc(100vh-4rem)] bg-slate-50" data-route-cache-version={MY_MAP_ROUTE_CACHE_VERSION}>
                <div className="mx-auto w-full max-w-3xl px-4 py-12 text-center sm:px-6 lg:px-8">
                    <div className="rounded-[32px] border border-dashed border-slate-200 bg-white px-6 py-16 shadow-sm">
                        <h1 className="text-2xl font-bold text-slate-900">{t('mapNotAvailable')}</h1>
                        <p className="mx-auto mt-2 max-w-lg text-sm text-slate-500">
                            {error || t('mapNotAvailableDescription')}
                        </p>
                        {boundaryWorkflow?.draft && !boundaryWorkflow.loggingOut ? <Link to="/dashboard/resources" state={boundaryWorkflow.session.pointers()} className="btn-ghost mt-4">Recover boundary workflow</Link> : null}
                        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                            <button type="button" onClick={loadMap} className="btn-primary inline-flex justify-center">
                                {t('phoneLoginTryAgainButton')}
                            </button>
                            <Link to="/my-directory?section=my-maps" className="btn-ghost inline-flex justify-center border border-slate-200 text-slate-700">
                                <ArrowLeft size={16} />
                                {t('backToMyMaps')}
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    const ownerToolbarActionProps = {
        onArrangeCategories: openCategoryOrder,
        categoryCount: categoryOrderOptions.length,
        onAddPersonalPlace: openPersonalPlacePicker,
        personalPlacePickerActive,
        onToggleShortDescription: toggleInteractiveShortDescription,
        shortDescriptionMode: interactiveShortDescriptionMode,
        onToggleAnnotations: toggleInteractiveAnnotationEditor,
        annotationEditing: interactiveAnnotationEditorOpen,
        canEditAnnotations: canEditPrintAnnotations,
        annotationsReady: printAnnotationsReady,
        onToggleResourceRemoval: toggleResourceRemovalMode,
        resourceRemovalMode,
        onTogglePinVisibility: togglePinVisibilityMode,
        pinVisibilityMode,
        onEditLayout: openMapStudioLayoutSettings,
        editLayoutDisabled: !mapStudioRuntimeSnapshot,
        onEditDetails: openMapDetailsEditor,
        onOpenPrintView: openPrintView,
        onOpenShare: openMapShare,
        renderPdfExportButton,
    };
    const annotationGroupsDisabled = !canEditPrintAnnotations || directory?.viewer?.isOwner !== true
        || !['saved', 'unsaved'].includes(printAnnotations.status) || interactiveAnnotationEditor.hasUnfinishedDraft;
    const changeAnnotationGroup = async (ids, groupName) => {
        if (annotationGroupsDisabled) return false;
        const operation = { mapId, failed: false, reverted: false };
        annotationGroupOperationRef.current = operation;
        printAnnotations.replaceAnnotations(current => {
            const next = assignAnnotationGroup(current, ids, groupName);
            operation.beforeDocument = JSON.stringify(current);
            operation.expectedDocument = JSON.stringify(normalizePrintAnnotations(next));
            return next;
        });
        // Studio can organize annotations with the drawing editor closed; use
        // its existing revision queue and history, rather than a second save path.
        const saved = Boolean(await printAnnotations.saveNow());
        if (annotationGroupOperationRef.current === operation) operation.failed = !saved;
        return saved;
    };
    const groupOperationContext = {
        mapId, annotations: printAnnotations.annotations, canUndo: printAnnotations.canUndo,
        ownerReady: canEditPrintAnnotations && directory?.viewer?.isOwner === true
            && ['saved', 'unsaved', 'error'].includes(printAnnotations.status) && !interactiveAnnotationEditor.hasUnfinishedDraft,
    };
    const undoAnnotationGroup = async () => {
        const operation = annotationGroupOperationRef.current;
        if (!canUndoAnnotationGroupOperation(operation, groupOperationContext)) return false;
        operation.reverted = true;
        printAnnotations.undo();
        operation.expectedDocument = operation.beforeDocument;
        const saved = Boolean(await printAnnotations.saveNow());
        if (annotationGroupOperationRef.current === operation) operation.failed = !saved;
        return saved;
    };
    const retryAnnotationGroup = async () => {
        const operation = annotationGroupOperationRef.current;
        if (!canRetryAnnotationGroupOperation(operation, groupOperationContext)) return false;
        const saved = Boolean(await printAnnotations.saveNow());
        if (annotationGroupOperationRef.current === operation) operation.failed = !saved;
        return saved;
    };
    const ownerMapStudioPanel = (
        <MapStudioViewsPanel
            ref={mapStudioControllerRef}
            mapId={mapId}
            initialViewId={searchParams.get('workspaceView') || ''}
            defaultMapStyle={mapStyle}
            defaultDetailMode={basemapMode}
            resourceLayerCatalog={mapStudioResourceLayerCatalog}
            annotationLayerCatalog={printAnnotations.annotations.map((annotation, index) => ({
                id: annotation.id,
                type: annotation.type,
                boundarySource: annotation.boundarySource,
                groupName: annotation.groupName,
                label: String(annotation.text || '').trim()
                    || `${String(annotation.type || 'Annotation').replace(/-/g, ' ')} ${index + 1}`,
            }))}
            onAnnotationGroupChange={changeAnnotationGroup}
            onAnnotationGroupUndo={undoAnnotationGroup}
            canUndoAnnotationGroup={canUndoAnnotationGroupOperation(annotationGroupOperationRef.current, groupOperationContext)}
            onAnnotationGroupRetry={retryAnnotationGroup}
            canRetryAnnotationGroup={canRetryAnnotationGroupOperation(annotationGroupOperationRef.current, groupOperationContext)}
            annotationGroupsDisabled={annotationGroupsDisabled}
            onOwnerSessionChange={handleOwnerMapStudioSessionChange}
            presentation={splitWorkspace ? 'workspace' : 'current'}
            onSaveStateChange={setStudioSaveState}
        />
    );
    const ownerWorkspace = splitWorkspace ? {
        ...ownerToolbarActionProps,
        directory, query, onQueryChange: setQuery, anchorState, actionError,
        onAddAssets: openManageAssets,
        studioPanel: ownerMapStudioPanel,
        studioState: studioSaveState,
        onSelectView: nextViewId => mapStudioControllerRef.current?.selectView(nextViewId),
        annotationControls: <>{guidedControls}{interactiveAnnotationEditor.inspectorControls}</>,
        onOpenStudio: openMapStudioLayoutSettings,
        onExplore: async () => {
            if (await flushMapStudioChanges()) mapStudioControllerRef.current?.setMode('explore');
        },
        onCurrentLayout: async () => {
            if (interactiveAnnotationEditorOpen || personalPlacePickerActive) return;
            const snapshot = await flushMapStudioChanges();
            if (!snapshot) {
                setActionError(t('mapStudioSaveFailed'));
                return;
            }
            window.location.assign(currentOwnerWorkspaceUrl(window.location.href, snapshot.activeViewId));
        },
    } : null;
    const editingCanvasConfiguration = {
        ...ownerToolbarActionProps,
        canvasAvailable: !splitWorkspace,
        guidedReturn: guidedActive ? {label:'Return to Edit zone',onReturn:returnGuidedBoundary,
            disabled:guidedBusy || interactiveAnnotationEditor.hasUnfinishedDraft || !interactiveAnnotationEditor.selectedAnnotation,
            controls:guidedControls,entryKey:guidedEntryKey} : null,
        directory,
        ownerKey: user?.id || '',
        mapId,
        actionError,
        studioState: studioSaveState,
        annotationStatus: printAnnotations.status,
        annotationError: printAnnotations.error,
        annotationTool: interactiveAnnotationEditor.tool,
        bearing: careMapGestures.bearing,
        hasUnfinishedDraft: interactiveAnnotationEditor.hasUnfinishedDraft,
        hasTemporaryMeasurement: interactiveAnnotationEditor.hasTemporaryMeasurement,
        onClearTemporaryMeasurement: interactiveAnnotationEditor.clearTemporaryMeasurement,
        onCancelAnnotationDraft: interactiveAnnotationEditor.cancelDraft,
        onCloseAnnotations: interactiveAnnotationEditor.closeEditor,
        onSelectAnnotationTool: interactiveAnnotationEditor.selectTool,
        onOpenStudio: openMapStudioLayoutSettings,
        onSelectView: nextViewId => mapStudioControllerRef.current?.selectView(nextViewId),
        onAddAssets: openManageAssets,
    };
    const ownerMapStudioRuntime = mapStudioInteractiveModel ? {
        ...mapStudioInteractiveModel,
        directoryMap: {
            ...mapStudioInteractiveModel.directoryMap,
            mapViewState: interactiveMapViewState,
            preserveFixedViewOnLayoutChange,
        },
        layoutSignature: `v2-map:${mapStudioLayoutSignature}`,
        heightResetKey: mapStudioRuntimeSnapshot.activeViewId,
        mapHeightPx: resolvedMapStudioRouteViewport.heightPx,
        mapStyleDescription: t('mapStudioMapColourScope'),
        onMapStyleChange: handleMapStudioMapStyleChange,
        onMapViewStateChange: handleInteractiveMapViewStateChange,
        onMapHeightChange: handleInteractiveMapHeightChange,
    } : null;
    const studioMapHeight = mapStudioInteractiveModel?.layout?.mapHeight || 'standard';
    const classicMapStudioMapProps = {
        ownerToolMenu: directory?.viewer?.isOwner === true,
        inspectionOverlay: ownerMapInspectionOverlay,
        careMapGestures,
        layoutSignature: `classic-map:${mapStudioLayoutSignature}`,
        mapStyleOverride: mapStudioInteractiveModel?.directoryMap?.mapStyleOverride ?? null,
        onMapStyleOverrideChange: mapStudioInteractiveModel
            ? handleMapStudioMapStyleChange
            : null,
        mapStyleDescription: mapStudioInteractiveModel
            ? t('mapStudioMapColourScope')
            : undefined,
        mapViewState: interactiveMapViewState,
        preserveFixedViewOnLayoutChange,
        markerScale: mapStudioInteractiveModel?.directoryMap?.markerScale ?? 1,
        printBadgeScale: mapStudioInteractiveModel?.directoryMap?.markerScale ?? 1,
        pinBadgeMode: mapStudioInteractiveModel?.directoryMap?.pinBadgeMode ?? 'count',
        pinCategoryIconMode: mapStudioInteractiveModel?.directoryMap?.pinCategoryIconMode ?? 'auto',
        clusterMarkerMode: mapStudioInteractiveModel?.directoryMap?.clusterMarkerMode ?? 'bubble',
        numberedPinShapesByCategory: mapStudioInteractiveModel?.directoryMap?.numberedPinShapesByCategory ?? {},
        numberedPinStylesByCategory: mapStudioInteractiveModel?.directoryMap?.numberedPinStylesByCategory ?? {},
        showPins: mapStudioInteractiveModel?.resourceLayer?.visible ?? true,
        onMapViewStateChange: mapStudioInteractiveModel
            ? handleInteractiveMapViewStateChange
            : null,
    };
    const classicMarkerMode = mapStudioInteractiveModel?.directoryMap?.markerMode || 'number';

    if (isPrintView) {
        return (
            <div className="min-h-screen bg-white" data-route-cache-version={MY_MAP_ROUTE_CACHE_VERSION}>
                <div
                    className="sticky top-[56px] z-[1150] border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur print:hidden sm:top-[64px]"
                    data-owner-print-toolbar="true"
                >
                    <div className="relative flex w-full flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
                        <div
                            className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-start"
                            data-print-toolbar-actions="true"
                        >
                            <button
                                type="button"
                                onClick={closePrintView}
                                className="btn-ghost min-h-11 w-full justify-center border border-slate-200 px-3 text-xs text-slate-700 sm:w-auto sm:text-sm"
                            >
                                <ArrowLeft size={16} />
                                {t('backToInteractiveView')}
                            </button>
                            {!activePrintStudioView ? (<>
                            <button
                                type="button"
                                onClick={() => {
                                    setPrintAnnotationEditorOpen(false);
                                    openCategoryOrder();
                                }}
                                disabled={categoryOrderOptions.length < 2}
                                className="btn-ghost min-h-11 w-full justify-center border border-slate-200 px-3 text-xs text-slate-700 disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto sm:text-sm"
                                data-print-category-order-trigger="true"
                            >
                                <ListOrdered size={16} aria-hidden="true" />
                                {t('arrangeCategories')}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setPrintAnnotationEditorOpen(false);
                                    openPersonalPlacePicker();
                                }}
                                className={`btn-ghost min-h-11 w-full justify-center border px-3 text-xs sm:w-auto sm:text-sm ${
                                    personalPlacePickerActive
                                        ? 'border-brand-600 bg-brand-50 text-brand-800'
                                        : 'border-slate-200 text-slate-700'
                                }`}
                                aria-pressed={personalPlacePickerActive}
                                data-print-personal-place-trigger="true"
                            >
                                <MapPin size={16} aria-hidden="true" />
                                {personalPlacePickerActive ? t('cancelAddPersonalPlace') : t('addPersonalPlace')}
                            </button>
                            {canEditPrintAnnotations ? (
                                <button
                                    type="button"
                                    onClick={togglePrintAnnotationEditor}
                                    disabled={!printAnnotationsReady}
                                    className={`btn-ghost min-h-11 w-full justify-center border px-3 text-xs sm:w-auto sm:text-sm ${
                                        printAnnotationEditorOpen
                                            ? 'border-brand-600 bg-brand-50 text-brand-800'
                                            : 'border-slate-200 text-slate-700'
                                    } disabled:cursor-wait disabled:opacity-45`}
                                    aria-pressed={printAnnotationEditorOpen}
                                    title={isFullMapPrintLayout
                                        ? 'Annotate the full map'
                                        : 'Open Full map and annotate'}
                                    data-print-annotation-trigger="true"
                                    data-print-annotation-full-map-only="true"
                                    data-print-annotation-auto-full-map="true"
                                >
                                    <PenLine size={16} />
                                    Annotate
                                </button>
                            ) : null}
                            <button
                                type="button"
                                onClick={() => {
                                    setPrintAnnotationEditorOpen(false);
                                    setPrintShortDescriptionMode((current) => !current);
                                }}
                                className={`btn-ghost min-h-11 w-full justify-center border px-3 text-xs sm:w-auto sm:text-sm ${
                                    printShortDescriptionMode
                                        ? 'border-brand-600 bg-brand-50 text-brand-800'
                                        : 'border-slate-200 text-slate-700'
                                }`}
                                aria-pressed={printShortDescriptionMode}
                                data-print-short-description-trigger="true"
                            >
                                <AlignLeft size={16} aria-hidden="true" />
                                {t('addShortDescription')}
                            </button>
                            </>) : null}
                            <Suspense fallback={(
                                <span className="btn-ghost min-h-11 w-full justify-center border border-slate-200 px-3 text-xs text-slate-500 sm:w-auto sm:text-sm">
                                    {t('loadingPage')}
                                </span>
                            )}>
                                <MapImageExportButton
                                    mapBearing={exportCareMapGestures.bearing}
                                    privateMapId={mapId}
                                    privateImageSources={privateAnnotationImages.sources}
                                    onRetryPrivateImages={privateAnnotationImages.retry}
                                    directory={directory}
                                    activeAnchor={activeAnchor}
                                    shareUrl={printQrDirectoryUrl}
                                    printMapState={printMapState}
                                    fixedTownSurfaceManifest={printTownMapManifestState.manifest}
                                    fixedTownAssetBaseUrl={printTownMapAssetBaseUrl}
                                    fixedTownSurfaceAvailable={printTownMapAvailable}
                                    fixedTownSurfacePending={printTownMapSurfacePending}
                                    fixedTownSurfaceMinZoom={FIXED_TOWN_SURFACE_MIN_ZOOM}
                                    fixedTownOverviewSurfaceManifest={printTownMapOverviewManifestState.manifest}
                                    fixedTownOverviewAssetBaseUrl={printTownMapOverviewAssetBaseUrl}
                                    fixedTownOverviewSurfaceAvailable={printTownMapOverviewAvailable}
                                    fixedTownOverviewSurfacePending={printTownMapOverviewSurfacePending}
                                    printAnnotations={printAnnotations.annotations}
                                    deferPreparation={printAnnotationEditorOpen}
                                    disabled={Boolean(printStudioViewId && !activePrintStudioView)}
                                    className="min-h-11 w-full px-3 text-xs sm:w-auto sm:text-sm"
                                />
                            </Suspense>
                        </div>
                        <p className="w-full text-left text-sm font-semibold text-slate-600 lg:ml-auto lg:w-auto lg:text-right">
                            {activePrintStudioView
                                ? t('mapStudioExportingView', {
                                    name: activePrintStudioView.name,
                                    status: activePrintStudioView.designDirty
                                        ? t('mapStudioUnsavedPreviewStatus')
                                        : '',
                                })
                                : 'Your saved image will match this preview.'}
                        </p>
                        {activePrintStudioView ? (
                            <p
                                className="w-full text-xs font-semibold text-slate-500"
                                data-map-studio-export-viewport-help="true"
                            >
                                Resize or zoom this preview as needed. PNG/PDF will match it; Back returns to your interactive map.
                            </p>
                        ) : null}
                        {actionError ? (
                            <p role="alert" className="w-full text-sm font-semibold text-red-700">
                                {actionError}
                            </p>
                        ) : null}
                        {printStudioLoadError ? (
                            <p role="alert" className="w-full text-sm font-semibold text-red-700">
                                {printStudioLoadError}
                            </p>
                        ) : null}
                        {canEditPrintAnnotations && !isFullMapPrintLayout ? (
                            <p
                                className="w-full text-xs font-semibold text-slate-500"
                                data-print-annotation-full-map-help="true"
                            >
                                Annotations appear in every layout. Editing opens in Full map.
                            </p>
                        ) : null}
                    </div>
                </div>

                <div className="w-full h-full overflow-auto">
                    <DirectoryPrintView
                        careMapGestures={exportCareMapGestures}
                        privateMapId={mapId}
                        privateImageSources={privateAnnotationImages.sources}
                        directory={directory}
                        mode="owner"
                        generatedAt={new Date()}
                        activeAnchor={activeAnchor}
                        shareUrl={printQrDirectoryUrl}
                        footerNote={directory.share?.isShared ? t('openSharedLinkForInteractiveMap') : ''}
                        className="w-full"
                        printMapState={printMapState}
                        onPrintMapStateChange={setPrintMapState}
                        mapModeControl={activePrintStudioView ? null : printMapModeControl}
                        fixedTownSurfaceManifest={printTownMapManifestState.manifest}
                        fixedTownAssetBaseUrl={printTownMapAssetBaseUrl}
                        fixedTownSurfaceAvailable={printTownMapAvailable}
                        fixedTownSurfacePending={printTownMapSurfacePending}
                        fixedTownSurfaceMinZoom={FIXED_TOWN_SURFACE_MIN_ZOOM}
                        fixedTownOverviewSurfaceManifest={printTownMapOverviewManifestState.manifest}
                        fixedTownOverviewAssetBaseUrl={printTownMapOverviewAssetBaseUrl}
                        fixedTownOverviewSurfaceAvailable={printTownMapOverviewAvailable}
                        fixedTownOverviewSurfacePending={printTownMapOverviewSurfacePending}
                        onFixedTownSurfaceViewportChange={setTownMapViewportBounds}
                        printAnnotations={printAnnotations.annotations}
                        annotationEditing={!activePrintStudioView && printAnnotationEditorOpen
                            && canEditPrintAnnotations
                            && isFullMapPrintLayout}
                        annotationStatus={printAnnotations.status}
                        annotationError={printAnnotations.error}
                        onPrintAnnotationsChange={printAnnotations.replaceAnnotations}
                        onSavePrintAnnotations={printAnnotations.saveNow}
                        onUndoPrintAnnotations={printAnnotations.undo}
                        onRedoPrintAnnotations={printAnnotations.redo}
                        canUndoPrintAnnotations={printAnnotations.canUndo}
                        canRedoPrintAnnotations={printAnnotations.canRedo}
                        onReloadPrintAnnotations={printAnnotations.reload}
                        onCloseAnnotationEditor={() => setPrintAnnotationEditorOpen(false)}
                        mapLayersEnabled={!activePrintStudioView && canEditPrintAnnotations && isFullMapPrintLayout}
                        onEditResourceShortDescription={printShortDescriptionMode
                            ? handleEditResourceShortDescription
                            : null}
                        personalPlacePickerActive={personalPlacePickerActive}
                        onPersonalPlaceMapClick={handlePersonalPlaceMapClick}
                        personalPlaceSurfaceStatus={personalPlaceMapSurfaceStatus}
                        onEditPersonalPlace={handleEditPersonalPlace}
                        onRemovePersonalPlace={handleRemoveResource}
                        mapStudioDesignLocked={Boolean(activePrintStudioView)}
                        mapStudioViewportEditable={Boolean(activePrintStudioView)}
                    />
                </div>

                <MyMapCategoryOrderModal
                    open={categoryOrderOpen}
                    categories={categoryOrderOptions}
                    initialOrder={directory.categoryOrder}
                    initialCategoryShapes={mapStudioRuntimeSnapshot?.design?.pins?.categoryShapes}
                    initialCategoryStyles={mapStudioRuntimeSnapshot?.design?.pins?.categoryStyles}
                    submitting={categoryOrderSubmitting}
                    error={categoryOrderError}
                    onClose={() => {
                        if (categoryOrderSubmitting) return;
                        setCategoryOrderOpen(false);
                        setCategoryOrderError('');
                    }}
                    onSubmit={handleUpdateCategoryOrder}
                />

                <MapAssetShortDescriptionModal
                    open={Boolean(shortDescriptionRow)}
                    row={shortDescriptionRow}
                    submitting={shortDescriptionSubmitting}
                    error={shortDescriptionError}
                    onClose={closeResourceShortDescription}
                    onSubmit={handleSaveResourceShortDescription}
                />

                <AddPersonalPlaceChooserModal
                    open={personalPlaceChooserOpen}
                    mapId={directory.id}
                    places={personalPlacesLibrary}
                    submitting={personalPlaceChooserSubmitting}
                    error={personalPlaceChooserError}
                    onClose={() => {
                        if (personalPlaceChooserSubmitting) return;
                        setPersonalPlaceChooserOpen(false);
                        setPersonalPlaceChooserError('');
                    }}
                    onAttach={handleAttachPersonalPlaces}
                    onCreateNew={startCreatingPersonalPlaceOnMap}
                    onImport={openPersonalPlaceImport}
                />

                <PersonalPlaceImportModal
                    open={personalPlaceImportOpen}
                    mapId={directory.id}
                    identityKey={user?.id}
                    categories={personalPlaceCategories}
                    personalPlaces={personalPlacesLibrary}
                    onClose={() => setPersonalPlaceImportOpen(false)}
                    onImported={refreshPersonalPlaceImport}
                />

                {spatialDialogs}
                <PersonalPlaceEditorModal
                    open={personalPlaceModalOpen}
                    draft={personalPlaceDraft}
                    categories={personalPlaceCategories}
                    submitting={personalPlaceSubmitting}
                    error={personalPlaceError}
                    onClose={closePersonalPlaceModal}
                    onManageCategories={() => setPersonalPlaceCategoryManagerOpen(true)}
                    onSubmit={handleSavePersonalPlace}
                />

                <PersonalPlaceCategoryManagerModal
                    open={personalPlaceCategoryManagerOpen}
                    categories={personalPlaceCategories}
                    busy={personalPlaceCategoryBusy}
                    error={personalPlaceCategoryError}
                    onClose={() => {
                        if (personalPlaceCategoryBusy) return;
                        setPersonalPlaceCategoryManagerOpen(false);
                        setPersonalPlaceCategoryError('');
                    }}
                    onCreate={handleCreatePersonalPlaceCategory}
                    onUpdate={handleUpdatePersonalPlaceCategory}
                />
            </div>
        );
    }

    if (isV2View) {
        return (
            <OwnerMapEditingCanvas active={editingCanvasOpen} onActiveChange={setEditingCanvasOpen}
                configuration={editingCanvasConfiguration}>
                {guidedActive && !editingCanvasOpen && !splitWorkspace ? guidedControls : null}
                <MyMapV2PreviewScaffold
                    ownerToolMenu={directory?.viewer?.isOwner === true}
                    inspectionOverlay={ownerMapInspectionOverlay}
                    mapFirstView={mapFirstPresentationEnabled && (splitWorkspace || (!interactiveAnnotationEditorOpen && !personalPlacePickerActive))}
                    ownerWorkspace={ownerWorkspace}
                    mapFirstOpen={mapFirstOpen}
                    onMapFirstOpenChange={setMapFirstOpen}
                    careMapGestures={careMapGestures}
                    directory={mapStudioFilteredDirectory}
                    query={query}
                    onQueryChange={setQuery}
                    activeAnchor={activeAnchor}
                    presentation={ownerPresentation}
                    mapPresentation={mapOwnerPresentation}
                    useDesktopLayout={useDesktopOwnerLayout}
                    useDesktopBodyLayout={useDesktopDirectoryBodyLayout}
                    focusedPlaceKey={effectiveFocusedPlaceKey}
                    focusedPlaceKeys={focusedPlaceKeys}
                    activePlaceKey={activePlaceKey}
                    activePlaceKeys={activePlaceKeys}
                    selectionPlaceKey={highlightPlaceKey || selectedClusterPlaceKeys[0] || null}
                    selectionScrollRequest={selectionScrollRequest}
                    desktopScrollTargetRef={desktopSelectionSnapRef}
                    suspendMapInteraction={directoryMapInteractionSuspended}
                    onViewOnMap={handleViewOnMap}
                    onViewSection={handleViewSection}
                    onRemoveResource={resourceRemovalMode ? handleRemoveResource : null}
                    onTogglePinVisibility={pinVisibilityMode ? handleTogglePinVisibility : null}
                    hiddenPinPlaceKeys={hiddenPinPlaceKeys}
                    onEditPersonalPlace={handleEditPersonalPlace}
                    onEditResourceShortDescription={interactiveShortDescriptionMode
                        ? handleEditResourceShortDescription
                        : null}
                    onUpdateResourceNotes={handleUpdateResourceNotes}
                    onLoadResourceNotes={handleLoadResourceNotes}
                    onUpdateResourceImages={handleUpdateResourceImages}
                    annotationResourceInteraction={annotationActivation.resourceCardInteraction}
                    onMapClick={personalPlacePickerActive ? handlePersonalPlaceMapClick : null}
                    onHoverPlaceStart={handleMapHoverStart}
                    onHoverPlaceEnd={handleMapHoverEnd}
                    onHoverClusterStart={handleMapClusterHoverStart}
                    onHoverClusterEnd={handleMapClusterHoverEnd}
                    onClusterSelect={handleMapClusterSelect}
                    onFocusHandled={handleMapFocusHandled}
                    onResetView={clearMapSelection}
                    mapOverlay={ownerInteractiveAnnotationOverlay}
                    mapSurfaceOverlay={ownerAnnotationSurfaceOverlay}
                    toolbar={splitWorkspace ? null : useDesktopOwnerLayout && !mapFirstOpen ? (
                        <OwnerHeader
                            directory={directory}
                            query={query}
                            onQueryChange={setQuery}
                            anchorState={anchorState}
                            actionError={actionError}
                            onAddAssets={openManageAssets}
                            {...ownerToolbarActionProps}
                        />
                    ) : (
                        <MyMapMobileControls
                            desktopMapFirst={mapFirstOpen}
                            onDesktopMapStudio={useDesktopOwnerLayout ? openExistingDesktopMapStudio : null}
                            directory={directory}
                            query={query}
                            onQueryChange={setQuery}
                            anchorState={anchorState}
                            onAddAssets={openManageAssets}
                            {...ownerToolbarActionProps}
                            mapStudioPanel={useDesktopOwnerLayout ? null : ownerMapStudioPanel}
                            compactOverlay
                        />
                    )}
                    studioPanel={splitWorkspace ? null : useDesktopOwnerLayout ? ownerMapStudioPanel : null}
                    emptyLabel={query ? t('noMapPlacesMatchSearch') : t('mapNoPlacesYet')}
                    emptyState={(
                        <EmptyOwnerDirectory
                            onAddAssets={openManageAssets}
                            onAddPersonalPlace={openPersonalPlacePicker}
                        />
                    )}
                    mapMinZoom={TOWN_MAP_PROOF_ENABLED ? CAREAROUND_BASEMAP_MIN_NATIVE_ZOOM : undefined}
                    showZoomLevelCounter={TOWN_MAP_PROOF_ENABLED}
                    zoomControlStep={HALF_STEP_MAP_ZOOM_DELTA}
                    minimumZoomCenter={TOWN_MAP_PROOF_ENABLED ? TOWN_MAP_PROOF_MINIMUM_ZOOM_CENTER : null}
                    lockMinimumZoomCamera={TOWN_MAP_PROOF_ENABLED}
                    basemapMode={interactiveBasemapMode}
                    fixedTownSurfaceManifest={townMapManifestState.manifest}
                    fixedTownAssetBaseUrl={townMapAssetBaseUrl}
                    fixedTownSurfaceAvailable={townMapAvailable}
                    fixedTownSurfacePending={townMapSurfacePending}
                    fixedTownSurfaceMinZoom={FIXED_TOWN_SURFACE_MIN_ZOOM}
                    fixedTownOverviewSurfaceManifest={townMapOverviewManifestState.manifest}
                    fixedTownOverviewAssetBaseUrl={townMapOverviewAssetBaseUrl}
                    fixedTownOverviewSurfaceAvailable={townMapOverviewAvailable}
                    fixedTownOverviewSurfacePending={townMapOverviewSurfacePending}
                    fixedTownSurfaceGrayscale={false}
                    fixedTownSurfaceLockMinZoom={false}
                    fixedTownSurfaceContainOnResize
                    fixedTownSurfaceMaxDecodedBytes={FIXED_TOWN_SURFACE_EXTENDED_MAX_DECODED_BYTES}
                    fixedTownSurfaceFallbackBelowMinZoom={false}
                    fixedTownSurfaceFallbackScope="local"
                    onBasemapModeChange={handleBasemapModeChange}
                    onFixedTownSurfaceFallback={handleFixedTownSurfaceFallback}
                    onFixedTownSurfaceViewportChange={setTownMapViewportBounds}
                    mapModeControl={mapModeControl}
                    preserveMobileMapFrameInFlow={TOWN_MAP_PROOF_ENABLED}
                    mapSurfaceStatus={personalPlaceMapSurfaceStatus}
                    mapStudioRuntime={ownerMapStudioRuntime}
                />

                <CreateMapModal
                    isOpen={addOpen}
                    mode="manage-assets"
                    savedAssets={savedAssets}
                    initialAssetKeys={existingAssetKeyList}
                    loading={addLoading || savedAssetsLoading}
                    interactionDisabled={!addReady || Boolean(savedAssetsLoadError)}
                    submitting={addSubmitting}
                    error={addError || savedAssetsLoadError}
                    allowCatalogSearch
                    onSaveCatalogAsset={handleSaveManageCatalogAsset}
                    withinAreaContent={withinAreaContent}
                    initialSection={addSection}
                    selectionScopeKey={currentMapCacheKey}
                    onClose={() => {
                        if (addLoading || addSubmitting) return;
                        setAddOpen(false);
                        setAddReady(false);
                        setAddError('');
                        setAreaSelection(null);
                    }}
                    onSubmit={handleManageAssets}
                />

                <MyMapCategoryOrderModal
                    open={categoryOrderOpen}
                    categories={categoryOrderOptions}
                    initialOrder={directory.categoryOrder}
                    initialCategoryShapes={mapStudioRuntimeSnapshot?.design?.pins?.categoryShapes}
                    initialCategoryStyles={mapStudioRuntimeSnapshot?.design?.pins?.categoryStyles}
                    submitting={categoryOrderSubmitting}
                    error={categoryOrderError}
                    onClose={() => {
                        if (categoryOrderSubmitting) return;
                        setCategoryOrderOpen(false);
                        setCategoryOrderError('');
                    }}
                    onSubmit={handleUpdateCategoryOrder}
                />

                <EditMapDetailsModal
                    isOpen={editOpen}
                    map={directory}
                    submitting={editSubmitting}
                    error={editError}
                    onClose={() => {
                        if (editSubmitting) return;
                        setEditOpen(false);
                        setEditError('');
                    }}
                    onSubmit={handleUpdateDetails}
                />

                <ShareMapModal
                    isOpen={shareOpen}
                    map={directory}
                    submitting={shareSubmitting}
                    error={shareError}
                    onClose={() => {
                        if (shareSubmitting) return;
                        setShareOpen(false);
                        setShareError('');
                    }}
                    RegionalDiscoverySettingsComponent={RegionalDiscoverySettings}
                    onPublish={handlePublishShare}
                    onUnpublish={handleUnpublishShare}
                    onUpdateEmbed={handleUpdateEmbed}
                    annotations={printAnnotations.annotations}
                    annotationsReady={printAnnotationsReady}
                />

                <AddPersonalPlaceChooserModal
                    open={personalPlaceChooserOpen}
                    mapId={directory.id}
                    places={personalPlacesLibrary}
                    submitting={personalPlaceChooserSubmitting}
                    error={personalPlaceChooserError}
                    onClose={() => {
                        if (personalPlaceChooserSubmitting) return;
                        setPersonalPlaceChooserOpen(false);
                        setPersonalPlaceChooserError('');
                    }}
                    onAttach={handleAttachPersonalPlaces}
                    onCreateNew={startCreatingPersonalPlaceOnMap}
                    onImport={openPersonalPlaceImport}
                />

                <PersonalPlaceImportModal
                    open={personalPlaceImportOpen}
                    mapId={directory.id}
                    identityKey={user?.id}
                    categories={personalPlaceCategories}
                    personalPlaces={personalPlacesLibrary}
                    onClose={() => setPersonalPlaceImportOpen(false)}
                    onImported={refreshPersonalPlaceImport}
                />

                {spatialDialogs}
                <PersonalPlaceEditorModal
                    open={personalPlaceModalOpen}
                    draft={personalPlaceDraft}
                    categories={personalPlaceCategories}
                    submitting={personalPlaceSubmitting}
                    error={personalPlaceError}
                    onClose={closePersonalPlaceModal}
                    onManageCategories={() => setPersonalPlaceCategoryManagerOpen(true)}
                    onSubmit={handleSavePersonalPlace}
                />

                <MapAssetShortDescriptionModal
                    open={Boolean(shortDescriptionRow)}
                    row={shortDescriptionRow}
                    submitting={shortDescriptionSubmitting}
                    error={shortDescriptionError}
                    onClose={closeResourceShortDescription}
                    onSubmit={handleSaveResourceShortDescription}
                />

                <PersonalPlaceCategoryManagerModal
                    open={personalPlaceCategoryManagerOpen}
                    categories={personalPlaceCategories}
                    busy={personalPlaceCategoryBusy}
                    error={personalPlaceCategoryError}
                    onClose={() => {
                        if (personalPlaceCategoryBusy) return;
                        setPersonalPlaceCategoryManagerOpen(false);
                        setPersonalPlaceCategoryError('');
                    }}
                    onCreate={handleCreatePersonalPlaceCategory}
                    onUpdate={handleUpdatePersonalPlaceCategory}
                />
                {confirmDialog}
            </OwnerMapEditingCanvas>
        );
    }

    return (
        <OwnerMapEditingCanvas active={editingCanvasOpen} onActiveChange={setEditingCanvasOpen}
            configuration={editingCanvasConfiguration}>
                {guidedActive && !editingCanvasOpen && !splitWorkspace ? guidedControls : null}
            <div className="min-h-[calc(100vh-4rem)] bg-slate-50" data-route-cache-version={MY_MAP_ROUTE_CACHE_VERSION}>
                {!splitWorkspace && (!useDesktopOwnerLayout || mapFirstOpen) ? (
                        <MyMapMobileControls
                            desktopMapFirst={mapFirstOpen}
                            onDesktopMapStudio={useDesktopOwnerLayout ? openExistingDesktopMapStudio : null}
                            directory={directory}
                            query={query}
                            onQueryChange={setQuery}
                            anchorState={anchorState}
                            onAddAssets={openManageAssets}
                            {...ownerToolbarActionProps}
                            mapStudioPanel={useDesktopOwnerLayout ? null : ownerMapStudioPanel}
                        />
                ) : null}

                <div className="mx-auto w-full max-w-[1800px] space-y-4 px-4 py-4 sm:px-6 sm:py-6 xl:px-10 2xl:px-14 xl:space-y-5">
                    {!splitWorkspace && useDesktopOwnerLayout ? (
                        <div data-map-studio-top-row="true">
                            {ownerMapStudioPanel}
                        </div>
                    ) : null}

                    {!splitWorkspace && useDesktopOwnerLayout && !mapFirstOpen ? (
                        <div>
                            <OwnerHeader
                                directory={directory}
                                query={query}
                                onQueryChange={setQuery}
                                anchorState={anchorState}
                                actionError={actionError}
                                onAddAssets={openManageAssets}
                                {...ownerToolbarActionProps}
                            />
                        </div>
                    ) : null}

                    {useDesktopOwnerLayout ? (
                        <div
                            ref={desktopSelectionSnapRef}
                            aria-hidden="true"
                            className="h-px -mt-px scroll-mt-[56px] sm:scroll-mt-[64px]"
                        />
                    ) : null}

                    {!splitWorkspace && mapStudioFilteredDirectory.summary.resourceCount === 0 && (!mapFirstPresentationEnabled || personalPlacePickerActive || interactiveAnnotationEditorOpen) ? (
                        <div className="space-y-4">
                            {personalPlacePickerActive || interactiveAnnotationEditorOpen ? (
                                <DirectoryMap
                                    activeAnchor={activeAnchor}
                                    pins={mapOwnerPresentation.pins}
                                    focusedPlaceKey={effectiveFocusedPlaceKey}
                                    focusedPlaceKeys={focusedPlaceKeys}
                                    activePlaceKey={activePlaceKey}
                                    activePlaceKeys={activePlaceKeys}
                                    onViewSection={handleViewSection}
                                    onHoverPlaceStart={handleMapHoverStart}
                                    onHoverPlaceEnd={handleMapHoverEnd}
                                    onClusterSelect={handleMapClusterSelect}
                                    onFocusHandled={handleMapFocusHandled}
                                    onResetView={clearMapSelection}
                                    onMapClick={personalPlacePickerActive ? handlePersonalPlaceMapClick : null}
                                    interactive
                                    {...classicMapStudioMapProps}
                                    markerMode={classicMarkerMode}
                                    placeNumberByKey={mapOwnerPresentation.placeNumberByKey}
                                    emptyLabel={t('personalPlaceMapHint')}
                                    mapHeightClassName={resolveClassicMapHeightClass(studioMapHeight, 'desktop', true)}
                                    mapMinZoom={TOWN_MAP_PROOF_ENABLED ? CAREAROUND_BASEMAP_MIN_NATIVE_ZOOM : undefined}
                                    showZoomLevelCounter={TOWN_MAP_PROOF_ENABLED}
                                    zoomControlStep={HALF_STEP_MAP_ZOOM_DELTA}
                                    minimumZoomCenter={TOWN_MAP_PROOF_ENABLED ? TOWN_MAP_PROOF_MINIMUM_ZOOM_CENTER : null}
                                    lockMinimumZoomCamera={TOWN_MAP_PROOF_ENABLED}
                                    basemapMode={interactiveBasemapMode}
                                    fixedTownSurfaceManifest={townMapManifestState.manifest}
                                    fixedTownAssetBaseUrl={townMapAssetBaseUrl}
                                    fixedTownSurfaceAvailable={townMapAvailable}
                                    fixedTownSurfacePending={townMapSurfacePending}
                                    fixedTownSurfaceMinZoom={FIXED_TOWN_SURFACE_MIN_ZOOM}
                                    fixedTownOverviewSurfaceManifest={townMapOverviewManifestState.manifest}
                                    fixedTownOverviewAssetBaseUrl={townMapOverviewAssetBaseUrl}
                                    fixedTownOverviewSurfaceAvailable={townMapOverviewAvailable}
                                    fixedTownOverviewSurfacePending={townMapOverviewSurfacePending}
                                    fixedTownSurfaceGrayscale={false}
                                    fixedTownSurfaceLockMinZoom={false}
                                    fixedTownSurfaceContainOnResize
                                    fixedTownSurfaceMaxDecodedBytes={FIXED_TOWN_SURFACE_EXTENDED_MAX_DECODED_BYTES}
                                    fixedTownSurfaceFallbackBelowMinZoom={false}
                                    fixedTownSurfaceFallbackScope="local"
                                    onBasemapModeChange={handleBasemapModeChange}
                                    onFixedTownSurfaceFallback={handleFixedTownSurfaceFallback}
                                    onFixedTownSurfaceViewportChange={setTownMapViewportBounds}
                                    mapModeControl={mapModeControl}
                                    mapOverlay={ownerInteractiveAnnotationOverlay}
                                    surfaceOverlay={ownerAnnotationSurfaceOverlay}
                                    surfaceStatus={personalPlaceMapSurfaceStatus}
                                />
                            ) : null}
                            <EmptyOwnerDirectory
                                onAddAssets={openManageAssets}
                                onAddPersonalPlace={openPersonalPlacePicker}
                            />
                        </div>
                    ) : (
                        <>
                            <SharedMapDirectoryList
                                mapFirstView={mapFirstPresentationEnabled && (splitWorkspace || (!interactiveAnnotationEditorOpen && !personalPlacePickerActive))}
                                ownerWorkspace={ownerWorkspace}
                                mapFirstOpen={mapFirstOpen}
                                onMapFirstOpenChange={setMapFirstOpen}
                                mapFirstEmptyState={<EmptyOwnerDirectory onAddAssets={openManageAssets} onAddPersonalPlace={openPersonalPlacePicker} />}
                                annotationResourceInteraction={annotationActivation.resourceCardInteraction}
                                directory={directory}
                                presentation={ownerPresentation}
                                mode="owner"
                                layout={useDesktopOwnerLayout ? 'desktop' : 'responsive'}
                                onViewOnMap={handleViewOnMap}
                                onHoverPlaceStart={handleMapHoverStart}
                                onHoverPlaceEnd={handleMapHoverEnd}
                                onRemoveResource={resourceRemovalMode ? handleRemoveResource : null}
                                onTogglePinVisibility={pinVisibilityMode ? handleTogglePinVisibility : null}
                                hiddenPinPlaceKeys={hiddenPinPlaceKeys}
                                onEditPersonalPlace={handleEditPersonalPlace}
                                onEditResourceShortDescription={interactiveShortDescriptionMode
                                    ? handleEditResourceShortDescription
                                    : null}
                                onUpdateResourceNotes={handleUpdateResourceNotes}
                                onLoadResourceNotes={handleLoadResourceNotes}
                                onUpdateResourceImages={handleUpdateResourceImages}
                                highlightPlaceKey={activePlaceKey}
                                highlightPlaceKeys={activePlaceKeys}
                                selectionPlaceKey={highlightPlaceKey || selectedClusterPlaceKeys[0] || null}
                                selectionScrollRequest={selectionScrollRequest}
                                printLabelDetail={mapStudioInteractiveModel?.labels?.detail}
                                resourcePanelPlacement={mapStudioInteractiveModel?.layout?.resourcePanel}
                                interactiveLayoutPreset={mapStudioInteractiveModel?.layout?.preset}
                                interactiveMapSide={mapStudioInteractiveModel?.layout?.mapSide}
                                interactiveMapWidth={mapStudioInteractiveModel?.layout?.mapWidth}
                                interactiveResourceColumnCount={mapStudioInteractiveModel?.layout?.resourceColumnCount}
                                interactiveSideResourceColumnCount={mapStudioInteractiveModel?.layout?.sideResourceColumnCount}
                                cardBadgeMode={mapStudioInteractiveModel?.cardIdentity?.mode || 'number'}
                                showInteractiveNumberBadges={Boolean(mapStudioInteractiveModel?.cardIdentity?.showNumberBadge)}
                                numberedPinShapesByCategory={mapStudioInteractiveModel?.cardIdentity?.numberedPinShapesByCategory}
                                numberedPinStylesByCategory={mapStudioInteractiveModel?.cardIdentity?.numberedPinStylesByCategory}
                                resourceDisplay={mapStudioInteractiveModel?.layout?.resourceDisplay}
                                showDesktopHoverLogo
                                preserveMobileMapFrameInFlow={TOWN_MAP_PROOF_ENABLED}
                                desktopScrollTargetRef={desktopSelectionSnapRef}
                                desktopGridClassName="lg:grid-cols-[minmax(280px,1fr)_minmax(380px,1.15fr)_minmax(280px,1fr)] xl:grid-cols-[minmax(320px,1fr)_minmax(560px,1.6fr)_minmax(320px,1fr)] 2xl:grid-cols-[minmax(360px,1fr)_minmax(680px,1.8fr)_minmax(360px,1fr)]"
                                renderDesktopMap={() => (
                                    <DirectoryMap
                                        activeAnchor={activeAnchor}
                                        pins={mapOwnerPresentation.pins}
                                        focusedPlaceKey={effectiveFocusedPlaceKey}
                                        focusedPlaceKeys={focusedPlaceKeys}
                                        activePlaceKey={activePlaceKey}
                                        activePlaceKeys={activePlaceKeys}
                                        onViewSection={handleViewSection}
                                        onHoverPlaceStart={handleMapHoverStart}
                                        onHoverPlaceEnd={handleMapHoverEnd}
                                        onHoverClusterStart={handleMapClusterHoverStart}
                                        onHoverClusterEnd={handleMapClusterHoverEnd}
                                        onClusterSelect={handleMapClusterSelect}
                                        onFocusHandled={handleMapFocusHandled}
                                        onResetView={clearMapSelection}
                                        onMapClick={personalPlacePickerActive ? handlePersonalPlaceMapClick : null}
                                        interactive={!directoryMapInteractionSuspended}
                                        {...classicMapStudioMapProps}
                                        markerMode={classicMarkerMode}
                                        placeNumberByKey={mapOwnerPresentation.placeNumberByKey}
                                        emptyLabel={query ? t('noMapPlacesMatchSearch') : t('mapNoPlacesYet')}
                                        mapHeightClassName={resolveClassicMapHeightClass(studioMapHeight, 'desktop')}
                                        mapMinZoom={TOWN_MAP_PROOF_ENABLED ? CAREAROUND_BASEMAP_MIN_NATIVE_ZOOM : undefined}
                                        showZoomLevelCounter={TOWN_MAP_PROOF_ENABLED}
                                        zoomControlStep={HALF_STEP_MAP_ZOOM_DELTA}
                                        minimumZoomCenter={TOWN_MAP_PROOF_ENABLED ? TOWN_MAP_PROOF_MINIMUM_ZOOM_CENTER : null}
                                        lockMinimumZoomCamera={TOWN_MAP_PROOF_ENABLED}
                                        basemapMode={interactiveBasemapMode}
                                        fixedTownSurfaceManifest={townMapManifestState.manifest}
                                        fixedTownAssetBaseUrl={townMapAssetBaseUrl}
                                        fixedTownSurfaceAvailable={townMapAvailable}
                                        fixedTownSurfacePending={townMapSurfacePending}
                                        fixedTownSurfaceMinZoom={FIXED_TOWN_SURFACE_MIN_ZOOM}
                                        fixedTownOverviewSurfaceManifest={townMapOverviewManifestState.manifest}
                                        fixedTownOverviewAssetBaseUrl={townMapOverviewAssetBaseUrl}
                                        fixedTownOverviewSurfaceAvailable={townMapOverviewAvailable}
                                        fixedTownOverviewSurfacePending={townMapOverviewSurfacePending}
                                        fixedTownSurfaceGrayscale={false}
                                        fixedTownSurfaceLockMinZoom={false}
                                        fixedTownSurfaceContainOnResize
                                        fixedTownSurfaceMaxDecodedBytes={FIXED_TOWN_SURFACE_EXTENDED_MAX_DECODED_BYTES}
                                        fixedTownSurfaceFallbackBelowMinZoom={false}
                                        fixedTownSurfaceFallbackScope="local"
                                        onBasemapModeChange={handleBasemapModeChange}
                                        onFixedTownSurfaceFallback={handleFixedTownSurfaceFallback}
                                        onFixedTownSurfaceViewportChange={setTownMapViewportBounds}
                                        mapModeControl={mapModeControl}
                                        mapOverlay={ownerInteractiveAnnotationOverlay}
                                        surfaceOverlay={ownerAnnotationSurfaceOverlay}
                                        surfaceStatus={personalPlaceMapSurfaceStatus}
                                    />
                                )}
                                renderMobileMap={() => (
                                    <DirectoryMap
                                        activeAnchor={activeAnchor}
                                        pins={mapOwnerPresentation.pins}
                                        focusedPlaceKey={effectiveFocusedPlaceKey}
                                        focusedPlaceKeys={focusedPlaceKeys}
                                        activePlaceKey={activePlaceKey}
                                        activePlaceKeys={activePlaceKeys}
                                        onViewSection={handleViewSection}
                                        onHoverPlaceStart={handleMapHoverStart}
                                        onHoverPlaceEnd={handleMapHoverEnd}
                                        onHoverClusterStart={handleMapClusterHoverStart}
                                        onHoverClusterEnd={handleMapClusterHoverEnd}
                                        onClusterSelect={handleMapClusterSelect}
                                        onFocusHandled={handleMapFocusHandled}
                                        onResetView={clearMapSelection}
                                        onMapClick={personalPlacePickerActive ? handlePersonalPlaceMapClick : null}
                                        interactive={!directoryMapInteractionSuspended}
                                        {...classicMapStudioMapProps}
                                        markerMode={classicMarkerMode}
                                        placeNumberByKey={mapOwnerPresentation.placeNumberByKey}
                                        emptyLabel={query ? t('noMapPlacesMatchSearch') : t('mapNoPlacesYet')}
                                        mapHeightClassName={resolveClassicMapHeightClass(studioMapHeight, 'mobile')}
                                        mapMinZoom={TOWN_MAP_PROOF_ENABLED ? CAREAROUND_BASEMAP_MIN_NATIVE_ZOOM : undefined}
                                        showZoomLevelCounter={TOWN_MAP_PROOF_ENABLED}
                                        zoomControlStep={HALF_STEP_MAP_ZOOM_DELTA}
                                        minimumZoomCenter={TOWN_MAP_PROOF_ENABLED ? TOWN_MAP_PROOF_MINIMUM_ZOOM_CENTER : null}
                                        lockMinimumZoomCamera={TOWN_MAP_PROOF_ENABLED}
                                        basemapMode={interactiveBasemapMode}
                                        fixedTownSurfaceManifest={townMapManifestState.manifest}
                                        fixedTownAssetBaseUrl={townMapAssetBaseUrl}
                                        fixedTownSurfaceAvailable={townMapAvailable}
                                        fixedTownSurfacePending={townMapSurfacePending}
                                        fixedTownSurfaceMinZoom={FIXED_TOWN_SURFACE_MIN_ZOOM}
                                        fixedTownOverviewSurfaceManifest={townMapOverviewManifestState.manifest}
                                        fixedTownOverviewAssetBaseUrl={townMapOverviewAssetBaseUrl}
                                        fixedTownOverviewSurfaceAvailable={townMapOverviewAvailable}
                                        fixedTownOverviewSurfacePending={townMapOverviewSurfacePending}
                                        fixedTownSurfaceGrayscale={false}
                                        fixedTownSurfaceLockMinZoom={false}
                                        fixedTownSurfaceFallbackBelowMinZoom={false}
                                        fixedTownSurfaceFallbackScope="local"
                                        onBasemapModeChange={handleBasemapModeChange}
                                        onFixedTownSurfaceFallback={handleFixedTownSurfaceFallback}
                                        onFixedTownSurfaceViewportChange={setTownMapViewportBounds}
                                        mapModeControl={mapModeControl}
                                        mapOverlay={ownerInteractiveAnnotationOverlay}
                                        surfaceOverlay={ownerAnnotationSurfaceOverlay}
                                        surfaceStatus={personalPlaceMapSurfaceStatus}
                                    />
                                )}
                                mobileMapStickyClassName="sticky top-[56px] sm:top-[64px] z-[1090] -mx-4 bg-slate-50 px-4 pb-5 shadow-[0_18px_28px_-24px_rgba(15,23,42,0.45)] isolate"
                            />
                        </>
                    )}
                </div>
            </div>

            <CreateMapModal
                isOpen={addOpen}
                mode="manage-assets"
                savedAssets={savedAssets}
                initialAssetKeys={existingAssetKeyList}
                loading={addLoading || savedAssetsLoading}
                interactionDisabled={!addReady || Boolean(savedAssetsLoadError)}
                submitting={addSubmitting}
                error={addError || savedAssetsLoadError}
                allowCatalogSearch
                onSaveCatalogAsset={handleSaveManageCatalogAsset}
                withinAreaContent={withinAreaContent}
                initialSection={addSection}
                selectionScopeKey={currentMapCacheKey}
                onClose={() => {
                    if (addLoading || addSubmitting) return;
                    setAddOpen(false);
                    setAddReady(false);
                    setAddError('');
                    setAreaSelection(null);
                }}
                onSubmit={handleManageAssets}
            />

            <EditMapDetailsModal
                isOpen={editOpen}
                map={directory}
                submitting={editSubmitting}
                error={editError}
                onClose={() => {
                    if (editSubmitting) return;
                    setEditOpen(false);
                    setEditError('');
                }}
                onSubmit={handleUpdateDetails}
            />

            <ShareMapModal
                isOpen={shareOpen}
                map={directory}
                submitting={shareSubmitting}
                error={shareError}
                onClose={() => {
                    if (shareSubmitting) return;
                    setShareOpen(false);
                    setShareError('');
                }}
                RegionalDiscoverySettingsComponent={RegionalDiscoverySettings}
                onPublish={handlePublishShare}
                onUnpublish={handleUnpublishShare}
                onUpdateEmbed={handleUpdateEmbed}
                annotations={printAnnotations.annotations}
                annotationsReady={printAnnotationsReady}
            />

            <AddPersonalPlaceChooserModal
                open={personalPlaceChooserOpen}
                mapId={directory.id}
                places={personalPlacesLibrary}
                submitting={personalPlaceChooserSubmitting}
                error={personalPlaceChooserError}
                onClose={() => {
                    if (personalPlaceChooserSubmitting) return;
                    setPersonalPlaceChooserOpen(false);
                    setPersonalPlaceChooserError('');
                }}
                onAttach={handleAttachPersonalPlaces}
                onCreateNew={startCreatingPersonalPlaceOnMap}
                onImport={openPersonalPlaceImport}
            />

            <PersonalPlaceImportModal
                open={personalPlaceImportOpen}
                mapId={directory.id}
                identityKey={user?.id}
                categories={personalPlaceCategories}
                personalPlaces={personalPlacesLibrary}
                onClose={() => setPersonalPlaceImportOpen(false)}
                onImported={refreshPersonalPlaceImport}
            />

            {spatialDialogs}
                <PersonalPlaceEditorModal
                open={personalPlaceModalOpen}
                draft={personalPlaceDraft}
                categories={personalPlaceCategories}
                submitting={personalPlaceSubmitting}
                error={personalPlaceError}
                onClose={closePersonalPlaceModal}
                onManageCategories={() => setPersonalPlaceCategoryManagerOpen(true)}
                onSubmit={handleSavePersonalPlace}
            />

            <MapAssetShortDescriptionModal
                open={Boolean(shortDescriptionRow)}
                row={shortDescriptionRow}
                submitting={shortDescriptionSubmitting}
                error={shortDescriptionError}
                onClose={closeResourceShortDescription}
                onSubmit={handleSaveResourceShortDescription}
            />

            <PersonalPlaceCategoryManagerModal
                open={personalPlaceCategoryManagerOpen}
                categories={personalPlaceCategories}
                busy={personalPlaceCategoryBusy}
                error={personalPlaceCategoryError}
                onClose={() => {
                    if (personalPlaceCategoryBusy) return;
                    setPersonalPlaceCategoryManagerOpen(false);
                    setPersonalPlaceCategoryError('');
                }}
                onCreate={handleCreatePersonalPlaceCategory}
                onUpdate={handleUpdatePersonalPlaceCategory}
            />
            {confirmDialog}
        </OwnerMapEditingCanvas>
    );
}

import DirectoryMap from './DirectoryMap.jsx';
import ResizableDesktopMapSurface from './ResizableDesktopMapSurface.jsx';
import SharedMapDirectoryList from './SharedMapDirectoryList.jsx';

const V2_DESKTOP_MAP_HEIGHT_CLASS = 'h-[48vh] min-h-[440px] max-h-[700px]';
const V2_MOBILE_MAP_HEIGHT_CLASS = 'h-[34svh] min-h-[260px] max-h-[390px]';
const V2_COMPACT_DESKTOP_MAP_HEIGHT_CLASS = 'h-[38vh] min-h-[360px] max-h-[540px]';
const V2_COMPACT_MOBILE_MAP_HEIGHT_CLASS = 'h-[27svh] min-h-[220px] max-h-[310px]';
const V2_TALL_DESKTOP_MAP_HEIGHT_CLASS = 'h-[64vh] min-h-[560px] max-h-[860px]';
const V2_TALL_MOBILE_MAP_HEIGHT_CLASS = 'h-[50svh] min-h-[380px] max-h-[600px]';
const V2_DESKTOP_GRID_CLASS = 'lg:gap-4 lg:grid-cols-[minmax(230px,0.78fr)_minmax(430px,1.32fr)_minmax(240px,0.84fr)] xl:gap-5 xl:grid-cols-[minmax(320px,0.85fr)_minmax(620px,1.45fr)_minmax(360px,0.95fr)] 2xl:grid-cols-[minmax(360px,0.9fr)_minmax(760px,1.55fr)_minmax(400px,1fr)]';
const V2_DESKTOP_FIT_PADDING_BOTTOM_RIGHT = [44, 24];
const V2_MOBILE_FIT_PADDING_BOTTOM_RIGHT = [104, 44];

export default function MyMapV2PreviewScaffold({
    directory,
    ownerToolMenu = false,
    activeAnchor,
    presentation,
    mapPresentation = presentation,
    useDesktopLayout,
    focusedPlaceKey,
    focusedPlaceKeys = [],
    activePlaceKey,
    activePlaceKeys,
    selectionPlaceKey,
    selectionScrollRequest,
    desktopScrollTargetRef,
    suspendMapInteraction,
    onViewOnMap,
    onViewSection,
    onRemoveResource,
    onTogglePinVisibility,
    hiddenPinPlaceKeys = [],
    onEditPersonalPlace,
    onEditResourceShortDescription,
    onUpdateResourceNotes,
    onLoadResourceNotes,
    onUpdateResourceImages,
    annotationResourceInteraction = null,
    onHoverPlaceStart,
    onHoverPlaceEnd,
    onHoverClusterStart,
    onHoverClusterEnd,
    onClusterSelect,
    onFocusHandled,
    onResetView,
    onMapClick,
    mapOverlay = null,
    inspectionOverlay = null,
    mapSurfaceOverlay = null,
    toolbar = null,
    studioPanel = null,
    useDesktopBodyLayout = useDesktopLayout,
    emptyLabel,
    emptyState = null,
    basemapUrl,
    mapMinZoom,
    showZoomLevelCounter = false,
    zoomControlStep = 1,
    minimumZoomCenter = null,
    lockMinimumZoomCamera = false,
    basemapMode = 'live',
    fixedTownSurfaceManifest = null,
    fixedTownAssetBaseUrl = '',
    fixedTownSurfaceAvailable,
    fixedTownSurfacePending = false,
    fixedTownSurfaceMinZoom,
    fixedTownOverviewSurfaceManifest = null,
    fixedTownOverviewAssetBaseUrl = '',
    fixedTownOverviewSurfaceAvailable,
    fixedTownOverviewSurfacePending = false,
    fixedTownSurfaceGrayscale = false,
    fixedTownSurfaceLockMinZoom = true,
    fixedTownSurfaceContainOnResize = false,
    fixedTownSurfaceMaxDecodedBytes = null,
    fixedTownSurfaceFallbackBelowMinZoom = true,
    fixedTownSurfaceFallbackScope = 'global',
    onBasemapModeChange,
    onFixedTownSurfaceFallback,
    onFixedTownSurfaceMetricsChange,
    onFixedTownSurfaceViewportChange,
    mapModeControl = null,
    preserveMobileMapFrameInFlow = false,
    mapSurfaceStatus = null,
    mapStudioRuntime = null,
    careMapGestures = null,
    mapFirstView = false,
    ownerWorkspace = null,
    mapFirstOpen = undefined,
    onMapFirstOpenChange = null,
}) {
    const resourceCount = Number(directory?.summary?.resourceCount || 0);
    const mapHeight = mapStudioRuntime?.layout?.mapHeight || 'standard';
    const desktopMapHeightClass = mapHeight === 'compact'
        ? V2_COMPACT_DESKTOP_MAP_HEIGHT_CLASS
        : mapHeight === 'tall'
            ? V2_TALL_DESKTOP_MAP_HEIGHT_CLASS
            : V2_DESKTOP_MAP_HEIGHT_CLASS;
    const mobileMapHeightClass = mapHeight === 'compact'
        ? V2_COMPACT_MOBILE_MAP_HEIGHT_CLASS
        : mapHeight === 'tall'
            ? V2_TALL_MOBILE_MAP_HEIGHT_CLASS
            : V2_MOBILE_MAP_HEIGHT_CLASS;
    const directoryMapRuntime = mapStudioRuntime?.directoryMap || null;
    const studioLayout = mapStudioRuntime?.layout || null;
    const desktopGridClassName = studioLayout?.mapWidth === 'extra-wide'
        ? 'lg:gap-4 lg:grid-cols-[minmax(210px,0.68fr)_minmax(500px,1.55fr)_minmax(220px,0.72fr)] xl:gap-5 xl:grid-cols-[minmax(280px,0.72fr)_minmax(720px,1.75fr)_minmax(300px,0.78fr)] 2xl:grid-cols-[minmax(320px,0.8fr)_minmax(840px,1.9fr)_minmax(340px,0.85fr)]'
        : V2_DESKTOP_GRID_CLASS;

    const renderMap = (mapHeightClassName) => (
        <DirectoryMap
            ownerToolMenu={ownerToolMenu}
            activeAnchor={activeAnchor}
            pins={mapPresentation.pins}
            focusedPlaceKey={focusedPlaceKey}
            focusedPlaceKeys={focusedPlaceKeys}
            activePlaceKey={activePlaceKey}
            activePlaceKeys={activePlaceKeys}
            onViewSection={onViewSection}
            onHoverPlaceStart={onHoverPlaceStart}
            onHoverPlaceEnd={onHoverPlaceEnd}
            onHoverClusterStart={onHoverClusterStart}
            onHoverClusterEnd={onHoverClusterEnd}
            onClusterSelect={onClusterSelect}
            onFocusHandled={onFocusHandled}
            onResetView={onResetView}
            onMapClick={onMapClick}
            interactive={!suspendMapInteraction}
            markerMode={directoryMapRuntime?.markerMode || 'category-bubble'}
            markerScale={directoryMapRuntime?.markerScale || 1}
            printBadgeScale={directoryMapRuntime?.markerScale || 1}
            pinBadgeMode={directoryMapRuntime?.pinBadgeMode || 'none'}
            pinCategoryIconMode={directoryMapRuntime?.pinCategoryIconMode || 'none'}
            clusterMarkerMode={directoryMapRuntime?.clusterMarkerMode || 'none'}
            showPins={mapStudioRuntime?.resourceLayer?.visible ?? true}
            placeNumberByKey={mapPresentation.placeNumberByKey}
            numberedPinShapesByCategory={directoryMapRuntime?.numberedPinShapesByCategory}
            numberedPinStylesByCategory={directoryMapRuntime?.numberedPinStylesByCategory}
            emptyLabel={emptyLabel}
            mapHeightClassName={mapHeightClassName}
            layoutSignature={mapStudioRuntime?.layoutSignature || 'v2-map'}
            fitPaddingBottomRight={useDesktopLayout
                ? V2_DESKTOP_FIT_PADDING_BOTTOM_RIGHT
                : V2_MOBILE_FIT_PADDING_BOTTOM_RIGHT}
            basemapUrl={basemapUrl}
            mapMinZoom={mapMinZoom}
            showZoomLevelCounter={showZoomLevelCounter}
            zoomControlStep={zoomControlStep}
            minimumZoomCenter={minimumZoomCenter}
            lockMinimumZoomCamera={lockMinimumZoomCamera}
            basemapMode={basemapMode}
            fixedTownSurfaceManifest={fixedTownSurfaceManifest}
            fixedTownAssetBaseUrl={fixedTownAssetBaseUrl}
            fixedTownSurfaceAvailable={fixedTownSurfaceAvailable}
            fixedTownSurfacePending={fixedTownSurfacePending}
            fixedTownSurfaceMinZoom={fixedTownSurfaceMinZoom}
            fixedTownOverviewSurfaceManifest={fixedTownOverviewSurfaceManifest}
            fixedTownOverviewAssetBaseUrl={fixedTownOverviewAssetBaseUrl}
            fixedTownOverviewSurfaceAvailable={fixedTownOverviewSurfaceAvailable}
            fixedTownOverviewSurfacePending={fixedTownOverviewSurfacePending}
            fixedTownSurfaceGrayscale={fixedTownSurfaceGrayscale}
            fixedTownSurfaceLockMinZoom={fixedTownSurfaceLockMinZoom}
            fixedTownSurfaceContainOnResize={useDesktopLayout && fixedTownSurfaceContainOnResize}
            fixedTownSurfaceMaxDecodedBytes={fixedTownSurfaceMaxDecodedBytes}
            fixedTownSurfaceFallbackBelowMinZoom={fixedTownSurfaceFallbackBelowMinZoom}
            fixedTownSurfaceFallbackScope={fixedTownSurfaceFallbackScope}
            onBasemapModeChange={onBasemapModeChange}
            onFixedTownSurfaceFallback={onFixedTownSurfaceFallback}
            onFixedTownSurfaceMetricsChange={onFixedTownSurfaceMetricsChange}
            onFixedTownSurfaceViewportChange={onFixedTownSurfaceViewportChange}
            mapModeControl={mapModeControl}
            mapStyleOverride={directoryMapRuntime?.mapStyleOverride ?? null}
            onMapStyleOverrideChange={mapStudioRuntime?.onMapStyleChange ?? null}
            mapStyleDescription={mapStudioRuntime?.mapStyleDescription}
            mapViewState={directoryMapRuntime?.mapViewState ?? null}
            preserveFixedViewOnLayoutChange={directoryMapRuntime?.preserveFixedViewOnLayoutChange ?? false}
            onMapViewStateChange={mapStudioRuntime?.onMapViewStateChange ?? null}
            careMapGestures={careMapGestures}
            mapOverlay={mapOverlay}
            inspectionOverlay={inspectionOverlay}
            surfaceOverlay={mapSurfaceOverlay}
            surfaceStatus={mapSurfaceStatus}
        />
    );

    return (
        <div className="min-h-[calc(100vh-4rem)] bg-[#f6f8fb]">
            {!useDesktopLayout ? (
                <div data-my-map-ui="v2">
                    {toolbar}
                </div>
            ) : null}

            <div className="mx-auto flex w-full max-w-[1800px] flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6 lg:px-8 xl:px-10 2xl:px-14">
                {useDesktopLayout ? (
                    <div data-map-studio-top-row="true">
                        {studioPanel}
                    </div>
                ) : null}

                {useDesktopLayout ? (
                    <div data-my-map-ui="v2">
                        {toolbar}
                    </div>
                ) : null}

                {useDesktopLayout ? (
                    <div
                        ref={desktopScrollTargetRef}
                        aria-hidden="true"
                        className="h-px -mt-px scroll-mt-[56px] sm:scroll-mt-[64px]"
                    />
                ) : null}

                {resourceCount === 0 && !mapFirstView ? (
                    <div className="space-y-4">
                        {onMapClick || mapOverlay || mapSurfaceOverlay
                            ? renderMap(useDesktopLayout ? desktopMapHeightClass : mobileMapHeightClass)
                            : null}
                        {emptyState}
                    </div>
                ) : (
                    <SharedMapDirectoryList
                        directory={directory}
                        presentation={presentation}
                        mode="owner"
                        mapFirstView={mapFirstView}
                        ownerWorkspace={ownerWorkspace}
                        mapFirstOpen={mapFirstOpen}
                        onMapFirstOpenChange={onMapFirstOpenChange}
                        mapFirstEmptyState={emptyState}
                        layout={useDesktopBodyLayout ? 'desktop' : 'responsive'}
                        onViewOnMap={onViewOnMap}
                        onHoverPlaceStart={onHoverPlaceStart}
                        onHoverPlaceEnd={onHoverPlaceEnd}
                        onRemoveResource={onRemoveResource}
                        onTogglePinVisibility={onTogglePinVisibility}
                        hiddenPinPlaceKeys={hiddenPinPlaceKeys}
                        onEditPersonalPlace={onEditPersonalPlace}
                        onEditResourceShortDescription={onEditResourceShortDescription}
                        onUpdateResourceNotes={onUpdateResourceNotes}
                        onLoadResourceNotes={onLoadResourceNotes}
                onUpdateResourceImages={onUpdateResourceImages}
                        annotationResourceInteraction={annotationResourceInteraction}
                        highlightPlaceKey={activePlaceKey}
                        highlightPlaceKeys={activePlaceKeys}
                        selectionPlaceKey={selectionPlaceKey}
                        selectionScrollRequest={selectionScrollRequest}
                        showDesktopHoverLogo
                        showMapLegend={false}
                        cardBadgeMode={mapStudioRuntime?.cardIdentity?.mode || 'logo'}
                        showInteractiveNumberBadges={Boolean(mapStudioRuntime?.cardIdentity?.showNumberBadge)}
                        numberedPinShapesByCategory={mapStudioRuntime?.cardIdentity?.numberedPinShapesByCategory}
                        numberedPinStylesByCategory={mapStudioRuntime?.cardIdentity?.numberedPinStylesByCategory}
                        resourceDisplay={mapStudioRuntime?.layout?.resourceDisplay}
                        mobileFocusCardVariant="complete-preview"
                        printLabelDetail={mapStudioRuntime?.labels?.detail}
                        resourcePanelPlacement={mapStudioRuntime?.layout?.resourcePanel}
                        interactiveLayoutPreset={mapStudioRuntime?.layout?.preset}
                        interactiveMapSide={mapStudioRuntime?.layout?.mapSide}
                        interactiveMapWidth={mapStudioRuntime?.layout?.mapWidth}
                        interactiveResourceColumnCount={mapStudioRuntime?.layout?.resourceColumnCount}
                        interactiveSideResourceColumnCount={mapStudioRuntime?.layout?.sideResourceColumnCount}
                        preserveMobileMapFrameInFlow={preserveMobileMapFrameInFlow}
                        desktopScrollTargetRef={desktopScrollTargetRef}
                        desktopGridClassName={desktopGridClassName}
                        renderDesktopMap={() => (
                            mapPresentation.pins.length ? (
                                <ResizableDesktopMapSurface
                                    mapElement={renderMap(desktopMapHeightClass)}
                                    heightPreset={mapStudioRuntime ? mapHeight : null}
                                    heightResetKey={mapStudioRuntime?.heightResetKey || ''}
                                    initialHeightPx={mapStudioRuntime?.mapHeightPx ?? null}
                                    onHeightCommit={mapStudioRuntime?.onMapHeightChange ?? null}
                                />
                            ) : renderMap(desktopMapHeightClass)
                        )}
                        renderMobileMap={() => renderMap(mobileMapHeightClass)}
                        mobileMapStickyClassName="sticky top-[56px] sm:top-[64px] z-[1090] -mx-4 bg-[#f6f8fb] px-4 pb-5 shadow-[0_18px_28px_-24px_rgba(15,23,42,0.45)] isolate"
                    />
                )}
            </div>
        </div>
    );
}

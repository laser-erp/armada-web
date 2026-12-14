/* Начало store.js: константы и справочники без вызовов при загрузке (пачка 36) — перенесено без изменений, порядок сохранён. Грузится ДО store.js (после частей-функций). */
const TARIFF_UI_GROUP_ORDER={board:0, tent:1, van:2, reefer:3, dump:4, other:99};
/** Список заказов (новые сверху). На /a/ admin.js до app.js — loginAdmin/renderAdmin. */
let _allOrdersSortedCache=null;
let pbRecordId=null;
let persistTimer=null;
let autoSyncTimer=null;
let autoSyncBusy=false;
let syncPushInFlight=null;
let syncPushQueued=false;
let pullBackoffUntil=0;
let pullFailCount=0;
let syncStatus='local'; // local | syncing | ok | error (ошибка отправки на сервер)
let syncLastErrorMessage='';
let syncOwnerSubscriptionWarning='';
let syncPullDegraded=false; // фоновый pull не удался — не пугаем водителя, если push ok
let syncPushDegraded=false; // push не удался, но сервер недавно отвечал — не красим баннер
let syncLastServerOkAt=0;
let syncPushRetryTimer=null;
const SYNC_SERVER_OK_GRACE_MS=120000;
let currentAdmin=null; // {id,name,isSuper,spaceId} — только в этой вкладке
let presenceTimer=null;
let catalogTab='companies'; // companies | drivers | vehicles | finance
let catalogFinanceCompanyId=null; // какая «наша фирма» правится во вкладке Тариф
let catalogDriverCompanyId=null; // какая фirmа во вкладке Водители / Авто
let catalogActiveCompanyId=null; // компания, открытая в карточке «Компании»
const MIN_SPLASH_MS=350;
/* showAfterSplash, finishSplashOnce, isCancelledOrder … → core/store/store-show-after-splash.js (фаза 7.4) */
/** Ссылки TG/VK для супер-админа (автопост TG/VK — позже на armada-api). */
/* migrateMarketingSocial, isPlausibleMaxBotToken, migrateMarketingMax … → core/store/store-migrate-marketing-social.js (фаза 7.4) */
/* mergeUniqueAddresses, mapVtypeToBodyType, findArmadaCustomerByPhone … → core/store/store-merge-unique-addresses.js (фаза 7.4) */
/* appendCustomerPortalLead, markCustomerPortalLeadDone, pendingCustomerPortalLeads … → core/store/store-append-customer-portal-lead.js (фаза 7.4) */
const ARMADA_AUTO_EPOCH_MAX_PER_MIN=3;
const ARMADA_AUTO_EPOCH_REPEAT_MS=8000;
let armadaAutoEpochLog=[];
let armadaAutoEpochHalted=false;
/* armadaAutoEpochResetGuard, armadaAutoEpochAllowed, bumpDataEpochAuto … → core/store/store-armada-auto-epoch-reset-guard.js (фаза 7.4) */
/** Снимок для localStorage: в кабинете водителя — урезанный, сервер остаётся полным через snapshot(). */
/* snapshotForLocalStorage, persistSnapshotToLocalStorage, snapshot … → core/store/store-snapshot-for-local-storage.js (фаза 7.4) */
/* routeTemplatesForSpace, upsertRouteTemplate, deleteRouteTemplate … → core/store/store-route-templates-for-space.js (фаза 7.4) */
/** «Наша фирма» пространства — у каждого админа своя. */
/* ensureOwnCompanyForSpace, catalogDuplicateOpts, assessDriverDuplicateInCompany … → core/store/store-ensure-own-company-for-space.js (фаза 7.4) */
/* armadaApiCreateDriverInvite, createDriverInvite, armadaApiCreateCustomerPortalInvite … → core/store/store-armada-api-create-driver-invite.js (фаза 7.4) */
/* ownCompanyForAdminId, currentOwnCompany, currentAdminOwnCompanyId … → core/store/store-own-company-for-admin-id.js (фаза 7.4) */
/* createSpaceForAdmin, ensureAdminDriverMirror, isAutoSeedVehiclePlate … → core/store/store-create-space-for-admin.js (фаза 7.4) */
/* migrateSpaces, isValidInn, lookupPartyByInnDaData … → core/store/store-migrate-spaces.js (фаза 7.4) */
/* lookupPartyByInnApiFns, lookupPartyByInn, networkSlow … → core/store/store-lookup-party-by-inn-api-fns.js (фаза 7.4) */
/* localCacheScopeSpaceIds, stripSecretsFromLocalPayload, scopedLocalCacheSnapshot … → core/store/store-local-cache-scope-space-ids.js (фаза 7.4) */
/** Сброс отложенного PATCH /state (чтобы не затереть PATCH /admin/orders после отмены). */
/* sync-core: persist/push/pull/applyPayload/initCloudSync → core/sync/sync-core.js */
/** Не ждать вечно debounced PATCH /state перед entity PATCH заказа. */
/* sync-core: persist/push/pull/applyPayload/initCloudSync → core/sync/sync-core.js */
/* sync-core: persist/push/pull/applyPayload/initCloudSync → core/sync/sync-core.js */
/* sync-core: persist/push/pull/applyPayload/initCloudSync → core/sync/sync-core.js */
/* sync-core: persist/push/pull/applyPayload/initCloudSync → core/sync/sync-core.js */
/* sync-core: persist/push/pull/applyPayload/initCloudSync → core/sync/sync-core.js */
let armadaApiTokenStorageMigrated=false;
/* migrateArmadaApiTokenStorage, armadaApiRoleToken, armadaJwtSuperElevatedPayload … → core/store/store-migrate-armada-api-token-storage.js (фаза 7.4) */
/** Последние pin/meta для однократного перелогина после 401 (без проверки подписи JWT). */
let armadaApiAuthRetryOpts={ pin:'sync', meta:{ role:'sync' } };
/* rememberArmadaApiAuthOpts, decodeArmadaJwtPayload, armadaApiTokenExpiredOrSoon … → core/store/store-remember-armada-api-auth-opts.js (фаза 7.4) */
/** После F5: режим и данные только из JWT; чужой localStorage-кэш — выбросить. */
/* armadaReconcileAdminCabinetLocalState, armadaRecordInAdminTenant, armadaClampStateToAdminTenant … → core/store/store-armada-reconcile-admin-cabinet-local-state.js (фаза 7.4) */
let refreshAdminListForLoginInflight=null;
/* refreshAdminListForLogin, refreshAuthFromServer, adminArmadaApiLoginCandidates … → core/store/store-refresh-admin-list-for-login.js (фаза 7.4) */
/* armadaApiLogin, armadaApiSetAdminPin → core/store/store-armada-api-login.js (фаза 7.4) */
let armadaApiVerifyDriverUnsupported=false;
/* armadaApiVerifyDriver, armadaApiVerifyOwnerDriver, portalScopeForApi … → core/store/store-armada-api-verify-driver.js (фаза 7.4) */
const ARMADA_STATE_ETAG_KEY='ARMADA_STATE_ETAG';
/* armadaStateEtagGet, armadaStateEtagSet, armadaStateEtagClear … → core/store/store-armada-state-etag-get.js (фаза 7.4) */
/* armadaAfterServerStateFetch, fetchServerState, parseApiStateConflict … → core/store/store-armada-after-server-state-fetch.js (фаза 7.4) */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/** Очередь PATCH /admin/orders по order.id — иначе поздний push после assign V1 затирает swap. */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */

/** Заказ логиста — POST/PATCH /admin/orders (не PATCH всего state). */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/** Портал заказчика: сразу POST /customer/orders (без очереди sync). */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
/* armadaCustomerMustNotPatchState, armadaDriverLegacyStatePush, armadaDriverMustNotPatchState … → core/store/store-armada-customer-must-not-patch-state.js (фаза 7.4) */
const armadaOrdersPushedSig=new Map();
const armadaShiftsPushedSig=new Map();
let armadaOrderCacheScopeKey='';
/* armadaAdminOrderCacheScopeKey, armadaClearLocalOrdersCache, armadaClearOrdersCacheOnAdminScopeChange … → core/store/store-armada-admin-order-cache-scope-key.js (фаза 7.4) */
const armadaFleetPushedSig=new Map();
/* fleetVehicleBodyTypeForApi, fleetEntityCloneForApi, armadaApiSetDriverPin … → core/store/store-fleet-vehicle-body-type-for-api.js (фаза 7.4) */
/* syncAdminFleetEntitiesFromState, snapshotStripOrdersShiftsForEntityApi, snapshotStripFleetForEntityApi … → core/store/store-sync-admin-fleet-entities-from-state.js (фаза 7.4) */
const armadaTenantPushedSig=new Map();
/* tenantItemSig, patchSpacePayload, patchAdminPayload … → core/store/store-tenant-item-sig.js (фаза 7.4) */
const armadaDocumentsPushedSig=new Map();
/* documentsItemSig, patchContractPayload, patchInvoicePayload … → core/store/store-documents-item-sig.js (фаза 7.4) */
const STATE_SERVICE_PATCH_KEYS=new Set([
  'dataEpoch','seq','opsLog','adminLogins','adminPresence','deletedOrderIds','deletedDriverKeys',
]);
const ARMADA_SYNC_BC='armada_sync_v1';
let armadaSyncChannel=null;

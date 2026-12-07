import { useEffect, useMemo, useRef, useState } from 'react';
import { ChangelogView } from './components/ChangelogView';
import { DocumentReader } from './components/DocumentReader';
import {
  ConfirmDeleteModal,
  ContentItemModal,
  DocumentColorLegendModal,
  DocumentFormModal,
  DuplicateDocModal,
  LogChangeModal,
  PasswordModal,
  ReviewPasswordModal,
  SectionFormModal,
  type ContentModalContext,
} from './components/EditModals';
import { HomeView } from './components/HomeView';
import {
  OrgConfigView,
  type KategoriRenamePatch,
  type OrgRenamePatch,
} from './components/OrgConfigView';
import type { ReviewCommentInput } from './components/ReviewPanel';
import { SheetsSetupView } from './components/SheetsSetupView';
import { TopHeader, type ActivePage } from './components/TopHeader';
import { PortalLinkProvider } from './context/PortalLinkContext';
import { DEFAULT_KATEGORI } from './data/defaultKategori';
import { DEFAULT_ORGANISASI } from './data/defaultOrganisasi';
import {
  fetchFromGas,
  fetchRuntimeConfig,
  getBuildEnvGasUrl,
  getLocalOverrideGasUrl,
  loadLocalDatabase,
  pingGas,
  resetLocalDatabase,
  resolveEffectiveGasUrl,
  saveGasUrl,
  saveLocalDatabase,
  syncDatabaseToGas,
  upsertReviewCommentToGas,
  verifyEditPassword,
  verifyReviewPassword,
} from './services/sheetsApi';
import type {
  DocumentColorLegend,
  IsiJobdesk,
  IsiPanduanFAQ,
  IsiRolePlay,
  IsiSOP,
  IsiSilabus,
  IsiTabelBebas,
  JabatanTerkait,
  JenisPerubahan,
  KategoriMenu,
  KomentarReview,
  KonfigurasiKategori,
  KonfigurasiOrganisasi,
  MasterDokumen,
  PortalDatabase,
  ReviewerSession,
  StatusReview,
  StrukturBagian,
  TipeTampilan,
} from './types/portal';
import type { HighlightColorKey } from './utils/richText';
import { createSampleSaSyllabusBundle } from './data/silabusSaTemplate';
import {
  buildSectionTree,
  createId,
  deleteSectionCascade,
  duplicateDocumentBundle,
  flattenSectionTree,
  getVisibleDocuments,
  isDocumentPublished,
  reorderSiblingSection,
  resolveJobdeskDisplayType,
  updateReviewCommentText,
} from './utils/portalLogic';
import {
  buildPortalPath,
  getKnownCategoriesForRouting,
  parsePortalUrl,
  type ParsedPortalRoute,
  type PortalAuthMode,
} from './utils/routing';

export default function App() {
  const [db, setDb] = useState<PortalDatabase>(() => loadLocalDatabase());
  const [localGasUrl, setLocalGasUrl] = useState<string>(() =>
    getLocalOverrideGasUrl()
  );
  const [runtimeEnvGasUrl, setRuntimeEnvGasUrl] = useState<string>('');
  const buildEnvGasUrl = getBuildEnvGasUrl();
  const globalEnvGasUrl = buildEnvGasUrl || runtimeEnvGasUrl;
  const gasUrl = resolveEffectiveGasUrl({
    localUrl: localGasUrl,
    buildEnvUrl: buildEnvGasUrl,
    runtimeEnvUrl: runtimeEnvGasUrl,
  });

  const initialRoute = useMemo(() => {
    const categories = getKnownCategoriesForRouting(
      db.Konfigurasi_Kategori && db.Konfigurasi_Kategori.length > 0
        ? db.Konfigurasi_Kategori
        : DEFAULT_KATEGORI,
      db.Master_Dokumen
    );
    return parsePortalUrl(
      window.location.pathname,
      window.location.search,
      db.Master_Dokumen,
      categories
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initialDocObj = initialRoute.docId
    ? db.Master_Dokumen.find((d) => d.doc_id === initialRoute.docId) || null
    : null;
  const initialNeedsEditUnlock =
    initialRoute.authMode === 'edit' &&
    (initialRoute.requestedProtectedRoute ||
      initialRoute.page === 'org' ||
      initialRoute.page === 'sheets' ||
      (initialRoute.page === 'reader' &&
        initialDocObj !== null &&
        !isDocumentPublished(initialDocObj)));
  const initialNeedsReviewUnlock =
    initialRoute.authMode === 'review' && !initialNeedsEditUnlock;

  const initialSafePage: ActivePage =
    initialRoute.page === 'org' ||
    initialRoute.page === 'sheets' ||
    (initialRoute.page === 'reader' &&
      (!initialDocObj || !isDocumentPublished(initialDocObj)))
      ? 'home'
      : initialRoute.page;

  const [activePage, setActivePage] = useState<ActivePage>(initialSafePage);
  const [activeKategori, setActiveKategori] = useState<'Semua' | KategoriMenu>(
    initialRoute.kategori
  );
  const [activeDocId, setActiveDocId] = useState<string | null>(
    initialSafePage === 'reader' ? initialRoute.docId : null
  );
  const [focusSectionId, setFocusSectionId] = useState<string | undefined>(
    initialSafePage === 'reader' ? initialRoute.focusSectionId : undefined
  );
  const [focusItemId, setFocusItemId] = useState<string | undefined>(
    initialSafePage === 'reader' ? initialRoute.focusItemId : undefined
  );
  const [pendingProtectedRoute, setPendingProtectedRoute] =
    useState<ParsedPortalRoute | null>(
      initialNeedsEditUnlock || initialNeedsReviewUnlock ? initialRoute : null
    );

  // Mode Edit & Mode Review Auth State (in-memory only so refresh defaults to Mode Lihat)
  const [isEditMode, setIsEditMode] = useState(false);
  const [editPassword, setEditPassword] = useState('');
  const [showPasswordModal, setShowPasswordModal] = useState(initialNeedsEditUnlock);

  const [isReviewMode, setIsReviewMode] = useState(false);
  const [reviewPassword, setReviewPassword] = useState('');
  const [reviewerSession, setReviewerSession] = useState<ReviewerSession | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(initialNeedsReviewUnlock);

  // Sync status
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Modal States
  const [docModalState, setDocModalState] = useState<{
    open: boolean;
    editingDoc?: MasterDokumen;
  }>({ open: false });
  const [dupModalDoc, setDupModalDoc] = useState<MasterDokumen | null>(null);
  const [sectionModalState, setSectionModalState] = useState<{
    open: boolean;
    docId: string;
    editingSection?: StrukturBagian;
    parentSection?: StrukturBagian;
  } | null>(null);
  const [contentModal, setContentModal] = useState<ContentModalContext | null>(null);
  const [legendModalDoc, setLegendModalDoc] = useState<MasterDokumen | null>(null);
  const [logModalDoc, setLogModalDoc] = useState<MasterDokumen | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const routingStateRef = useRef({
    db,
    isEditMode,
    isReviewMode,
    activePage,
    activeKategori,
    activeDocId,
  });
  routingStateRef.current = {
    db,
    isEditMode,
    isReviewMode,
    activePage,
    activeKategori,
    activeDocId,
  };

  const syncBrowserUrl = (
    next: {
      authMode?: PortalAuthMode;
      page: ActivePage;
      kategori?: 'Semua' | KategoriMenu;
      docId?: string | null;
      allDocs?: MasterDokumen[];
      focusSectionId?: string;
      focusItemId?: string;
    },
    historyMode: 'push' | 'replace' = 'push'
  ) => {
    const docsList = next.allDocs || routingStateRef.current.db.Master_Dokumen;
    const docObj = next.docId
      ? docsList.find((d) => d.doc_id === next.docId) || null
      : null;
    const authMode: PortalAuthMode =
      next.authMode ??
      (routingStateRef.current.isEditMode
        ? 'edit'
        : routingStateRef.current.isReviewMode
          ? 'review'
          : 'lihat');
    const nextPath = buildPortalPath({
      authMode,
      page: next.page,
      kategori: next.kategori ?? 'Semua',
      doc: docObj,
      allDocs: docsList,
      focusSectionId: next.focusSectionId,
      focusItemId: next.focusItemId,
    });
    const currentFullPath = `${window.location.pathname}${window.location.search}`;
    if (currentFullPath !== nextPath) {
      if (historyMode === 'replace') {
        window.history.replaceState(null, '', nextPath);
      } else {
        window.history.pushState(null, '', nextPath);
      }
    }
  };

  const navigateToPage = (
    page: ActivePage,
    options?: {
      kategori?: 'Semua' | KategoriMenu;
      authMode?: PortalAuthMode;
      historyMode?: 'push' | 'replace';
    }
  ) => {
    const nextKategori =
      options?.kategori ?? (page === 'home' ? 'Semua' : activeKategori);
    setActivePage(page);
    if (page === 'home') {
      setActiveKategori(nextKategori);
    }
    if (page !== 'reader') {
      setActiveDocId(null);
      setFocusItemId(undefined);
      setFocusSectionId(undefined);
    }
    syncBrowserUrl(
      {
        authMode: options?.authMode,
        page,
        kategori: nextKategori,
        docId: null,
      },
      options?.historyMode ?? 'push'
    );
  };

  const handleSelectKategori = (kat: 'Semua' | KategoriMenu) => {
    setActiveKategori(kat);
    setActivePage('home');
    setActiveDocId(null);
    setFocusItemId(undefined);
    setFocusSectionId(undefined);
    syncBrowserUrl({
      page: 'home',
      kategori: kat,
      docId: null,
    });
  };

  // Load global Apps Script URL from server runtime config if not already set via build env
  useEffect(() => {
    if (buildEnvGasUrl) return;
    let cancelled = false;
    (async () => {
      const cfg = await fetchRuntimeConfig();
      if (!cancelled && cfg.gasUrl) {
        setRuntimeEnvGasUrl(cfg.gasUrl);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [buildEnvGasUrl]);

  // Load initial data from Google Sheets if configured
  useEffect(() => {
    if (!gasUrl) return;
    let cancelled = false;
    (async () => {
      try {
        const remoteDb = await fetchFromGas(gasUrl);
        if (!cancelled) {
          setSyncError(null);
          setDb(remoteDb);
          saveLocalDatabase(remoteDb);
          const categories = getKnownCategoriesForRouting(
            remoteDb.Konfigurasi_Kategori &&
              remoteDb.Konfigurasi_Kategori.length > 0
              ? remoteDb.Konfigurasi_Kategori
              : DEFAULT_KATEGORI,
            remoteDb.Master_Dokumen
          );
          const parsedCurrent = parsePortalUrl(
            window.location.pathname,
            window.location.search,
            remoteDb.Master_Dokumen,
            categories
          );
          if (parsedCurrent.page === 'reader' && parsedCurrent.docId) {
            const remoteDoc = remoteDb.Master_Dokumen.find(
              (d) => d.doc_id === parsedCurrent.docId
            );
            const canSee =
              routingStateRef.current.isEditMode ||
              routingStateRef.current.isReviewMode ||
              (remoteDoc ? isDocumentPublished(remoteDoc) : false);
            if (remoteDoc && canSee) {
              setActiveDocId(remoteDoc.doc_id);
              setFocusSectionId(parsedCurrent.focusSectionId);
              setFocusItemId(parsedCurrent.focusItemId);
              setActivePage('reader');
            }
          } else if (
            parsedCurrent.page === 'home' &&
            parsedCurrent.kategori !== 'Semua'
          ) {
            setActiveKategori(parsedCurrent.kategori);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setSyncError(
            err instanceof Error
              ? `Gagal memuat data terbaru dari Sheets (${err.message})`
              : 'Gagal memuat data terbaru dari Sheets'
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [gasUrl]);

  // Listen to browser Back / Forward buttons
  useEffect(() => {
    const handlePopState = () => {
      const { db: currentDb, isEditMode: editOn, isReviewMode: reviewOn } =
        routingStateRef.current;
      const categories = getKnownCategoriesForRouting(
        currentDb.Konfigurasi_Kategori &&
          currentDb.Konfigurasi_Kategori.length > 0
          ? currentDb.Konfigurasi_Kategori
          : DEFAULT_KATEGORI,
        currentDb.Master_Dokumen
      );
      const parsed = parsePortalUrl(
        window.location.pathname,
        window.location.search,
        currentDb.Master_Dokumen,
        categories
      );

      if (!editOn && (parsed.page === 'org' || parsed.page === 'sheets')) {
        setPendingProtectedRoute(parsed);
        setShowPasswordModal(true);
        return;
      }

      const canViewDraft = editOn || reviewOn;
      let nextPage = parsed.page;
      let nextDocId = parsed.docId;
      let nextKategori = parsed.kategori;
      let nextSec = parsed.focusSectionId;
      let nextItem = parsed.focusItemId;

      if (nextPage === 'reader') {
        const doc = nextDocId
          ? currentDb.Master_Dokumen.find((d) => d.doc_id === nextDocId)
          : undefined;
        if (!doc || (!canViewDraft && !isDocumentPublished(doc))) {
          nextPage = 'home';
          nextDocId = null;
          nextSec = undefined;
          nextItem = undefined;
        }
      }

      setActivePage(nextPage);
      setActiveKategori(nextKategori);
      setActiveDocId(nextPage === 'reader' ? nextDocId : null);
      setFocusSectionId(nextSec);
      setFocusItemId(nextItem);

      const activeAuthMode: PortalAuthMode = editOn
        ? 'edit'
        : reviewOn
          ? 'review'
          : 'lihat';
      const canonical = buildPortalPath({
        authMode: activeAuthMode,
        page: nextPage,
        kategori: nextKategori,
        doc: nextDocId
          ? currentDb.Master_Dokumen.find((d) => d.doc_id === nextDocId) || null
          : null,
        allDocs: currentDb.Master_Dokumen,
        focusSectionId: nextSec,
        focusItemId: nextItem,
      });
      if (`${window.location.pathname}${window.location.search}` !== canonical) {
        window.history.replaceState(null, '', canonical);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Helper to commit DB state locally + optionally sync to Google Sheets
  const commitDatabase = async (nextDb: PortalDatabase) => {
    setDb(nextDb);
    saveLocalDatabase(nextDb);
    if (gasUrl && isEditMode && editPassword) {
      setIsSyncing(true);
      setSyncError(null);
      try {
        await syncDatabaseToGas(gasUrl, editPassword, nextDb);
      } catch (err) {
        setSyncError(
          err instanceof Error ? err.message : 'Gagal sinkronisasi ke Sheets'
        );
      } finally {
        setIsSyncing(false);
      }
    }
  };

  const handleOpenDocument = (
    docId: string,
    sectionId?: string,
    itemId?: string,
    allowDraftOverride = false,
    docsOverride?: MasterDokumen[],
    authModeOverride?: PortalAuthMode
  ) => {
    const docsList = docsOverride || db.Master_Dokumen;
    const targetDoc = docsList.find((d) => d.doc_id === docId);
    const canViewDrafts = allowDraftOverride || isEditMode || isReviewMode;
    if (!targetDoc || (!canViewDrafts && !isDocumentPublished(targetDoc))) {
      setActiveDocId(null);
      setActivePage('home');
      syncBrowserUrl(
        {
          authMode: authModeOverride,
          page: 'home',
          kategori: activeKategori,
          docId: null,
          allDocs: docsList,
        },
        'replace'
      );
      return;
    }
    setActiveDocId(docId);
    setFocusSectionId(sectionId);
    setFocusItemId(itemId);
    setActivePage('reader');
    syncBrowserUrl(
      {
        authMode: authModeOverride,
        page: 'reader',
        docId,
        allDocs: docsList,
        focusSectionId: sectionId,
        focusItemId: itemId,
      },
      'push'
    );
  };

  const handleVerifyPassword = async (password: string) => {
    const res = await verifyEditPassword(password, gasUrl);
    if (res.ok) {
      setEditPassword(password);
      setIsEditMode(true);
      setShowPasswordModal(false);
      setIsReviewMode(false);
      setReviewPassword('');
      setReviewerSession(null);
      setShowReviewModal(false);

      if (pendingProtectedRoute) {
        const target = pendingProtectedRoute;
        setPendingProtectedRoute(null);
        const targetDoc = target.docId
          ? db.Master_Dokumen.find((d) => d.doc_id === target.docId) || null
          : null;
        const nextPage =
          target.page === 'reader' && !targetDoc ? 'home' : target.page;
        setActivePage(nextPage);
        setActiveKategori(target.kategori);
        setActiveDocId(nextPage === 'reader' ? target.docId : null);
        setFocusSectionId(nextPage === 'reader' ? target.focusSectionId : undefined);
        setFocusItemId(nextPage === 'reader' ? target.focusItemId : undefined);
        syncBrowserUrl(
          {
            authMode: 'edit',
            page: nextPage,
            kategori: target.kategori,
            docId: nextPage === 'reader' ? target.docId : null,
            focusSectionId: target.focusSectionId,
            focusItemId: target.focusItemId,
          },
          'replace'
        );
      } else {
        syncBrowserUrl(
          {
            authMode: 'edit',
            page: activePage,
            kategori: activeKategori,
            docId: activePage === 'reader' ? activeDocId : null,
            focusSectionId,
            focusItemId,
          },
          'push'
        );
      }
    }
    return res;
  };

  const handleExitEditMode = () => {
    setIsEditMode(false);
    setEditPassword('');
    setSyncError(null);
    setPendingProtectedRoute(null);
    const currentDoc = activeDocId
      ? db.Master_Dokumen.find((d) => d.doc_id === activeDocId)
      : null;
    if (
      activePage === 'sheets' ||
      activePage === 'org' ||
      (activePage === 'reader' && currentDoc && !isDocumentPublished(currentDoc))
    ) {
      if (activePage === 'reader') setActiveDocId(null);
      setActivePage('home');
      setFocusSectionId(undefined);
      setFocusItemId(undefined);
      syncBrowserUrl(
        {
          authMode: 'lihat',
          page: 'home',
          kategori: activeKategori,
          docId: null,
        },
        'push'
      );
      return;
    }
    syncBrowserUrl(
      {
        authMode: 'lihat',
        page: activePage,
        kategori: activeKategori,
        docId: activePage === 'reader' ? activeDocId : null,
        focusSectionId,
        focusItemId,
      },
      'push'
    );
  };

  const handleVerifyReviewPassword = async (
    password: string,
    nama: string,
    jabatan: string
  ) => {
    const res = await verifyReviewPassword(password, gasUrl);
    if (res.ok) {
      setReviewPassword(password);
      setReviewerSession({ nama, jabatan });
      setIsReviewMode(true);
      setShowReviewModal(false);
      setIsEditMode(false);
      setEditPassword('');

      if (pendingProtectedRoute) {
        const target = pendingProtectedRoute;
        setPendingProtectedRoute(null);
        const targetDoc = target.docId
          ? db.Master_Dokumen.find((d) => d.doc_id === target.docId) || null
          : null;
        const nextPage =
          target.page === 'reader' && targetDoc
            ? 'reader'
            : target.page === 'changelog'
              ? 'changelog'
              : 'home';
        setActivePage(nextPage);
        setActiveKategori(target.kategori);
        setActiveDocId(nextPage === 'reader' ? target.docId : null);
        setFocusSectionId(nextPage === 'reader' ? target.focusSectionId : undefined);
        setFocusItemId(nextPage === 'reader' ? target.focusItemId : undefined);
        syncBrowserUrl(
          {
            authMode: 'review',
            page: nextPage,
            kategori: target.kategori,
            docId: nextPage === 'reader' ? target.docId : null,
            focusSectionId: target.focusSectionId,
            focusItemId: target.focusItemId,
          },
          'replace'
        );
      } else {
        syncBrowserUrl(
          {
            authMode: 'review',
            page: activePage,
            kategori: activeKategori,
            docId: activePage === 'reader' ? activeDocId : null,
            focusSectionId,
            focusItemId,
          },
          'push'
        );
      }
    }
    return res;
  };

  const handleExitReviewMode = () => {
    setIsReviewMode(false);
    setReviewPassword('');
    setReviewerSession(null);
    setSyncError(null);
    setPendingProtectedRoute(null);
    const currentDoc = activeDocId
      ? db.Master_Dokumen.find((d) => d.doc_id === activeDocId)
      : null;
    if (activePage === 'reader' && currentDoc && !isDocumentPublished(currentDoc)) {
      setActiveDocId(null);
      setActivePage('home');
      setFocusSectionId(undefined);
      setFocusItemId(undefined);
      syncBrowserUrl(
        {
          authMode: 'lihat',
          page: 'home',
          kategori: activeKategori,
          docId: null,
        },
        'push'
      );
      return;
    }
    syncBrowserUrl(
      {
        authMode: 'lihat',
        page: activePage,
        kategori: activeKategori,
        docId: activePage === 'reader' ? activeDocId : null,
        focusSectionId,
        focusItemId,
      },
      'push'
    );
  };

  /* ==================== KOMENTAR MODE REVIEW ==================== */
  const handleAddReviewComment = async (input: ReviewCommentInput) => {
    if (!activeDocId) return;
    const today = new Date().toISOString().slice(0, 10);
    const newComment: KomentarReview = {
      review_id: createId('rev'),
      doc_id: activeDocId,
      section_id: input.section_id,
      target_item_id: input.target_item_id,
      target_source_type: input.target_source_type,
      jenis_masukan: input.jenis_masukan,
      target_label: input.target_label,
      isi_komentar: input.isi_komentar,
      nama_reviewer: reviewerSession?.nama || (isEditMode ? 'Admin' : 'Reviewer'),
      jabatan_reviewer:
        reviewerSession?.jabatan || (isEditMode ? 'Admin Operasional' : ''),
      tanggal_komentar: today,
      status_review: 'Terbuka',
      catatan_admin: '',
    };

    const nextDb: PortalDatabase = {
      ...db,
      Komentar_Review: [newComment, ...(db.Komentar_Review || [])],
    };

    if (isEditMode) {
      await commitDatabase(nextDb);
      return;
    }

    setDb(nextDb);
    saveLocalDatabase(nextDb);
    if (gasUrl && isReviewMode && reviewPassword) {
      setIsSyncing(true);
      setSyncError(null);
      try {
        await upsertReviewCommentToGas(gasUrl, reviewPassword, newComment);
      } catch (err) {
        setSyncError(
          err instanceof Error
            ? err.message
            : 'Gagal mengirim komentar review ke Sheets'
        );
      } finally {
        setIsSyncing(false);
      }
    }
  };

  const handleEditReviewComment = async (reviewId: string, nextText: string) => {
    if (!isReviewMode && !isEditMode) return;
    const { updated, changedComment } = updateReviewCommentText(
      db.Komentar_Review,
      reviewId,
      nextText
    );
    if (!changedComment) return;

    const nextDb: PortalDatabase = {
      ...db,
      Komentar_Review: updated,
    };

    if (isEditMode) {
      await commitDatabase(nextDb);
      return;
    }

    setDb(nextDb);
    saveLocalDatabase(nextDb);
    if (gasUrl && isReviewMode && reviewPassword) {
      setIsSyncing(true);
      setSyncError(null);
      try {
        await upsertReviewCommentToGas(gasUrl, reviewPassword, changedComment);
      } catch (err) {
        setSyncError(
          err instanceof Error
            ? err.message
            : 'Gagal memperbarui komentar review ke Sheets'
        );
      } finally {
        setIsSyncing(false);
      }
    }
  };

  const handleUpdateReviewStatus = (
    reviewId: string,
    status: StatusReview,
    catatanAdmin: string
  ) => {
    if (!isEditMode) return;
    commitDatabase({
      ...db,
      Komentar_Review: (db.Komentar_Review || []).map((c) =>
        c.review_id === reviewId
          ? { ...c, status_review: status, catatan_admin: catatanAdmin }
          : c
      ),
    });
  };

  const handleDeleteReviewComment = (reviewId: string) => {
    if (!isEditMode) return;
    commitDatabase({
      ...db,
      Komentar_Review: (db.Komentar_Review || []).filter(
        (c) => c.review_id !== reviewId
      ),
    });
  };

  /* ==================== DOCUMENT CRUD ==================== */
  const handleSaveDocument = (
    docData: Omit<MasterDokumen, 'doc_id'>,
    existingDocId?: string
  ) => {
    if (existingDocId) {
      const nextDb: PortalDatabase = {
        ...db,
        Master_Dokumen: db.Master_Dokumen.map((d) =>
          d.doc_id === existingDocId
            ? {
                ...docData,
                doc_id: existingDocId,
                is_published: isDocumentPublished(d),
                ...(d.legenda_warna ? { legenda_warna: d.legenda_warna } : {}),
              }
            : d
        ),
      };
      commitDatabase(nextDb);
      setDocModalState({ open: false });
      if (activePage === 'reader' && activeDocId === existingDocId) {
        syncBrowserUrl(
          {
            page: 'reader',
            docId: existingDocId,
            allDocs: nextDb.Master_Dokumen,
            focusSectionId,
            focusItemId,
          },
          'replace'
        );
      }
      return;
    }

    const newDocId = createId('doc');
    const newDoc: MasterDokumen = {
      ...docData,
      doc_id: newDocId,
      is_published: false,
    };

    // Auto-create initial section structure matching selected template
    const starterSections: StrukturBagian[] =
      docData.tipe_template === 'Jobdesk'
        ? [
            {
              section_id: createId('sec'),
              doc_id: newDocId,
              parent_section_id: '',
              kode_label: 'A',
              judul_bagian: 'Fungsi Jabatan',
              tipe_tampilan: 'list_poin',
              urutan: 1,
            },
            {
              section_id: createId('sec'),
              doc_id: newDocId,
              parent_section_id: '',
              kode_label: 'B',
              judul_bagian: 'Uraian Tugas & Tanggung Jawab',
              tipe_tampilan: 'list_poin',
              urutan: 2,
            },
            {
              section_id: createId('sec'),
              doc_id: newDocId,
              parent_section_id: '',
              kode_label: 'C',
              judul_bagian: 'Spesifikasi & Hubungan Kerja',
              tipe_tampilan: 'tabel_pasangan',
              urutan: 3,
            },
          ]
        : docData.tipe_template === 'SOP Alur Kerja'
          ? [
              {
                section_id: createId('sec'),
                doc_id: newDocId,
                parent_section_id: '',
                kode_label: 'A',
                judul_bagian: 'Persiapan Operasional',
                tipe_tampilan: 'tabel_sop',
                urutan: 1,
              },
              {
                section_id: createId('sec'),
                doc_id: newDocId,
                parent_section_id: '',
                kode_label: 'B',
                judul_bagian: 'Pelaksanaan Operasional',
                tipe_tampilan: 'tabel_sop',
                urutan: 2,
              },
              {
                section_id: createId('sec'),
                doc_id: newDocId,
                parent_section_id: '',
                kode_label: 'C',
                judul_bagian: 'Penyelesaian & Penutupan',
                tipe_tampilan: 'tabel_sop',
                urutan: 3,
              },
            ]
          : docData.tipe_template === 'Panduan FAQ'
            ? [
                {
                  section_id: createId('sec'),
                  doc_id: newDocId,
                  parent_section_id: '',
                  kode_label: 'A',
                  judul_bagian: 'Pertanyaan & Standar Skrip Layanan',
                  tipe_tampilan: 'daftar_faq',
                  urutan: 1,
                },
              ]
            : docData.tipe_template === 'Silabus'
              ? [
                  {
                    section_id: createId('sec'),
                    doc_id: newDocId,
                    parent_section_id: '',
                    kode_label: 'B1',
                    judul_bagian: 'Bulan 1 (Minggu 1 – 4)',
                    tipe_tampilan: 'tabel_silabus',
                    urutan: 1,
                  },
                  {
                    section_id: createId('sec'),
                    doc_id: newDocId,
                    parent_section_id: '',
                    kode_label: 'B2',
                    judul_bagian: 'Bulan 2 (Minggu 1 – 8)',
                    tipe_tampilan: 'tabel_silabus',
                    urutan: 2,
                  },
                  {
                    section_id: createId('sec'),
                    doc_id: newDocId,
                    parent_section_id: '',
                    kode_label: 'B3',
                    judul_bagian: 'Bulan 3 (Minggu 1 – 12)',
                    tipe_tampilan: 'tabel_silabus',
                    urutan: 3,
                  },
                ]
              : docData.tipe_template === 'Role Play'
                ? [
                    {
                      section_id: createId('sec'),
                      doc_id: newDocId,
                      parent_section_id: '',
                      kode_label: 'A',
                      judul_bagian: 'Skenario Role Play — Peran A & Peran B',
                      tipe_tampilan: 'tabel_roleplay',
                      urutan: 1,
                    },
                  ]
                : [
                    {
                      section_id: createId('sec'),
                      doc_id: newDocId,
                      parent_section_id: '',
                      kode_label: 'A',
                      judul_bagian: 'Pendahuluan & Pedoman Umum',
                      tipe_tampilan: 'paragraf_bebas',
                      urutan: 1,
                    },
                  ];

    const logEntry = {
      log_id: createId('log'),
      tanggal_update: new Date().toISOString().slice(0, 10),
      doc_id: newDocId,
      judul_dokumen: newDoc.judul_dokumen,
      versi_revisi: newDoc.versi_revisi,
      jenis_perubahan: 'Dokumen Baru' as JenisPerubahan,
      ringkasan_perubahan: `Penerbitan dokumen baru (${newDoc.kode_dokumen}).`,
      diupdate_oleh: newDoc.dibuat_oleh,
    };

    const nextDb: PortalDatabase = {
      ...db,
      Master_Dokumen: [...db.Master_Dokumen, newDoc],
      Struktur_Bagian: [...db.Struktur_Bagian, ...starterSections],
      Log_Perubahan: [logEntry, ...db.Log_Perubahan],
    };
    commitDatabase(nextDb);
    setDocModalState({ open: false });
    handleOpenDocument(
      newDocId,
      undefined,
      undefined,
      true,
      nextDb.Master_Dokumen
    );
  };

  const handleDuplicateDocument = (
    newTitle: string,
    newCode: string,
    newBagian: string,
    newDivisi: string,
    newRole: JabatanTerkait
  ) => {
    if (!dupModalDoc) return;
    const { db: clonedDb, newDocId } = duplicateDocumentBundle(
      db,
      dupModalDoc.doc_id,
      newTitle,
      newCode,
      newRole,
      new Date().toISOString().slice(0, 10),
      newBagian,
      newDivisi
    );
    const logEntry = {
      log_id: createId('log'),
      tanggal_update: new Date().toISOString().slice(0, 10),
      doc_id: newDocId,
      judul_dokumen: newTitle,
      versi_revisi: 'Rev. 1',
      jenis_perubahan: 'Dokumen Baru' as JenisPerubahan,
      ringkasan_perubahan: `Duplikasi struktur dari ${dupModalDoc.kode_dokumen} untuk ${newBagian} · ${newDivisi} · ${newRole}.`,
      diupdate_oleh: 'Tim Operasional Pusat',
    };
    const nextDb = {
      ...clonedDb,
      Log_Perubahan: [logEntry, ...clonedDb.Log_Perubahan],
    };
    commitDatabase(nextDb);
    setDupModalDoc(null);
    handleOpenDocument(
      newDocId,
      undefined,
      undefined,
      true,
      nextDb.Master_Dokumen
    );
  };

  const handleUpdateOrgConfig = (
    nextOrg: KonfigurasiOrganisasi[],
    patch?: OrgRenamePatch
  ) => {
    let nextDocs = db.Master_Dokumen;
    if (patch) {
      nextDocs = db.Master_Dokumen.map((d) => {
        if (
          patch.kind === 'rename_bagian' &&
          (d.bagian || '').toLowerCase() === patch.oldValue.toLowerCase()
        ) {
          return { ...d, bagian: patch.newValue };
        }
        if (
          patch.kind === 'rename_divisi' &&
          (d.bagian || '').toLowerCase() === (patch.bagian || '').toLowerCase() &&
          (d.divisi || '').toLowerCase() === patch.oldValue.toLowerCase()
        ) {
          return { ...d, divisi: patch.newValue };
        }
        if (
          patch.kind === 'rename_jabatan' &&
          (d.bagian || '').toLowerCase() === (patch.bagian || '').toLowerCase() &&
          (d.divisi || '').toLowerCase() === (patch.divisi || '').toLowerCase() &&
          (d.jabatan_terkait || '').toLowerCase() === patch.oldValue.toLowerCase()
        ) {
          return { ...d, jabatan_terkait: patch.newValue };
        }
        return d;
      });
    }
    commitDatabase({
      ...db,
      Master_Dokumen: nextDocs,
      Konfigurasi_Organisasi: nextOrg,
    });
  };

  const handleUpdateKategoriConfig = (
    nextKat: KonfigurasiKategori[],
    renamePatch?: KategoriRenamePatch
  ) => {
    let nextDocs = db.Master_Dokumen;
    if (renamePatch) {
      nextDocs = db.Master_Dokumen.map((d) =>
        (d.kategori_menu || '').trim().toLowerCase() ===
        renamePatch.oldName.trim().toLowerCase()
          ? { ...d, kategori_menu: renamePatch.newName }
          : d
      );
    }
    commitDatabase({
      ...db,
      Master_Dokumen: nextDocs,
      Konfigurasi_Kategori: nextKat,
    });
  };

  const handleImportSampleSaSyllabus = () => {
    const bundle = createSampleSaSyllabusBundle();
    const nextDb: PortalDatabase = {
      ...db,
      Master_Dokumen: [...db.Master_Dokumen, bundle.doc],
      Struktur_Bagian: [...db.Struktur_Bagian, ...bundle.sections],
      Isi_Silabus: [...(db.Isi_Silabus || []), ...bundle.silabusItems],
      Log_Perubahan: [bundle.log, ...db.Log_Perubahan],
    };
    commitDatabase(nextDb);
    handleOpenDocument(
      bundle.doc.doc_id,
      undefined,
      undefined,
      true,
      nextDb.Master_Dokumen
    );
  };

  const handleDeleteDocument = (doc: MasterDokumen) => {
    setConfirmDelete({
      title: 'Hapus Dokumen',
      message: `Hapus "${doc.judul_dokumen}" (${doc.kode_dokumen}) beserta seluruh bab dan konten di dalamnya?`,
      onConfirm: () => {
        const nextDb: PortalDatabase = {
          ...db,
          Master_Dokumen: db.Master_Dokumen.filter((d) => d.doc_id !== doc.doc_id),
          Struktur_Bagian: db.Struktur_Bagian.filter((s) => s.doc_id !== doc.doc_id),
          Isi_Jobdesk: db.Isi_Jobdesk.filter((i) => i.doc_id !== doc.doc_id),
          Isi_Tabel_Bebas: (db.Isi_Tabel_Bebas || []).filter(
            (t) => t.doc_id !== doc.doc_id
          ),
          Isi_SOP: db.Isi_SOP.filter((s) => s.doc_id !== doc.doc_id),
          Isi_Panduan_FAQ: db.Isi_Panduan_FAQ.filter((f) => f.doc_id !== doc.doc_id),
          Isi_Silabus: (db.Isi_Silabus || []).filter((sil) => sil.doc_id !== doc.doc_id),
          Isi_RolePlay: (db.Isi_RolePlay || []).filter((rp) => rp.doc_id !== doc.doc_id),
          Log_Perubahan: db.Log_Perubahan.filter((log) => log.doc_id !== doc.doc_id),
          Komentar_Review: (db.Komentar_Review || []).filter(
            (r) => r.doc_id !== doc.doc_id
          ),
        };
        commitDatabase(nextDb);
        if (activeDocId === doc.doc_id) {
          setActiveDocId(null);
          setActivePage('home');
          setFocusSectionId(undefined);
          setFocusItemId(undefined);
          syncBrowserUrl(
            {
              page: 'home',
              kategori: activeKategori,
              docId: null,
              allDocs: nextDb.Master_Dokumen,
            },
            'replace'
          );
        }
        setConfirmDelete(null);
      },
    });
  };

  /* ==================== SECTION HIERARCHY CRUD ==================== */
  const handleSaveSection = (data: {
    kode_label: string;
    judul_bagian: string;
    tipe_tampilan: TipeTampilan;
    deskripsi_bab?: string;
  }) => {
    if (!sectionModalState) return;
    if (sectionModalState.editingSection) {
      const targetId = sectionModalState.editingSection.section_id;
      commitDatabase({
        ...db,
        Struktur_Bagian: db.Struktur_Bagian.map((s) =>
          s.section_id === targetId ? { ...s, ...data } : s
        ),
      });
    } else {
      const parentId = sectionModalState.parentSection?.section_id || '';
      const siblings = db.Struktur_Bagian.filter(
        (s) =>
          s.doc_id === sectionModalState.docId &&
          (s.parent_section_id || '') === parentId
      );
      const newSection: StrukturBagian = {
        section_id: createId('sec'),
        doc_id: sectionModalState.docId,
        parent_section_id: parentId,
        kode_label: data.kode_label,
        judul_bagian: data.judul_bagian,
        tipe_tampilan: data.tipe_tampilan,
        urutan: siblings.length + 1,
        deskripsi_bab: data.deskripsi_bab || '',
      };
      commitDatabase({
        ...db,
        Struktur_Bagian: [...db.Struktur_Bagian, newSection],
      });
    }
    setSectionModalState(null);
  };

  const handleMoveSection = (sectionId: string, direction: 'up' | 'down') => {
    commitDatabase({
      ...db,
      Struktur_Bagian: reorderSiblingSection(db.Struktur_Bagian, sectionId, direction),
    });
  };

  const handleDeleteSection = (sec: StrukturBagian) => {
    setConfirmDelete({
      title: `Hapus Bagian ${sec.kode_label}. ${sec.judul_bagian}`,
      message:
        'Menghapus bab ini juga akan menghapus seluruh sub-bab dan butir isi di dalamnya. Lanjutkan?',
      onConfirm: () => {
        const { remainingSections, deletedIds } = deleteSectionCascade(
          db.Struktur_Bagian,
          sec.section_id
        );
        const deletedSet = new Set(deletedIds);
        commitDatabase({
          ...db,
          Struktur_Bagian: remainingSections,
          Isi_Jobdesk: db.Isi_Jobdesk.filter((i) => !deletedSet.has(i.section_id)),
          Isi_Tabel_Bebas: (db.Isi_Tabel_Bebas || []).filter(
            (t) => !deletedSet.has(t.section_id)
          ),
          Isi_SOP: db.Isi_SOP.filter((s) => !deletedSet.has(s.section_id)),
          Isi_Panduan_FAQ: db.Isi_Panduan_FAQ.filter(
            (f) => !deletedSet.has(f.section_id)
          ),
          Isi_Silabus: (db.Isi_Silabus || []).filter(
            (sil) => !deletedSet.has(sil.section_id)
          ),
          Isi_RolePlay: (db.Isi_RolePlay || []).filter(
            (rp) => !deletedSet.has(rp.section_id)
          ),
        });
        setConfirmDelete(null);
      },
    });
  };

  /* ==================== CONTENT ITEM CRUD ==================== */
  const openAddContentModal = (sec: StrukturBagian, targetType?: TipeTampilan) => {
    const effectiveType = targetType || sec.tipe_tampilan;
    if (effectiveType === 'tabel_bebas') {
      setContentModal({ kind: 'free_table', section: sec });
    } else if (effectiveType === 'tabel_sop') {
      setContentModal({ kind: 'sop', section: sec });
    } else if (effectiveType === 'daftar_faq') {
      setContentModal({ kind: 'faq', section: sec });
    } else if (effectiveType === 'tabel_silabus') {
      setContentModal({ kind: 'silabus', section: sec });
    } else if (effectiveType === 'tabel_roleplay') {
      setContentModal({ kind: 'roleplay', section: sec });
    } else {
      setContentModal({
        kind: 'jobdesk',
        section: sec,
        displayType:
          effectiveType === 'tabel_pasangan' || effectiveType === 'paragraf_bebas'
            ? effectiveType
            : 'list_poin',
      });
    }
  };

  const handleSaveJobdeskItem = (
    data: Omit<IsiJobdesk, 'item_id' | 'doc_id' | 'urutan'>,
    existingId?: string
  ) => {
    if (!activeDocId) return;
    if (existingId) {
      commitDatabase({
        ...db,
        Isi_Jobdesk: db.Isi_Jobdesk.map((i) =>
          i.item_id === existingId ? { ...i, ...data } : i
        ),
      });
    } else {
      const count = db.Isi_Jobdesk.filter(
        (i) => i.section_id === data.section_id
      ).length;
      const newItem: IsiJobdesk = {
        item_id: createId('jd'),
        doc_id: activeDocId,
        urutan: count + 1,
        ...data,
      };
      commitDatabase({ ...db, Isi_Jobdesk: [...db.Isi_Jobdesk, newItem] });
    }
    setContentModal(null);
  };

  const handleSaveSopStep = (
    data: Omit<IsiSOP, 'step_id' | 'doc_id' | 'urutan'>,
    existingId?: string
  ) => {
    if (!activeDocId) return;
    if (existingId) {
      commitDatabase({
        ...db,
        Isi_SOP: db.Isi_SOP.map((s) =>
          s.step_id === existingId ? { ...s, ...data } : s
        ),
      });
    } else {
      const count = db.Isi_SOP.filter(
        (s) => s.section_id === data.section_id
      ).length;
      const newStep: IsiSOP = {
        step_id: createId('sop'),
        doc_id: activeDocId,
        urutan: count + 1,
        ...data,
      };
      commitDatabase({ ...db, Isi_SOP: [...db.Isi_SOP, newStep] });
    }
    setContentModal(null);
  };

  const handleSaveFaqItem = (
    data: Omit<IsiPanduanFAQ, 'faq_id' | 'doc_id' | 'urutan'>,
    existingId?: string
  ) => {
    if (!activeDocId) return;
    if (existingId) {
      commitDatabase({
        ...db,
        Isi_Panduan_FAQ: db.Isi_Panduan_FAQ.map((f) =>
          f.faq_id === existingId ? { ...f, ...data } : f
        ),
      });
    } else {
      const count = db.Isi_Panduan_FAQ.filter(
        (f) => f.section_id === data.section_id
      ).length;
      const newFaq: IsiPanduanFAQ = {
        faq_id: createId('faq'),
        doc_id: activeDocId,
        urutan: count + 1,
        ...data,
      };
      commitDatabase({
        ...db,
        Isi_Panduan_FAQ: [...db.Isi_Panduan_FAQ, newFaq],
      });
    }
    setContentModal(null);
  };

  const handleSaveSilabusItem = (
    data: Omit<IsiSilabus, 'silabus_id' | 'doc_id' | 'urutan'>,
    existingId?: string
  ) => {
    if (!activeDocId) return;
    const currentSilabus = db.Isi_Silabus || [];
    if (existingId) {
      commitDatabase({
        ...db,
        Isi_Silabus: currentSilabus.map((s) =>
          s.silabus_id === existingId ? { ...s, ...data } : s
        ),
      });
    } else {
      const count = currentSilabus.filter(
        (s) => s.section_id === data.section_id
      ).length;
      const newSil: IsiSilabus = {
        silabus_id: createId('sil'),
        doc_id: activeDocId,
        urutan: count + 1,
        ...data,
      };
      commitDatabase({
        ...db,
        Isi_Silabus: [...currentSilabus, newSil],
      });
    }
    setContentModal(null);
  };

  const handleSaveRolePlayItem = (
    data: Omit<IsiRolePlay, 'roleplay_id' | 'doc_id' | 'urutan'>,
    existingId?: string
  ) => {
    if (!activeDocId) return;
    const currentRolePlays = db.Isi_RolePlay || [];
    if (existingId) {
      commitDatabase({
        ...db,
        Isi_RolePlay: currentRolePlays.map((rp) =>
          rp.roleplay_id === existingId ? { ...rp, ...data } : rp
        ),
      });
    } else {
      const count = currentRolePlays.filter(
        (rp) => rp.section_id === data.section_id
      ).length;
      const newRp: IsiRolePlay = {
        roleplay_id: createId('rp'),
        doc_id: activeDocId,
        urutan: count + 1,
        ...data,
      };
      commitDatabase({
        ...db,
        Isi_RolePlay: [...currentRolePlays, newRp],
      });
    }
    setContentModal(null);
  };

  const handleSaveFreeTableItem = (
    data: Omit<IsiTabelBebas, 'tabel_id' | 'doc_id' | 'urutan'>,
    existingId?: string
  ) => {
    if (!activeDocId) return;
    const currentTables = db.Isi_Tabel_Bebas || [];
    if (existingId) {
      commitDatabase({
        ...db,
        Isi_Tabel_Bebas: currentTables.map((t) =>
          t.tabel_id === existingId ? { ...t, ...data } : t
        ),
      });
    } else {
      const count = currentTables.filter(
        (t) => t.section_id === data.section_id
      ).length;
      const newTable: IsiTabelBebas = {
        tabel_id: createId('ftbl'),
        doc_id: activeDocId,
        urutan: count + 1,
        ...data,
      };
      commitDatabase({
        ...db,
        Isi_Tabel_Bebas: [...currentTables, newTable],
      });
    }
    setContentModal(null);
  };

  const moveItemInSection = <
    T extends { section_id: string; urutan: number }
  >(
    items: T[],
    getId: (t: T) => string,
    targetId: string,
    direction: 'up' | 'down'
  ): T[] => {
    const target = items.find((i) => getId(i) === targetId);
    if (!target) return items;
    const siblings = items
      .filter((i) => i.section_id === target.section_id)
      .sort((a, b) => a.urutan - b.urutan);
    const idx = siblings.findIndex((i) => getId(i) === targetId);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx === -1 || swapIdx < 0 || swapIdx >= siblings.length) return items;
    const swapped = siblings.slice();
    const tmp = swapped[idx];
    swapped[idx] = swapped[swapIdx];
    swapped[swapIdx] = tmp;
    const map = new Map<string, number>();
    swapped.forEach((s, i) => map.set(getId(s), i + 1));
    return items.map((i) =>
      map.has(getId(i)) ? { ...i, urutan: map.get(getId(i))! } : i
    );
  };

  const moveJobdeskItemInSection = (
    items: IsiJobdesk[],
    sections: StrukturBagian[],
    targetId: string,
    direction: 'up' | 'down'
  ): IsiJobdesk[] => {
    const target = items.find((i) => i.item_id === targetId);
    if (!target) return items;
    const sec = sections.find((s) => s.section_id === target.section_id);
    const targetType = resolveJobdeskDisplayType(target, sec);
    const siblings = items
      .filter(
        (i) =>
          i.section_id === target.section_id &&
          resolveJobdeskDisplayType(i, sec) === targetType
      )
      .sort((a, b) => a.urutan - b.urutan);
    const idx = siblings.findIndex((i) => i.item_id === targetId);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx === -1 || swapIdx < 0 || swapIdx >= siblings.length) return items;
    const swapped = siblings.slice();
    const tmp = swapped[idx];
    swapped[idx] = swapped[swapIdx];
    swapped[swapIdx] = tmp;
    const map = new Map<string, number>();
    swapped.forEach((s, i) => map.set(s.item_id, i + 1));
    return items.map((i) =>
      map.has(i.item_id) ? { ...i, urutan: map.get(i.item_id)! } : i
    );
  };

  /* ==================== PUBLISH & AUTO-LOG PEMBARUAN ==================== */
  const handleTogglePublishDocument = (doc: MasterDokumen) => {
    const nextPublished = !isDocumentPublished(doc);
    const today = new Date().toISOString().slice(0, 10);
    commitDatabase({
      ...db,
      Master_Dokumen: db.Master_Dokumen.map((d) =>
        d.doc_id === doc.doc_id
          ? {
              ...d,
              is_published: nextPublished,
              tanggal_revisi: nextPublished ? today : d.tanggal_revisi,
            }
          : d
      ),
    });
  };

  const handleSaveDocLegend = (
    docId: string,
    legend: DocumentColorLegend | undefined
  ) => {
    commitDatabase({
      ...db,
      Master_Dokumen: db.Master_Dokumen.map((d) =>
        d.doc_id === docId
          ? {
              ...d,
              legenda_warna: legend,
            }
          : d
      ),
    });
    setLegendModalDoc(null);
  };

  const handleRecordChangeLog = (payload: {
    versi_revisi: string;
    jenis_perubahan: JenisPerubahan;
    ringkasan_perubahan: string;
    diupdate_oleh: string;
  }) => {
    if (!logModalDoc) return;
    const today = new Date().toISOString().slice(0, 10);
    const newLog = {
      log_id: createId('log'),
      tanggal_update: today,
      doc_id: logModalDoc.doc_id,
      judul_dokumen: logModalDoc.judul_dokumen,
      versi_revisi: payload.versi_revisi,
      jenis_perubahan: payload.jenis_perubahan,
      ringkasan_perubahan: payload.ringkasan_perubahan,
      diupdate_oleh: payload.diupdate_oleh,
    };

    const nextDb: PortalDatabase = {
      ...db,
      Master_Dokumen: db.Master_Dokumen.map((d) =>
        d.doc_id === logModalDoc.doc_id
          ? {
              ...d,
              versi_revisi: payload.versi_revisi,
              tanggal_revisi: today,
              is_published: true,
              status_badge:
                payload.jenis_perubahan === 'Dokumen Baru' ? 'BARU' : 'REVISI',
            }
          : d
      ),
      Log_Perubahan: [newLog, ...db.Log_Perubahan],
    };
    commitDatabase(nextDb);
    setLogModalDoc(null);
  };

  const canViewDrafts = isEditMode || isReviewMode;
  const visibleDocIds = new Set(
    getVisibleDocuments(db.Master_Dokumen, canViewDrafts).map((d) => d.doc_id)
  );

  const rawActiveDoc = activeDocId
    ? db.Master_Dokumen.find((d) => d.doc_id === activeDocId) || null
    : null;
  const activeDoc =
    rawActiveDoc && (canViewDrafts || isDocumentPublished(rawActiveDoc))
      ? rawActiveDoc
      : null;

  const activeDocSections = activeDoc
    ? flattenSectionTree(buildSectionTree(db.Struktur_Bagian, activeDoc.doc_id))
    : [];

  useEffect(() => {
    if (activePage === 'reader' && activeDoc) {
      document.title = `${activeDoc.judul_dokumen} — House of Donatello`;
    } else if (activePage === 'changelog') {
      document.title = 'Riwayat Revisi — House of Donatello';
    } else if (activePage === 'org') {
      document.title = 'Konfigurasi Kategori & Posisi — House of Donatello';
    } else if (activePage === 'sheets') {
      document.title = 'Integrasi Google Sheets — House of Donatello';
    } else if (activePage === 'home' && activeKategori !== 'Semua') {
      document.title = `${activeKategori} — Portal Panduan House of Donatello`;
    } else {
      document.title =
        'Portal Panduan Digital & e-Book Operasional — House of Donatello';
    }
  }, [activePage, activeDoc, activeKategori]);

  return (
    <PortalLinkProvider
      value={{
        documents: db.Master_Dokumen,
        sections: db.Struktur_Bagian,
        currentDocId: activeDoc?.doc_id,
        canViewDrafts,
        onOpenDocLink: (docId, sectionId) => {
          const sameDoc = docId === activeDoc?.doc_id;
          handleOpenDocument(docId, sectionId);
          if (sameDoc) {
            setTimeout(() => {
              if (sectionId) {
                document
                  .getElementById(`section-${sectionId}`)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              } else {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }, 80);
          }
        },
      }}
    >
      <div className="min-h-screen flex flex-col bg-white text-neutral-900">
        <TopHeader
        activePage={activePage}
        onNavigate={(page) => {
          if ((page === 'sheets' || page === 'org') && !isEditMode) {
            setPendingProtectedRoute({
              authMode: 'edit',
              page,
              kategori: 'Semua',
              docId: null,
              requestedProtectedRoute: true,
            });
            setShowPasswordModal(true);
            return;
          }
          navigateToPage(page, {
            kategori: page === 'home' ? 'Semua' : activeKategori,
          });
        }}
        isEditMode={isEditMode}
        isReviewMode={isReviewMode}
        reviewerSession={reviewerSession}
        onRequestEditMode={() => {
          setPendingProtectedRoute(null);
          setShowPasswordModal(true);
        }}
        onExitEditMode={handleExitEditMode}
        onRequestReviewMode={() => {
          setPendingProtectedRoute(null);
          setShowReviewModal(true);
        }}
        onExitReviewMode={handleExitReviewMode}
        isSyncing={isSyncing}
        hasGasConnection={Boolean(gasUrl)}
        syncError={syncError}
      />

      <div className="flex-1">
        {(activePage === 'home' || (activePage === 'reader' && !activeDoc)) && (
          <HomeView
            db={db}
            isEditMode={isEditMode}
            isReviewMode={isReviewMode}
            kategoriFilter={activeKategori}
            onKategoriChange={handleSelectKategori}
            onOpenDocument={(docId, secId, itemId) =>
              handleOpenDocument(docId, secId, itemId)
            }
            onOpenNewDocModal={() => setDocModalState({ open: true })}
            onImportSampleSaSyllabus={handleImportSampleSaSyllabus}
            onOpenOrgConfig={() => navigateToPage('org')}
            onOpenDuplicateModal={(doc) => setDupModalDoc(doc)}
            onDeleteDocument={handleDeleteDocument}
            onOpenChangelog={() => navigateToPage('changelog')}
          />
        )}

        {activePage === 'reader' && activeDoc && (
          <DocumentReader
            doc={activeDoc}
            db={db}
            isEditMode={isEditMode}
            isReviewMode={isReviewMode}
            reviewerSession={reviewerSession}
            onAddReviewComment={handleAddReviewComment}
            onEditReviewComment={handleEditReviewComment}
            onUpdateReviewStatus={handleUpdateReviewStatus}
            onDeleteReviewComment={handleDeleteReviewComment}
            focusSectionId={focusSectionId}
            focusItemId={focusItemId}
            onBack={() =>
              navigateToPage('home', { kategori: activeKategori })
            }
            onNavigateToDocument={(docId, secId, itemId) =>
              handleOpenDocument(docId, secId, itemId)
            }
            onEditDocMeta={(doc) =>
              setDocModalState({ open: true, editingDoc: doc })
            }
            onOpenColorLegend={(doc) => setLegendModalDoc(doc)}
            onDuplicateDoc={(doc) => setDupModalDoc(doc)}
            onTogglePublishDoc={handleTogglePublishDocument}
            onRecordChangeLog={(doc) => setLogModalDoc(doc)}
            onAddRootSection={(docId) =>
              setSectionModalState({ open: true, docId })
            }
            onAddSubSection={(parent) =>
              setSectionModalState({
                open: true,
                docId: parent.doc_id,
                parentSection: parent,
              })
            }
            onEditSection={(sec) =>
              setSectionModalState({
                open: true,
                docId: sec.doc_id,
                editingSection: sec,
              })
            }
            onMoveSection={handleMoveSection}
            onDeleteSection={handleDeleteSection}
            onAddContentItem={openAddContentModal}
            onEditJobdeskItem={(item, sec) =>
              setContentModal({
                kind: 'jobdesk',
                section: sec,
                item,
                displayType: resolveJobdeskDisplayType(item, sec),
              })
            }
            onDeleteJobdeskItem={(itemId) =>
              commitDatabase({
                ...db,
                Isi_Jobdesk: db.Isi_Jobdesk.filter((i) => i.item_id !== itemId),
              })
            }
            onToggleJobdeskUpdated={(itemId) =>
              commitDatabase({
                ...db,
                Isi_Jobdesk: db.Isi_Jobdesk.map((i) =>
                  i.item_id === itemId ? { ...i, is_updated: !i.is_updated } : i
                ),
              })
            }
            onChangeJobdeskColor={(itemId, warna) =>
              commitDatabase({
                ...db,
                Isi_Jobdesk: db.Isi_Jobdesk.map((i) =>
                  i.item_id === itemId ? { ...i, warna } : i
                ),
              })
            }
            onMoveJobdeskItem={(itemId, dir) =>
              commitDatabase({
                ...db,
                Isi_Jobdesk: moveJobdeskItemInSection(
                  db.Isi_Jobdesk,
                  db.Struktur_Bagian,
                  itemId,
                  dir
                ),
              })
            }
            onEditFreeTableItem={(table, sec) =>
              setContentModal({ kind: 'free_table', section: sec, freeTable: table })
            }
            onDeleteFreeTableItem={(tabelId) =>
              commitDatabase({
                ...db,
                Isi_Tabel_Bebas: (db.Isi_Tabel_Bebas || []).filter(
                  (t) => t.tabel_id !== tabelId
                ),
              })
            }
            onToggleFreeTableUpdated={(tabelId) =>
              commitDatabase({
                ...db,
                Isi_Tabel_Bebas: (db.Isi_Tabel_Bebas || []).map((t) =>
                  t.tabel_id === tabelId ? { ...t, is_updated: !t.is_updated } : t
                ),
              })
            }
            onChangeFreeTableRowColor={(tabelId, rowId, warna) =>
              commitDatabase({
                ...db,
                Isi_Tabel_Bebas: (db.Isi_Tabel_Bebas || []).map((t) =>
                  t.tabel_id === tabelId
                    ? {
                        ...t,
                        baris_data: (t.baris_data || []).map((r) =>
                          r.row_id === rowId
                            ? warna
                              ? { ...r, warna }
                              : { row_id: r.row_id, cells: r.cells }
                            : r
                        ),
                      }
                    : t
                ),
              })
            }
            onMoveFreeTableItem={(tabelId, dir) =>
              commitDatabase({
                ...db,
                Isi_Tabel_Bebas: moveItemInSection(
                  db.Isi_Tabel_Bebas || [],
                  (t) => t.tabel_id,
                  tabelId,
                  dir
                ),
              })
            }
            onEditSopStep={(step, sec) =>
              setContentModal({ kind: 'sop', section: sec, step })
            }
            onDeleteSopStep={(stepId) =>
              commitDatabase({
                ...db,
                Isi_SOP: db.Isi_SOP.filter((s) => s.step_id !== stepId),
              })
            }
            onToggleSopUpdated={(stepId) =>
              commitDatabase({
                ...db,
                Isi_SOP: db.Isi_SOP.map((s) =>
                  s.step_id === stepId ? { ...s, is_updated: !s.is_updated } : s
                ),
              })
            }
            onChangeSopColor={(stepId, warna) =>
              commitDatabase({
                ...db,
                Isi_SOP: db.Isi_SOP.map((s) =>
                  s.step_id === stepId ? { ...s, warna } : s
                ),
              })
            }
            onMoveSopStep={(stepId, dir) =>
              commitDatabase({
                ...db,
                Isi_SOP: moveItemInSection(db.Isi_SOP, (s) => s.step_id, stepId, dir),
              })
            }
            onEditFaqItem={(faq, sec) =>
              setContentModal({ kind: 'faq', section: sec, faq })
            }
            onDeleteFaqItem={(faqId) =>
              commitDatabase({
                ...db,
                Isi_Panduan_FAQ: db.Isi_Panduan_FAQ.filter(
                  (f) => f.faq_id !== faqId
                ),
              })
            }
            onToggleFaqUpdated={(faqId) =>
              commitDatabase({
                ...db,
                Isi_Panduan_FAQ: db.Isi_Panduan_FAQ.map((f) =>
                  f.faq_id === faqId ? { ...f, is_updated: !f.is_updated } : f
                ),
              })
            }
            onChangeFaqColor={(faqId, warna) =>
              commitDatabase({
                ...db,
                Isi_Panduan_FAQ: db.Isi_Panduan_FAQ.map((f) =>
                  f.faq_id === faqId ? { ...f, warna } : f
                ),
              })
            }
            onMoveFaqItem={(faqId, dir) =>
              commitDatabase({
                ...db,
                Isi_Panduan_FAQ: moveItemInSection(
                  db.Isi_Panduan_FAQ,
                  (f) => f.faq_id,
                  faqId,
                  dir
                ),
              })
            }
            onEditSilabusItem={(item, sec) =>
              setContentModal({ kind: 'silabus', section: sec, silabus: item })
            }
            onDeleteSilabusItem={(silabusId) =>
              commitDatabase({
                ...db,
                Isi_Silabus: (db.Isi_Silabus || []).filter(
                  (s) => s.silabus_id !== silabusId
                ),
              })
            }
            onToggleSilabusUpdated={(silabusId) =>
              commitDatabase({
                ...db,
                Isi_Silabus: (db.Isi_Silabus || []).map((s) =>
                  s.silabus_id === silabusId ? { ...s, is_updated: !s.is_updated } : s
                ),
              })
            }
            onChangeSilabusColor={(silabusId, warna) =>
              commitDatabase({
                ...db,
                Isi_Silabus: (db.Isi_Silabus || []).map((s) =>
                  s.silabus_id === silabusId ? { ...s, warna } : s
                ),
              })
            }
            onMoveSilabusItem={(silabusId, dir) =>
              commitDatabase({
                ...db,
                Isi_Silabus: moveItemInSection(
                  db.Isi_Silabus || [],
                  (s) => s.silabus_id,
                  silabusId,
                  dir
                ),
              })
            }
            onEditRolePlayItem={(item, sec) =>
              setContentModal({ kind: 'roleplay', section: sec, roleplay: item })
            }
            onDeleteRolePlayItem={(roleplayId) =>
              commitDatabase({
                ...db,
                Isi_RolePlay: (db.Isi_RolePlay || []).filter(
                  (rp) => rp.roleplay_id !== roleplayId
                ),
              })
            }
            onToggleRolePlayUpdated={(roleplayId) =>
              commitDatabase({
                ...db,
                Isi_RolePlay: (db.Isi_RolePlay || []).map((rp) =>
                  rp.roleplay_id === roleplayId
                    ? { ...rp, is_updated: !rp.is_updated }
                    : rp
                ),
              })
            }
            onChangeRolePlayColor={(roleplayId, warna) =>
              commitDatabase({
                ...db,
                Isi_RolePlay: (db.Isi_RolePlay || []).map((rp) =>
                  rp.roleplay_id === roleplayId ? { ...rp, warna } : rp
                ),
              })
            }
            onMoveRolePlayItem={(roleplayId, dir) =>
              commitDatabase({
                ...db,
                Isi_RolePlay: moveItemInSection(
                  db.Isi_RolePlay || [],
                  (rp) => rp.roleplay_id,
                  roleplayId,
                  dir
                ),
              })
            }
          />
        )}

        {activePage === 'changelog' && (
          <ChangelogView
            logs={db.Log_Perubahan}
            activeDocIds={visibleDocIds}
            onOpenDocument={(docId) => handleOpenDocument(docId)}
          />
        )}

        {activePage === 'org' && isEditMode && (
          <OrgConfigView
            orgConfig={db.Konfigurasi_Organisasi || DEFAULT_ORGANISASI}
            kategoriConfig={db.Konfigurasi_Kategori || DEFAULT_KATEGORI}
            onUpdateOrgConfig={handleUpdateOrgConfig}
            onUpdateKategoriConfig={handleUpdateKategoriConfig}
            onResetDefault={() =>
              commitDatabase({
                ...db,
                Konfigurasi_Organisasi: structuredClone(DEFAULT_ORGANISASI),
              })
            }
            onResetKategoriDefault={() =>
              commitDatabase({
                ...db,
                Konfigurasi_Kategori: structuredClone(DEFAULT_KATEGORI),
              })
            }
            onBack={() => navigateToPage('home', { kategori: activeKategori })}
          />
        )}

        {activePage === 'sheets' && isEditMode && (
          <SheetsSetupView
            gasUrl={gasUrl}
            globalEnvGasUrl={globalEnvGasUrl}
            hasLocalOverride={Boolean(localGasUrl)}
            isEditMode={isEditMode}
            isSyncing={isSyncing}
            onSaveGasUrl={(url) => {
              const clean = url.trim();
              saveGasUrl(clean);
              setLocalGasUrl(clean);
            }}
            onResetToGlobalUrl={() => {
              saveGasUrl('');
              setLocalGasUrl('');
            }}
            onTestConnection={async (url) => {
              if (!url) {
                return { ok: false, message: 'Masukkan URL Web App terlebih dahulu.' };
              }
              try {
                const info = await pingGas(url);
                return {
                  ok: true,
                  message: `Terhubung ke Spreadsheet "${info.spreadsheetName}".`,
                };
              } catch (err) {
                return {
                  ok: false,
                  message:
                    err instanceof Error ? err.message : 'Koneksi gagal.',
                };
              }
            }}
            onLoadFromSheets={async () => {
              try {
                const remote = await fetchFromGas(gasUrl);
                setDb(remote);
                saveLocalDatabase(remote);
                return {
                  ok: true,
                  message: `Berhasil memuat ${remote.Master_Dokumen.length} dokumen dari Google Sheets.`,
                };
              } catch (err) {
                return {
                  ok: false,
                  message:
                    err instanceof Error ? err.message : 'Gagal menarik data.',
                };
              }
            }}
            onSyncNowToSheets={async () => {
              if (!gasUrl || !editPassword) {
                return {
                  ok: false,
                  message: 'Pastikan URL terisi dan Mode Edit aktif.',
                };
              }
              try {
                setIsSyncing(true);
                await syncDatabaseToGas(gasUrl, editPassword, db);
                return {
                  ok: true,
                  message: 'Seluruh 12 tab data berhasil dikirim ke Google Sheets.',
                };
              } catch (err) {
                return {
                  ok: false,
                  message:
                    err instanceof Error ? err.message : 'Sinkronisasi gagal.',
                };
              } finally {
                setIsSyncing(false);
              }
            }}
            onClearLocalData={() => {
              const fresh = resetLocalDatabase();
              setDb(fresh);
            }}
          />
        )}
      </div>

      {/* Quiet Minimalist Footer */}
      <footer className="border-t border-neutral-200 bg-white mt-16 no-print">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-neutral-500">
          <span>
            PT Sinar Bintang Buana — Portal Panduan Operasional
          </span>
          <span>
            {gasUrl ? 'Terhubung ke Google Sheets' : 'Penyimpanan Lokal Browser'}
          </span>
        </div>
      </footer>

      {/* Modals */}
      {showPasswordModal && (
        <PasswordModal
          hasGasConnection={Boolean(gasUrl)}
          onVerify={handleVerifyPassword}
          onClose={() => {
            setShowPasswordModal(false);
            if (pendingProtectedRoute) {
              setPendingProtectedRoute(null);
              syncBrowserUrl(
                {
                  authMode: isReviewMode ? 'review' : 'lihat',
                  page: activePage,
                  kategori: activeKategori,
                  docId: activePage === 'reader' ? activeDocId : null,
                  focusSectionId,
                  focusItemId,
                },
                'replace'
              );
            }
          }}
        />
      )}

      {showReviewModal && (
        <ReviewPasswordModal
          hasGasConnection={Boolean(gasUrl)}
          orgConfig={db.Konfigurasi_Organisasi || DEFAULT_ORGANISASI}
          onVerify={handleVerifyReviewPassword}
          onClose={() => {
            setShowReviewModal(false);
            if (pendingProtectedRoute) {
              setPendingProtectedRoute(null);
              syncBrowserUrl(
                {
                  authMode: isEditMode ? 'edit' : 'lihat',
                  page: activePage,
                  kategori: activeKategori,
                  docId: activePage === 'reader' ? activeDocId : null,
                  focusSectionId,
                  focusItemId,
                },
                'replace'
              );
            }
          }}
        />
      )}

      {docModalState.open && (
        <DocumentFormModal
          initialDoc={docModalState.editingDoc}
          orgConfig={db.Konfigurasi_Organisasi || DEFAULT_ORGANISASI}
          kategoriConfig={db.Konfigurasi_Kategori || DEFAULT_KATEGORI}
          onSave={handleSaveDocument}
          onClose={() => setDocModalState({ open: false })}
        />
      )}

      {dupModalDoc && (
        <DuplicateDocModal
          sourceDoc={dupModalDoc}
          orgConfig={db.Konfigurasi_Organisasi || DEFAULT_ORGANISASI}
          onDuplicate={handleDuplicateDocument}
          onClose={() => setDupModalDoc(null)}
        />
      )}

      {sectionModalState?.open && (
        <SectionFormModal
          initialSection={sectionModalState.editingSection}
          parentSection={sectionModalState.parentSection}
          onSave={handleSaveSection}
          onClose={() => setSectionModalState(null)}
        />
      )}

      {contentModal && (
        <ContentItemModal
          context={contentModal}
          availableSections={activeDocSections}
          docLegend={activeDoc?.legenda_warna}
          onSaveJobdesk={handleSaveJobdeskItem}
          onSaveFreeTable={handleSaveFreeTableItem}
          onSaveSop={handleSaveSopStep}
          onSaveFaq={handleSaveFaqItem}
          onSaveSilabus={handleSaveSilabusItem}
          onSaveRolePlay={handleSaveRolePlayItem}
          onClose={() => setContentModal(null)}
        />
      )}

      {legendModalDoc && (
        <DocumentColorLegendModal
          doc={legendModalDoc}
          onSaveLegend={(legend) =>
            handleSaveDocLegend(legendModalDoc.doc_id, legend)
          }
          onClose={() => setLegendModalDoc(null)}
        />
      )}

      {logModalDoc && (
        <LogChangeModal
          doc={logModalDoc}
          onSaveLog={handleRecordChangeLog}
          onClose={() => setLogModalDoc(null)}
        />
      )}

      {confirmDelete && (
        <ConfirmDeleteModal
          title={confirmDelete.title}
          message={confirmDelete.message}
          onConfirm={confirmDelete.onConfirm}
          onClose={() => setConfirmDelete(null)}
        />
      )}
      </div>
    </PortalLinkProvider>
  );
}

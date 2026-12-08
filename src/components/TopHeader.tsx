import {
  Accessibility,
  Building2,
  Database,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Sun,
  Unlock,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAccessibility } from '../context/AccessibilityContext';
import type { ReviewerSession } from '../types/portal';
import { AccessibilityDrawer } from './AccessibilityDrawer';

export type ActivePage = 'home' | 'reader' | 'changelog' | 'sheets' | 'org';

interface TopHeaderProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  isEditMode: boolean;
  isReviewMode: boolean;
  reviewerSession: ReviewerSession | null;
  onRequestEditMode: () => void;
  onExitEditMode: () => void;
  onRequestReviewMode: () => void;
  onExitReviewMode: () => void;
  isSyncing: boolean;
  hasGasConnection: boolean;
  syncError: string | null;
}

export function TopHeader({
  activePage,
  onNavigate,
  isEditMode,
  isReviewMode,
  reviewerSession,
  onRequestEditMode,
  onExitEditMode,
  onRequestReviewMode,
  onExitReviewMode,
  isSyncing,
  hasGasConnection,
  syncError,
}: TopHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [a11yDrawerOpen, setA11yDrawerOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const { theme, setTheme, activeCount, ttsStatus, clickToRead } =
    useAccessibility();

  const navItems: Array<{ id: ActivePage; label: string }> = [
    { id: 'home', label: 'Beranda' },
    { id: 'changelog', label: 'Riwayat Revisi' },
  ];

  const handleNav = (page: ActivePage) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  const hasA11yHighlight =
    activeCount > 0 || ttsStatus !== 'idle' || clickToRead;

  return (
    <div className="sticky top-0 z-40 no-print" data-no-tts="true">
      <header className="bg-white/95 dark:bg-neutral-950/95 backdrop-blur border-b border-neutral-200 dark:border-neutral-800 transition-colors">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Brand Logo + Wordmark (logo-only on <640px) */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            aria-label="House of Donatello — Beranda"
            className="inline-flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-neutral-900 dark:text-neutral-100 whitespace-nowrap shrink-0 hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors cursor-pointer"
          >
            {!logoError ? (
              <img
                src="/logo-donatello.png"
                alt="Logo House of Donatello"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0"
              />
            ) : (
              <span
                aria-hidden="true"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#EA580C] text-white font-bold text-sm flex items-center justify-center shrink-0"
              >
                D
              </span>
            )}
            <span className="hidden sm:inline">House of Donatello</span>
          </button>

          {/* Zone 2: Single-line Navigation Links */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-500 dark:text-neutral-400"
          >
            {navItems.map((item) => {
              const isActive =
                activePage === item.id ||
                (item.id === 'home' && activePage === 'reader');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-neutral-900 dark:text-neutral-100 border-[#EA580C] dark:border-[#FB923C] font-semibold'
                      : 'border-transparent hover:text-neutral-900 dark:hover:text-neutral-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Light|Dark Switch + Accessibility Menu + Review/Edit Icons */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Light | Dark Segmented Toggle */}
            <div
              role="group"
              aria-label="Mode tampilan Light atau Dark"
              className="inline-flex items-center p-0.5 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shrink-0"
            >
              <button
                type="button"
                onClick={() => setTheme('light')}
                aria-pressed={theme === 'light'}
                aria-label="Light Mode"
                title="Light Mode"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  theme === 'light'
                    ? 'bg-white text-[#EA580C] shadow-xs font-semibold'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden lg:inline">Light</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                aria-pressed={theme === 'dark'}
                aria-label="Dark Mode"
                title="Dark Mode"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-neutral-800 text-[#FB923C] shadow-xs font-semibold'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden lg:inline">Dark</span>
              </button>
            </div>

            {/* Menu Aksesibilitas Button */}
            <button
              type="button"
              onClick={() => setA11yDrawerOpen(true)}
              aria-label="Buka Menu Aksesibilitas"
              aria-expanded={a11yDrawerOpen}
              title="Menu Aksesibilitas"
              className={`relative inline-flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                hasA11yHighlight
                  ? 'bg-[#FFF7ED] dark:bg-orange-950/60 border-[#FED7AA] dark:border-orange-800 text-[#C2410C] dark:text-[#FB923C]'
                  : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800'
              }`}
            >
              <Accessibility className="w-4 h-4" aria-hidden="true" />
              <span className="hidden xl:inline">Aksesibilitas</span>
              {activeCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-[#EA580C] dark:bg-[#FB923C] shrink-0" />
              )}
            </button>

            {isEditMode ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleNav('org')}
                  aria-label="Konfigurasi Kategori & Struktur"
                  title="Konfigurasi Kategori & Struktur"
                  aria-pressed={activePage === 'org'}
                  className={`p-2 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                    activePage === 'org'
                      ? 'bg-[#FFF7ED] dark:bg-orange-950/60 border-[#FED7AA] dark:border-orange-800 text-[#EA580C] dark:text-[#FB923C]'
                      : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('sheets')}
                  aria-label="Integrasi Google Sheets"
                  title="Integrasi Google Sheets"
                  aria-pressed={activePage === 'sheets'}
                  className={`p-2 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                    activePage === 'sheets'
                      ? 'bg-[#FFF7ED] dark:bg-orange-950/60 border-[#FED7AA] dark:border-orange-800 text-[#EA580C] dark:text-[#FB923C]'
                      : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Database className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onExitEditMode}
                  aria-label="Keluar Mode Edit"
                  title="Mode Edit Aktif (Klik untuk keluar)"
                  className="p-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white transition-colors cursor-pointer shrink-0"
                >
                  <Unlock className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={isReviewMode ? onExitReviewMode : onRequestReviewMode}
                  aria-label={isReviewMode ? 'Keluar Mode Review' : 'Masuk Mode Review'}
                  title={
                    isReviewMode
                      ? 'Mode Review Aktif (Klik untuk keluar)'
                      : 'Mode Review'
                  }
                  className={`p-2 rounded-lg transition-colors cursor-pointer shrink-0 ${
                    isReviewMode
                      ? 'bg-[#EA580C] hover:bg-[#C2410C] text-white'
                      : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onRequestEditMode}
                  aria-label="Masuk Mode Edit"
                  title="Mode Edit"
                  className="p-2 rounded-lg text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-1.5 rounded-lg text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Navigasi seluler"
            className="md:hidden border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-4 py-3 flex flex-col gap-1"
          >
            {navItems.map((item) => {
              const isActive =
                activePage === item.id ||
                (item.id === 'home' && activePage === 'reader');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                    isActive
                      ? 'bg-[#FFF7ED] dark:bg-orange-950/60 text-[#C2410C] dark:text-[#FB923C] font-semibold'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            {isEditMode && (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('org')}
                  className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 cursor-pointer ${
                    activePage === 'org'
                      ? 'bg-[#FFF7ED] dark:bg-orange-950/60 text-[#C2410C] dark:text-[#FB923C] font-semibold'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                  <span>Konfigurasi Kategori &amp; Struktur</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('sheets')}
                  className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 cursor-pointer ${
                    activePage === 'sheets'
                      ? 'bg-[#FFF7ED] dark:bg-orange-950/60 text-[#C2410C] dark:text-[#FB923C] font-semibold'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Database className="w-4 h-4" aria-hidden="true" />
                  <span>Integrasi Sheets</span>
                </button>
              </>
            )}
          </nav>
        )}
      </header>

      {/* Thin Edit Mode Active Banner */}
      {isEditMode && (
        <div
          role="status"
          className="bg-neutral-900 dark:bg-neutral-900 text-neutral-100 border-b border-neutral-800 px-4 sm:px-6 lg:px-10 py-1.5"
        >
          <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-2 text-[11px] sm:text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-semibold text-[#FB923C] whitespace-nowrap shrink-0">
                Mode Edit Aktif
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-neutral-500">
                —
              </span>
              <span className="hidden sm:inline truncate">
                {isSyncing
                  ? 'Menyimpan perubahan ke Spreadsheet...'
                  : hasGasConnection
                    ? 'Perubahan otomatis tersimpan ke Spreadsheet'
                    : 'Perubahan tersimpan lokal (klik ikon database di kanan atas untuk koneksi Google Sheets)'}
              </span>
              {syncError && (
                <span className="text-red-300 font-medium truncate">
                  ({syncError})
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleNav('org')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-100 font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Building2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#FB923C]" aria-hidden="true" />
                <span className="hidden sm:inline">Konfigurasi</span>
              </button>
              <button
                type="button"
                onClick={() => handleNav('sheets')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-100 font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Database className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#FB923C]" aria-hidden="true" />
                <span className="hidden sm:inline">Integrasi Sheets</span>
              </button>
              <button
                type="button"
                onClick={onExitEditMode}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-100 font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <LogOut className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                <span>Keluar Mode Edit</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Thin Review Mode Active Banner */}
      {!isEditMode && isReviewMode && reviewerSession && (
        <div
          role="status"
          className="bg-[#FFF7ED] dark:bg-orange-950/60 text-neutral-900 dark:text-neutral-100 border-b border-[#FED7AA] dark:border-orange-800/70 px-4 sm:px-6 lg:px-10 py-1.5"
        >
          <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-2 text-[11px] sm:text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              <MessageSquare className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C] shrink-0" aria-hidden="true" />
              <span className="font-semibold text-[#C2410C] dark:text-[#FB923C] whitespace-nowrap shrink-0">
                Mode Review Aktif
              </span>
              <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-500">
                —
              </span>
              <span className="font-medium text-neutral-900 dark:text-neutral-100 truncate">
                {reviewerSession.nama}
                {reviewerSession.jabatan ? ` (${reviewerSession.jabatan})` : ''}
              </span>
              <span className="hidden md:inline text-neutral-600 dark:text-neutral-300 truncate">
                · {isSyncing ? 'Mengirim komentar ke Sheets...' : 'Buka panduan untuk memberi komentar per poin atau usulan keseluruhan'}
              </span>
              {syncError && (
                <span className="text-red-700 dark:text-red-400 font-medium truncate">
                  ({syncError})
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onExitReviewMode}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white dark:bg-neutral-900 border border-[#FED7AA] dark:border-orange-800 hover:bg-[#FFEDD5] dark:hover:bg-orange-950 text-[#C2410C] dark:text-[#FB923C] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <LogOut className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
              <span>Keluar Mode Review</span>
            </button>
          </div>
        </div>
      )}

      <AccessibilityDrawer
        open={a11yDrawerOpen}
        onClose={() => setA11yDrawerOpen(false)}
      />
    </div>
  );
}

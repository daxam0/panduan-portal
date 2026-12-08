import { ArrowRight, History, MoveHorizontal, Search } from 'lucide-react';
import { useState } from 'react';
import type { JenisPerubahan, LogPerubahan } from '../types/portal';
import { formatTanggalDisplay } from '../utils/portalLogic';

interface ChangelogViewProps {
  logs: LogPerubahan[];
  activeDocIds: Set<string>;
  onOpenDocument: (docId: string) => void;
}

export function ChangelogView({
  logs,
  activeDocIds,
  onOpenDocument,
}: ChangelogViewProps) {
  const [query, setQuery] = useState('');
  const [jenisFilter, setJenisFilter] = useState<'Semua' | JenisPerubahan>('Semua');

  const sorted = logs
    .filter((log) => activeDocIds.has(log.doc_id))
    .slice()
    .sort((a, b) => b.tanggal_update.localeCompare(a.tanggal_update))
    .filter((log) => {
      const matchJenis =
        jenisFilter === 'Semua' || log.jenis_perubahan === jenisFilter;
      const q = query.trim().toLowerCase();
      const matchQ =
        !q ||
        `${log.judul_dokumen} ${log.ringkasan_perubahan} ${log.diupdate_oleh} ${log.versi_revisi}`
          .toLowerCase()
          .includes(q);
      return matchJenis && matchQ;
    });

  return (
    <main className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 space-y-6">
      <div className="space-y-2 border-b border-neutral-200 dark:border-neutral-800 pb-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#EA580C] dark:text-[#FB923C]">
          <History className="w-4 h-4" aria-hidden="true" />
          <span>Audit Trail &amp; Revisi SOP</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 text-balance">
          Riwayat Pembaruan Dokumen (Log Perubahan)
        </h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-300 max-w-3xl">
          Seluruh catatan pembaruan aturan toko, struktur bab, dan penerbitan e-Book baru yang disinkronkan dari tab Log_Perubahan.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md flex items-center">
          <Search
            className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari ringkasan perubahan atau nama dokumen..."
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C] dark:focus:border-[#FB923C]"
          />
        </div>
        <select
          aria-label="Filter jenis perubahan"
          value={jenisFilter}
          onChange={(e) => setJenisFilter(e.target.value as 'Semua' | JenisPerubahan)}
          className="px-3 py-2 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg text-xs font-medium text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C] dark:focus:border-[#FB923C]"
        >
          <option value="Semua">Semua Jenis Perubahan</option>
          <option value="Dokumen Baru">Dokumen Baru</option>
          <option value="Revisi Aturan">Revisi Aturan</option>
          <option value="Penambahan Poin">Penambahan Poin</option>
          <option value="Perubahan Struktur">Perubahan Struktur</option>
        </select>
      </div>

      {/* Table */}
      <div>
        <div
          className="lg:hidden flex items-center justify-end gap-1.5 text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1.5 no-print"
          aria-hidden="true"
        >
          <MoveHorizontal className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
          <span>Geser tabel ke samping &rarr;</span>
        </div>
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-x-auto">
          <table className="w-full min-w-[920px] text-left border-collapse text-sm">
            <thead>
              <tr className="bg-neutral-50 dark:bg-neutral-800/80 border-b border-neutral-200 dark:border-neutral-700 divide-x divide-neutral-200/80 dark:divide-neutral-700/80 text-xs font-semibold uppercase tracking-wide text-neutral-600 dark:text-neutral-300">
                <th className="px-4 py-3 w-32 min-w-[115px]">Tanggal</th>
                <th className="px-4 py-3 w-24 min-w-[84px]">Versi</th>
                <th className="px-4 py-3 w-40 min-w-[140px]">Jenis</th>
                <th className="px-4 py-3 w-64 min-w-[220px]">Dokumen</th>
                <th className="px-4 py-3 min-w-[240px]">Ringkasan Perubahan</th>
                <th className="px-4 py-3 w-44 min-w-[150px]">Diupdate Oleh</th>
                <th className="px-4 py-3 w-28 min-w-[96px] text-right">Buka</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                    Tidak ada catatan perubahan yang sesuai.
                  </td>
                </tr>
              ) : (
                sorted.map((log) => (
                  <tr
                    key={log.log_id}
                    className="divide-x divide-neutral-200/80 dark:divide-neutral-800 hover:bg-neutral-50/70 dark:hover:bg-neutral-800/50"
                  >
                    <td className="px-4 py-3.5 align-top font-mono text-xs tabular-nums text-neutral-600 dark:text-neutral-400 whitespace-nowrap">
                      {formatTanggalDisplay(log.tanggal_update)}
                    </td>
                    <td className="px-4 py-3.5 align-top font-mono text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      {log.versi_revisi}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs font-semibold text-[#EA580C] dark:text-[#FB923C]">
                      {log.jenis_perubahan}
                    </td>
                    <td className="px-4 py-3.5 align-top font-medium text-neutral-900 dark:text-neutral-100">
                      {log.judul_dokumen}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {log.ringkasan_perubahan}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-neutral-600 dark:text-neutral-400">
                      {log.diupdate_oleh}
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      <button
                        type="button"
                        onClick={() => onOpenDocument(log.doc_id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] dark:text-[#FB923C] hover:text-[#C2410C] dark:hover:text-[#FDBA74] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Lihat</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}

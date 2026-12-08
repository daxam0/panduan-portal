export const APPS_SCRIPT_CODE = `/**
 * Google Apps Script REST API — Portal Panduan Digital & e-Book Operasional
 * PT Sinar Bintang Buana - House of Donatello
 *
 * PANDUAN KONFIGURASI:
 * 1. Buat atau buka Google Spreadsheet dengan 13 tab:
 *    Master_Dokumen, Struktur_Bagian, Isi_Jobdesk, Isi_Tabel_Bebas, Isi_SOP, Isi_Panduan_FAQ,
 *    Isi_Silabus, Isi_RolePlay, Log_Perubahan, Konfigurasi_Organisasi,
 *    Konfigurasi_Kategori, Komentar_Review, Bank_Soal_AI
 * 2. Buka Extensions -> Apps Script, tempel kode ini ke Code.gs.
 * 3. Jalankan fungsi setupInitialSheets() sekali untuk membuat tab baru & memperbarui header kolom otomatis.
 * 4. Buka Project Settings (ikon roda gigi) -> Script Properties -> Add script property:
 *    - Property: ADMIN_PASSWORD   | Value: <password_mode_edit_admin>
 *    - Property: REVIEW_PASSWORD  | Value: <password_mode_review_peninjau>
 * 5. Klik Deploy -> New deployment (atau Manage deployments -> New version) -> Web app:
 *    Execute as: Me
 *    Who has access: Anyone
 * 6. Salin Web App URL dan tempel di menu "Integrasi Sheets" pada aplikasi web.
 */

var SHEET_SCHEMAS = {
  Master_Dokumen: [
    'doc_id', 'tipe_template', 'kategori_menu', 'judul_dokumen', 'kode_dokumen',
    'jabatan_terkait', 'divisi', 'versi_revisi', 'tanggal_revisi', 'tanggal_berlaku',
    'dibuat_oleh', 'disetujui_oleh', 'status_badge', 'catatan_pembuka', 'alur_singkat',
    'pdf_url', 'bagian', 'is_published', 'legenda_warna_json'
  ],
  Struktur_Bagian: [
    'section_id', 'doc_id', 'parent_section_id', 'kode_label', 'judul_bagian',
    'tipe_tampilan', 'urutan', 'deskripsi_bab'
  ],
  Isi_Jobdesk: [
    'item_id', 'doc_id', 'section_id', 'urutan', 'label_kiri', 'uraian_konten', 'is_updated', 'tipe_butir', 'warna'
  ],
  Isi_Tabel_Bebas: [
    'tabel_id', 'doc_id', 'section_id', 'urutan', 'judul_tabel',
    'kolom_headers_json', 'baris_data_json', 'is_updated'
  ],
  Isi_SOP: [
    'step_id', 'doc_id', 'section_id', 'urutan', 'tugas_intisari', 'uraian_tugas',
    'output_standar_hasil', 'periode_situasi', 'pic', 'is_updated', 'warna'
  ],
  Isi_Panduan_FAQ: [
    'faq_id', 'doc_id', 'section_id', 'sifat', 'urutan', 'kondisi_pertanyaan',
    'standar_jawaban_tindakan', 'catatan_pengecualian', 'is_updated', 'warna'
  ],
  Isi_Silabus: [
    'silabus_id', 'doc_id', 'section_id', 'urutan', 'bulan', 'minggu',
    'kegiatan_utama', 'sub_kegiatan_utama', 'kegiatan_operasional', 'durasi',
    'indikator_capaian', 'catatan_penyesuaian', 'is_updated', 'warna'
  ],
  Isi_RolePlay: [
    'roleplay_id', 'doc_id', 'section_id', 'urutan', 'skenario_tahap',
    'label_peran_a', 'aksi_peran_a', 'label_peran_b', 'aksi_peran_b',
    'catatan_evaluasi', 'is_updated', 'warna'
  ],
  Log_Perubahan: [
    'log_id', 'tanggal_update', 'doc_id', 'judul_dokumen', 'versi_revisi',
    'jenis_perubahan', 'ringkasan_perubahan', 'diupdate_oleh'
  ],
  Konfigurasi_Organisasi: [
    'org_id', 'bagian', 'divisi', 'jabatan', 'urutan'
  ],
  Konfigurasi_Kategori: [
    'kategori_id', 'nama_kategori', 'default_template', 'urutan'
  ],
  Komentar_Review: [
    'review_id', 'doc_id', 'section_id', 'target_item_id', 'target_source_type',
    'jenis_masukan', 'target_label', 'isi_komentar', 'nama_reviewer',
    'jabatan_reviewer', 'tanggal_komentar', 'status_review', 'catatan_admin'
  ],
  Bank_Soal_AI: [
    'soal_id', 'pertanyaan', 'kategori_topik', 'jabatan_target', 'is_aktif', 'urutan'
  ]
};

function setupInitialSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEET_SCHEMAS).forEach(function (sheetName) {
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) sheet = ss.insertSheet(sheetName);
    var headers = SHEET_SCHEMAS[sheetName];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  });
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function parseSheetRecords(sheet, headers, sheetName) {
  if (!sheet) return [];
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  var records = [];
  values.forEach(function (row, rowIdx) {
    var colA = String(row[0] || '').trim();
    var colB = String(row[1] || '').trim();
    var isBankSoal = sheetName === 'Bank_Soal_AI';
    if (!colA && !(isBankSoal && colB)) return;

    var obj = {};
    headers.forEach(function (key, idx) {
      var val = row[idx];
      if (key === 'urutan') obj[key] = Number(val) || (isBankSoal ? rowIdx + 1 : 0);
      else if (key === 'is_updated') obj[key] = val === true || String(val).toUpperCase() === 'TRUE';
      else if (key === 'is_published' || key === 'is_aktif') {
        if (val === '' || val === undefined || val === null) obj[key] = true;
        else obj[key] = val === true || String(val).trim().toUpperCase() !== 'FALSE';
      }
      else if (val instanceof Date) obj[key] = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      else obj[key] = val === undefined || val === null ? '' : String(val);
    });
    if (isBankSoal && !obj.soal_id) {
      obj.soal_id = 'bs-sheet-' + (rowIdx + 2);
    }
    records.push(obj);
  });
  return records;
}

function writeSheetRecords(ss, sheetName, records) {
  var headers = SHEET_SCHEMAS[sheetName];
  if (!headers) return;
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) sheet = ss.insertSheet(sheetName);
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  sheet.setFrozenRows(1);
  if (!records || records.length === 0) return;

  var rows = records.map(function (rec) {
    return headers.map(function (key) {
      var val = rec[key];
      if (key === 'legenda_warna_json') {
        if (rec.legenda_warna && typeof rec.legenda_warna === 'object') {
          return Object.keys(rec.legenda_warna).length > 0 ? JSON.stringify(rec.legenda_warna) : '';
        }
        return val !== undefined && val !== null && val !== '' ? String(val) : '';
      }
      if (key === 'kolom_headers_json') {
        if (Array.isArray(rec.kolom_headers)) return JSON.stringify(rec.kolom_headers);
        return val !== undefined && val !== null && val !== '' ? String(val) : '[]';
      }
      if (key === 'baris_data_json') {
        if (Array.isArray(rec.baris_data)) return JSON.stringify(rec.baris_data);
        return val !== undefined && val !== null && val !== '' ? String(val) : '[]';
      }
      if (key === 'is_updated') return Boolean(val) ? 'TRUE' : 'FALSE';
      if (key === 'is_published' || key === 'is_aktif') return val === false ? 'FALSE' : 'TRUE';
      if (key === 'urutan') return Number(val) || 0;
      return val === undefined || val === null ? '' : val;
    });
  });
  sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
}

function verifyAdminPassword(providedPassword) {
  var stored = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  if (!stored) {
    return { ok: false, message: 'ADMIN_PASSWORD belum diatur pada Script Properties.' };
  }
  if (String(providedPassword || '') !== String(stored)) {
    return { ok: false, message: 'Password Mode Edit tidak valid.' };
  }
  return { ok: true };
}

function verifyReviewPassword(providedPassword) {
  var stored = PropertiesService.getScriptProperties().getProperty('REVIEW_PASSWORD');
  if (!stored) {
    return { ok: false, message: 'REVIEW_PASSWORD belum diatur pada Script Properties.' };
  }
  if (String(providedPassword || '') !== String(stored)) {
    return { ok: false, message: 'Password Mode Review tidak valid.' };
  }
  return { ok: true };
}

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || 'getAll';
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (action === 'ping') {
      return jsonResponse({ ok: true, spreadsheetName: ss.getName(), tabs: Object.keys(SHEET_SCHEMAS) });
    }
    var data = {};
    Object.keys(SHEET_SCHEMAS).forEach(function (sheetName) {
      data[sheetName] = parseSheetRecords(ss.getSheetByName(sheetName), SHEET_SCHEMAS[sheetName], sheetName);
    });
    return jsonResponse({ ok: true, data: data });
  } catch (err) {
    return jsonResponse({ ok: false, message: err.toString() });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || '{}';
    var body = JSON.parse(raw);

    if (body.action === 'verifyReviewPassword') {
      return jsonResponse(verifyReviewPassword(body.password));
    }

    if (body.action === 'upsertReviewComment' && body.comment) {
      var isAdmin = verifyAdminPassword(body.password).ok;
      var isReviewer = !isAdmin && verifyReviewPassword(body.password).ok;
      if (!isAdmin && !isReviewer) {
        return jsonResponse({ ok: false, message: 'Password Mode Review atau Mode Edit tidak valid.' });
      }

      var ssReview = SpreadsheetApp.getActiveSpreadsheet();
      var reviewLock = LockService.getScriptLock();
      reviewLock.waitLock(15000);
      try {
        var headers = SHEET_SCHEMAS.Komentar_Review;
        var sheet = ssReview.getSheetByName('Komentar_Review');
        if (!sheet) {
          sheet = ssReview.insertSheet('Komentar_Review');
          sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
          sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
          sheet.setFrozenRows(1);
        }
        var existing = parseSheetRecords(sheet, headers, 'Komentar_Review');
        var incoming = body.comment;
        var foundIdx = -1;
        for (var i = 0; i < existing.length; i++) {
          if (existing[i].review_id === incoming.review_id) {
            foundIdx = i;
            break;
          }
        }
        if (foundIdx === -1) {
          var nextNew = Object.assign({}, incoming);
          if (!isAdmin) {
            nextNew.status_review = 'Terbuka';
            nextNew.catatan_admin = '';
          }
          existing.push(nextNew);
        } else {
          var prev = existing[foundIdx];
          var prevStatus = prev.status_review ? String(prev.status_review).trim() : 'Terbuka';
          if (!isAdmin && prevStatus !== 'Terbuka') {
            return jsonResponse({
              ok: false,
              message: 'Komentar tidak dapat diedit karena status sudah diubah Admin (' + prevStatus + ').'
            });
          }
          existing[foundIdx] = isAdmin
            ? incoming
            : Object.assign({}, prev, {
                isi_komentar: incoming.isi_komentar,
                status_review: prev.status_review,
                catatan_admin: prev.catatan_admin
              });
        }
        writeSheetRecords(ssReview, 'Komentar_Review', existing);
      } finally {
        reviewLock.releaseLock();
      }
      return jsonResponse({ ok: true, message: 'Komentar review tersimpan.' });
    }

    var authCheck = verifyAdminPassword(body.password);
    if (!authCheck.ok) return jsonResponse(authCheck);
    if (body.action === 'verifyPassword') return jsonResponse({ ok: true });

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (body.action === 'syncDatabase' && body.data) {
      var lock = LockService.getScriptLock();
      lock.waitLock(15000);
      try {
        Object.keys(SHEET_SCHEMAS).forEach(function (sheetName) {
          if (Array.isArray(body.data[sheetName])) {
            writeSheetRecords(ss, sheetName, body.data[sheetName]);
          }
        });
      } finally {
        lock.releaseLock();
      }
      return jsonResponse({ ok: true, message: 'Sinkronisasi berhasil.' });
    }
    return jsonResponse({ ok: false, message: 'Aksi tidak dikenali.' });
  } catch (err) {
    return jsonResponse({ ok: false, message: err.toString() });
  }
}`;

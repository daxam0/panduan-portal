/**
 * Google Apps Script REST API — Portal Panduan Digital & e-Book Operasional
 * PT Sinar Bintang Buana - House of Donatello
 *
 * PANDUAN KONFIGURASI:
 * 1. Buat Google Spreadsheet dengan 6 tab:
 *    Master_Dokumen, Struktur_Bagian, Isi_Jobdesk, Isi_SOP, Isi_Panduan_FAQ, Log_Perubahan
 * 2. Buka Extensions -> Apps Script, tempel kode ini ke Code.gs.
 * 3. Jalankan fungsi setupInitialSheets() sekali untuk membuat header kolom otomatis.
 * 4. Buka Project Settings (ikon roda gigi) -> Script Properties -> Add script property:
 *    Property: ADMIN_PASSWORD
 *    Value: <isi_password_admin_anda>
 * 5. Klik Deploy -> New deployment -> Web app:
 *    Execute as: Me
 *    Who has access: Anyone
 * 6. Salin Web App URL dan tempel di menu "Integrasi Sheets" pada aplikasi web.
 */

var SHEET_SCHEMAS = {
  Master_Dokumen: [
    'doc_id',
    'tipe_template',
    'kategori_menu',
    'judul_dokumen',
    'kode_dokumen',
    'jabatan_terkait',
    'divisi',
    'versi_revisi',
    'tanggal_revisi',
    'tanggal_berlaku',
    'dibuat_oleh',
    'disetujui_oleh',
    'status_badge',
    'catatan_pembuka',
    'alur_singkat',
  ],
  Struktur_Bagian: [
    'section_id',
    'doc_id',
    'parent_section_id',
    'kode_label',
    'judul_bagian',
    'tipe_tampilan',
    'urutan',
  ],
  Isi_Jobdesk: [
    'item_id',
    'doc_id',
    'section_id',
    'urutan',
    'label_kiri',
    'uraian_konten',
    'is_updated',
  ],
  Isi_SOP: [
    'step_id',
    'doc_id',
    'section_id',
    'urutan',
    'tugas_intisari',
    'uraian_tugas',
    'output_standar_hasil',
    'periode_situasi',
    'pic',
    'is_updated',
  ],
  Isi_Panduan_FAQ: [
    'faq_id',
    'doc_id',
    'section_id',
    'sifat',
    'urutan',
    'kondisi_pertanyaan',
    'standar_jawaban_tindakan',
    'catatan_pengecualian',
    'is_updated',
  ],
  Log_Perubahan: [
    'log_id',
    'tanggal_update',
    'doc_id',
    'judul_dokumen',
    'versi_revisi',
    'jenis_perubahan',
    'ringkasan_perubahan',
    'diupdate_oleh',
  ],
};

function setupInitialSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEET_SCHEMAS).forEach(function (sheetName) {
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    var headers = SHEET_SCHEMAS[sheetName];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  });
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function parseSheetRecords(sheet, headers) {
  if (!sheet) return [];
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  return values
    .filter(function (row) {
      return String(row[0] || '').trim() !== '';
    })
    .map(function (row) {
      var obj = {};
      headers.forEach(function (key, idx) {
        var val = row[idx];
        if (key === 'urutan') {
          obj[key] = Number(val) || 0;
        } else if (key === 'is_updated') {
          obj[key] = val === true || String(val).toUpperCase() === 'TRUE';
        } else if (val instanceof Date) {
          obj[key] = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        } else {
          obj[key] = val === undefined || val === null ? '' : String(val);
        }
      });
      return obj;
    });
}

function writeSheetRecords(ss, sheetName, records) {
  var headers = SHEET_SCHEMAS[sheetName];
  if (!headers) return;
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  sheet.setFrozenRows(1);

  if (!records || records.length === 0) return;

  var rows = records.map(function (rec) {
    return headers.map(function (key) {
      var val = rec[key];
      if (key === 'is_updated') {
        return Boolean(val) ? 'TRUE' : 'FALSE';
      }
      if (key === 'urutan') {
        return Number(val) || 0;
      }
      return val === undefined || val === null ? '' : val;
    });
  });

  sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
}

function verifyAdminPassword(providedPassword) {
  var stored = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  if (!stored) {
    return {
      ok: false,
      message: 'ADMIN_PASSWORD belum diatur pada Script Properties di Apps Script.',
    };
  }
  if (String(providedPassword || '') !== String(stored)) {
    return { ok: false, message: 'Password Mode Edit tidak valid.' };
  }
  return { ok: true };
}

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || 'getAll';
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        spreadsheetName: ss.getName(),
        tabs: Object.keys(SHEET_SCHEMAS),
      });
    }

    var data = {};
    Object.keys(SHEET_SCHEMAS).forEach(function (sheetName) {
      var sheet = ss.getSheetByName(sheetName);
      data[sheetName] = parseSheetRecords(sheet, SHEET_SCHEMAS[sheetName]);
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
    var action = body.action || '';

    var authCheck = verifyAdminPassword(body.password);
    if (!authCheck.ok) {
      return jsonResponse(authCheck);
    }

    if (action === 'verifyPassword') {
      return jsonResponse({ ok: true, message: 'Terverifikasi.' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'syncDatabase' && body.data) {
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
      return jsonResponse({ ok: true, message: 'Seluruh data berhasil disinkronkan ke Google Sheets.' });
    }

    if (action === 'appendLog' && body.log) {
      var sheet = ss.getSheetByName('Log_Perubahan');
      if (!sheet) {
        setupInitialSheets();
        sheet = ss.getSheetByName('Log_Perubahan');
      }
      var headers = SHEET_SCHEMAS.Log_Perubahan;
      var row = headers.map(function (h) {
        return body.log[h] || '';
      });
      sheet.appendRow(row);
      return jsonResponse({ ok: true, message: 'Log perubahan tercatat.' });
    }

    return jsonResponse({ ok: false, message: 'Aksi tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, message: err.toString() });
  }
}

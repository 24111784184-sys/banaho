/**
 * Google Apps Script - Database SIM Keripik Pisang BANAHO Magetan
 *
 * Cara Penggunaan Awal:
 * 1. Buka https://script.google.com -> Proyek Baru (New Project).
 * 2. Hapus kode bawaan dan tempel seluruh kode ini.
 * 3. Pilih fungsi "setupSpreadsheet" di toolbar atas, lalu klik "Run" (Jalankan).
 * 4. Setujui izin akses Google Sheets, lalu lihat URL Spreadsheet di Execution Log.
 * 5. Klik "Deploy" -> "New deployment" -> Web App (Execute as: Me, Who has access: Anyone).
 */

var SCRIPT_PROP_SHEET_ID = 'BANAHO_SPREADSHEET_ID';

/**
 * Mengambil Spreadsheet target dari Script Properties (untuk proyek standalone script.google.com)
 * atau Active Spreadsheet (jika script terpasang di dalam Google Sheet).
 */
function getTargetSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty(SCRIPT_PROP_SHEET_ID);
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (e) {
      Logger.log('Gagal membuka Spreadsheet dari ID tersimpan: ' + e.message);
    }
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    return active;
  }
  throw new Error('Spreadsheet belum dibuat. Jalankan fungsi setupSpreadsheet() terlebih dahulu.');
}

/**
 * Fungsi setup awal: Membuat Google Spreadsheet baru berisi 3 tab
 * ("Penjualan", "Produksi", "Persediaan") lengkap dengan header, format,
 * freeze row, dan data contoh persis sesuai kode dashboard index.html.
 */
function setupSpreadsheet() {
  var ss = SpreadsheetApp.create('Database SIM Keripik Pisang BANAHO Magetan');

  // Gunakan locale en_US agar desimal memakai titik (.) dan ekspor CSV memakai koma (,)
  // sehingga kompatibel 100% dengan parseFloat() dan Papa.parse di dashboard.
  ss.setSpreadsheetLocale('en_US');

  // Simpan ID Spreadsheet agar doGet() & doPost() otomatis terhubung
  PropertiesService.getScriptProperties().setProperty(SCRIPT_PROP_SHEET_ID, ss.getId());

  // -------------------------------------------------------------------------
  // 1. TAB "Penjualan"
  // -------------------------------------------------------------------------
  var sheetPenjualan = ss.getSheets()[0];
  sheetPenjualan.setName('Penjualan');

  var headersPenjualan = [
    'Tanggal', 'Mitra', 'Kategori', 'Varian',
    'Jumlah', 'Satuan', 'HargaSatuan', 'Total', 'Status', 'ID'
  ];
  var samplePenjualan = [
    ['2022-01-03', 'Toko Madura', 'Toko Oleh-oleh', 'Campur', 10, 'pcs', 4500, 45000, 'Lunas', 'TRX-INIT-0-20220103'],
    ['2022-01-04', 'Mbak Antik', 'Reseller Kiloan', 'Gurih', 2.5, 'kg', 45000, 112500, 'Lunas', 'TRX-INIT-1-20220104'],
    ['2023-11-18', 'Rest Area', 'Rest Area / Wisata', 'Manis', 20, 'pcs', 5000, 100000, 'Belum Lunas', 'TRX-INIT-2-20231118']
  ];
  setupTab_(sheetPenjualan, headersPenjualan, samplePenjualan, '#FEF3C7');

  // Format kolom Penjualan (tanpa Rp dan tanpa titik pemisah ribuan)
  sheetPenjualan.getRange('A2:A1000').setNumberFormat('@');      // Tanggal teks YYYY-MM-DD
  sheetPenjualan.getRange('E2:E1000').setNumberFormat('0.##');   // Jumlah (boleh desimal untuk kg)
  sheetPenjualan.getRange('G2:H1000').setNumberFormat('0');      // HargaSatuan & Total angka polos
  sheetPenjualan.getRange('J2:J1000').setNumberFormat('@');      // ID unik teks

  // -------------------------------------------------------------------------
  // 2. TAB "Produksi"
  // -------------------------------------------------------------------------
  var sheetProduksi = ss.insertSheet('Produksi');

  var headersProduksi = [
    'KodeBatch', 'Tanggal', 'PisangMentahSisir', 'HasilKeripikKg',
    'PouchGurih', 'PouchManis', 'SisaCurahKg', 'BestBefore', 'ID'
  ];
  var sampleProduksi = [
    ['BNH-18OCT23', '2023-10-18', 80, 26, 120, 100, 8.4, '2024-04-18', 'PRD-INIT-BNH-18OCT23'],
    ['BNH-02NOV23', '2023-11-02', 100, 32, 150, 150, 8, '2024-05-02', 'PRD-INIT-BNH-02NOV23'],
    ['BNH-15NOV23', '2023-11-15', 60, 19.5, 80, 70, 7.5, '2024-05-15', 'PRD-INIT-BNH-15NOV23']
  ];
  setupTab_(sheetProduksi, headersProduksi, sampleProduksi, '#E0F2FE');

  // Format kolom Produksi
  sheetProduksi.getRange('B2:B1000').setNumberFormat('@');      // Tanggal YYYY-MM-DD
  sheetProduksi.getRange('C2:D1000').setNumberFormat('0.##');   // PisangMentahSisir & HasilKeripikKg
  sheetProduksi.getRange('E2:F1000').setNumberFormat('0');      // PouchGurih & PouchManis bulat
  sheetProduksi.getRange('G2:G1000').setNumberFormat('0.##');   // SisaCurahKg
  sheetProduksi.getRange('H2:I1000').setNumberFormat('@');      // BestBefore & ID teks

  // -------------------------------------------------------------------------
  // 3. TAB "Persediaan"
  // -------------------------------------------------------------------------
  var sheetPersediaan = ss.insertSheet('Persediaan');

  var headersPersediaan = [
    'KodeItem', 'NamaItem', 'Kategori', 'StokSaatIni',
    'Satuan', 'BatasMinimum', 'HargaBeli', 'ID'
  ];
  var samplePersediaan = [
    ['PRD-01', 'Keripik Banaho Gurih (80g)', 'Produk Jadi', 145, 'Pcs', 50, 0, 'INV-INIT-PRD-01'],
    ['PRD-03', 'Keripik Curah Siap Timbang', 'Produk Jadi', 14.5, 'Kg', 10, 0, 'INV-INIT-PRD-03'],
    ['BHN-01', 'Pisang Kepok Mentah Pilihan', 'Bahan Baku', 95, 'Kg', 50, 6000, 'INV-INIT-BHN-01']
  ];
  setupTab_(sheetPersediaan, headersPersediaan, samplePersediaan, '#D1FAE5');

  // Format kolom Persediaan
  sheetPersediaan.getRange('D2:D1000').setNumberFormat('0.##'); // StokSaatIni
  sheetPersediaan.getRange('F2:G1000').setNumberFormat('0.##'); // BatasMinimum & HargaBeli angka polos
  sheetPersediaan.getRange('H2:H1000').setNumberFormat('@');    // ID unik teks

  Logger.log('=======================================================');
  Logger.log('BERHASIL! Spreadsheet SIM BANAHO telah dibuat.');
  Logger.log('URL Spreadsheet: ' + ss.getUrl());
  Logger.log('Spreadsheet ID : ' + ss.getId());
  Logger.log('=======================================================');

  return ss.getUrl();
}

/**
 * Helper: Menulis header tebal, membekukan baris pertama, dan mengisi contoh baris.
 */
function setupTab_(sheet, headers, sampleRows, headerBgHex) {
  var headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setValues([headers]);
  headerRange.setFontWeight('bold');
  headerRange.setBackground(headerBgHex);
  headerRange.setVerticalAlignment('middle');
  sheet.setFrozenRows(1);

  if (sampleRows && sampleRows.length > 0) {
    sheet.getRange(2, 1, sampleRows.length, headers.length).setValues(sampleRows);
  }

  for (var c = 1; c <= headers.length; c++) {
    sheet.autoResizeColumn(c);
  }
}

/**
 * Handler HTTP GET: Digunakan untuk mengecek status Web App atau mengambil data JSON.
 * Contoh uji di browser: <URL_WEB_APP>?sheet=Penjualan
 */
function doGet(e) {
  try {
    var ss = getTargetSpreadsheet_();
    var sheetName = (e && e.parameter && e.parameter.sheet) ? String(e.parameter.sheet) : '';

    if (sheetName) {
      var sheet = ss.getSheetByName(sheetName);
      if (!sheet) {
        return createJsonResponse_({
          result: 'error',
          message: 'Tab "' + sheetName + '" tidak ditemukan.'
        });
      }
      var values = sheet.getDataRange().getValues();
      var headers = values.length > 0 ? values[0] : [];
      var rows = [];
      for (var i = 1; i < values.length; i++) {
        var obj = {};
        for (var j = 0; j < headers.length; j++) {
          obj[headers[j]] = values[i][j];
        }
        rows.push(obj);
      }
      return createJsonResponse_({
        result: 'success',
        sheet: sheetName,
        total: rows.length,
        data: rows
      });
    }

    return createJsonResponse_({
      result: 'success',
      message: 'Web App SIM Keripik Pisang BANAHO aktif dan siap menerima data.',
      spreadsheetUrl: ss.getUrl()
    });
  } catch (err) {
    return createJsonResponse_({
      result: 'error',
      message: err.message
    });
  }
}

/**
 * Handler HTTP POST: Menerima JSON dari dashboard ("Tulis Otomatis" / Sinkronisasi Offline)
 * dengan LockService dan pengecekan ID unik agar tidak ada data ganda.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    if (!e || !e.postData || !e.postData.contents) {
      return createJsonResponse_({
        result: 'error',
        message: 'Payload POST kosong.'
      });
    }

    var data = JSON.parse(e.postData.contents);

    if (data.action === 'delete') {
      var deleteId = data.id ? String(data.id).trim() : '';
      if (!deleteId) {
        return createJsonResponse_({
          result: 'error',
          message: 'ID tidak valid'
        });
      }
      var ssDel = getTargetSpreadsheet_();
      var sheetDel = ssDel.getSheetByName('Penjualan');
      if (!sheetDel) {
        return createJsonResponse_({
          result: 'error',
          message: 'Tab "Penjualan" tidak ditemukan di Spreadsheet.'
        });
      }
      var lastRowDel = sheetDel.getLastRow();
      if (lastRowDel >= 2) {
        var idValues = sheetDel.getRange(2, 10, lastRowDel - 1, 1).getValues();
        for (var i = 0; i < idValues.length; i++) {
          if (String(idValues[i][0]).trim() === deleteId) {
            sheetDel.deleteRow(i + 2);
            return createJsonResponse_({ result: 'success' });
          }
        }
      }
      return createJsonResponse_({
        result: 'error',
        message: 'ID tidak ditemukan'
      });
    }

    var ss = getTargetSpreadsheet_();
    var type = (data.type ? String(data.type).toLowerCase() : 'penjualan');

    var targetSheetName = 'Penjualan';
    var idColIndex = 10; // Kolom J di Penjualan
    if (type === 'produksi') {
      targetSheetName = 'Produksi';
      idColIndex = 9;    // Kolom I di Produksi
    } else if (type === 'persediaan') {
      targetSheetName = 'Persediaan';
      idColIndex = 8;    // Kolom H di Persediaan
    }

    var sheet = ss.getSheetByName(targetSheetName);
    if (!sheet) {
      return createJsonResponse_({
        result: 'error',
        message: 'Tab "' + targetSheetName + '" tidak ditemukan di Spreadsheet.'
      });
    }

    // Ambil ID unik dari payload, atau buat UUID baru jika belum tersedia
    var recordId = data.id ? String(data.id).trim() : Utilities.getUuid();

    // Cek duplikasi berdasarkan kolom ID
    if (isDuplicateId_(sheet, idColIndex, recordId)) {
      return createJsonResponse_({
        result: 'duplicate',
        id: recordId,
        sheet: targetSheetName,
        message: 'Data dengan ID ' + recordId + ' sudah ada. Baris tidak ditambahkan ulang.'
      });
    }

    var rowValues;
    if (targetSheetName === 'Produksi') {
      var mentahSisir = (data.pisangMentahSisir !== undefined)
        ? Number(data.pisangMentahSisir)
        : (Number(data.pisangMentahKg) || 0);
      rowValues = [
        data.kodeBatch || '-',
        data.tanggal || '-',
        mentahSisir || 0,
        Number(data.hasilKeripikKg) || 0,
        parseInt(data.pouchGurih, 10) || 0,
        parseInt(data.pouchManis, 10) || 0,
        Number(data.sisaCurahKg) || 0,
        data.bestBefore || '-',
        recordId
      ];
    } else if (targetSheetName === 'Persediaan') {
      rowValues = [
        data.kode || data.kodeItem || '-',
        data.nama || data.namaItem || '-',
        data.kategori || 'Umum',
        Number(data.stok !== undefined ? data.stok : data.stokSaatIni) || 0,
        data.satuan || 'Pcs',
        Number(data.minStok !== undefined ? data.minStok : data.batasMinimum) || 0,
        Number(data.hargaBeli) || 0,
        recordId
      ];
    } else {
      // Default: Penjualan (urutan A-J sesuai index.html)
      var jumlah = Number(data.jumlah) || 0;
      var hargaSatuan = Number(data.hargaSatuan) || 0;
      var total = (data.total !== undefined && data.total !== null) ? Number(data.total) : (jumlah * hargaSatuan);
      rowValues = [
        data.tanggal || '-',
        data.mitra || 'Mitra',
        data.kategori || 'Toko Oleh-oleh',
        data.varian || 'Campur',
        jumlah,
        data.satuan ? String(data.satuan).toLowerCase() : 'pcs',
        hargaSatuan,
        total,
        data.status || 'Lunas',
        recordId
      ];
    }

    sheet.appendRow(rowValues);

    // Pastikan baris yang baru masuk tetap berformat tanggal teks & angka polos
    var lastRow = sheet.getLastRow();
    if (targetSheetName === 'Penjualan') {
      sheet.getRange(lastRow, 1).setNumberFormat('@');
      sheet.getRange(lastRow, 5).setNumberFormat('0.##');
      sheet.getRange(lastRow, 7, 1, 2).setNumberFormat('0');
      sheet.getRange(lastRow, 10).setNumberFormat('@');
    }

    return createJsonResponse_({
      result: 'success',
      id: recordId,
      sheet: targetSheetName,
      row: lastRow
    });
  } catch (err) {
    return createJsonResponse_({
      result: 'error',
      message: err.message
    });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Mengecek apakah ID transaksi sudah tercatat di kolom ID tab target.
 */
function isDuplicateId_(sheet, idColIndex, recordId) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return false;
  var idValues = sheet.getRange(2, idColIndex, lastRow - 1, 1).getValues();
  for (var i = 0; i < idValues.length; i++) {
    if (String(idValues[i][0]).trim() === recordId) {
      return true;
    }
  }
  return false;
}

/**
 * Membuat respons JSON standar Web App Google Apps Script.
 * Catatan CORS: Google Apps Script otomatis mengizinkan akses lintas-domain
 * ketika di-deploy sebagai Web App (Who has access: Anyone), dan frontend
 * dashboard menggunakan mode: 'no-cors' untuk fetch POST.
 */
function createJsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

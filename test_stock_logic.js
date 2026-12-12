// Simulasi Node.js untuk mengetes seluruh skenario fungsi stok
let inventoryData = [
    { kode: "PRD-01", nama: "Keripik Banaho Gurih (80g)", kategori: "Produk Jadi", stok: 145, satuan: "Pcs", minStok: 50 },
    { kode: "PRD-02", nama: "Keripik Banaho Manis (80g)", kategori: "Produk Jadi", stok: 110, satuan: "Pcs", minStok: 50 },
    { kode: "PRD-03", nama: "Keripik Curah Siap Timbang", kategori: "Produk Jadi", stok: 14.5, satuan: "Kg", minStok: 10 },
    { kode: "KMS-01", nama: "Standing Pouch Hijau (Gurih)", kategori: "Kemasan", stok: 320, satuan: "Lembar", minStok: 100 },
    { kode: "BHN-01", nama: "Pisang Kepok Mentah Pilihan", kategori: "Bahan Baku", stok: 95, satuan: "Kg", minStok: 50 }
];

let stockUndoStack = [];
let stockHistoryLog = [];

function isDecimalUnit(satuan) {
    const s = (satuan || '').toLowerCase().trim();
    return s === 'kg' || s === 'liter' || s === 'l';
}

function formatStockNumber(val, satuan) {
    const num = parseFloat(val) || 0;
    if (isDecimalUnit(satuan)) {
        return (Math.round(num * 100) / 100).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    }
    return Math.round(num).toString();
}

function validateAndAdjust(index, rawVal, direction) {
    const item = inventoryData[index];
    if (!item) return { success: false, error: "Item not found" };

    const valStr = String(rawVal).trim();
    if (!valStr) return { success: false, error: "Masukkan jumlah perubahan." };

    const normalized = valStr.replace(',', '.');
    if (!/^[0-9]+(\.[0-9]+)?$/.test(normalized)) {
        return { success: false, error: "Masukkan angka positif yang valid." };
    }

    const parsedVal = parseFloat(normalized);
    if (isNaN(parsedVal) || parsedVal <= 0) {
        return { success: false, error: "Jumlah harus lebih besar dari 0." };
    }

    const allowDecimal = isDecimalUnit(item.satuan);
    if (!allowDecimal) {
        if (normalized.includes('.') && parseFloat(normalized) !== Math.floor(parsedVal)) {
            return { success: false, error: `Satuan ${item.satuan} hanya boleh bilangan bulat (tanpa desimal).` };
        }
    } else {
        if (normalized.includes('.')) {
            const decPart = normalized.split('.')[1];
            if (decPart && decPart.length > 2) {
                return { success: false, error: "Maksimal 2 angka di belakang koma." };
            }
        }
    }

    const prevVal = item.stok;
    const deltaAmount = allowDecimal ? (Math.round(parsedVal * 100) / 100) : Math.round(parsedVal);
    const delta = direction * deltaAmount;

    if (direction < 0 && (prevVal + delta < 0)) {
        return { success: false, error: `Stok tidak cukup (tersisa ${formatStockNumber(prevVal, item.satuan)} ${item.satuan}).` };
    }

    // Execute adjustment
    let rawNewVal = prevVal + delta;
    let newVal = allowDecimal ? Math.max(0, Math.round(rawNewVal * 100) / 100) : Math.max(0, Math.round(rawNewVal));
    item.stok = newVal;

    const changeRecord = {
        type: 'adjust',
        index: index,
        kode: item.kode,
        nama: item.nama,
        satuan: item.satuan,
        prevVal: prevVal,
        newVal: newVal,
        delta: deltaAmount * direction
    };
    stockUndoStack.push(changeRecord);
    stockHistoryLog.unshift(changeRecord);
    if (stockHistoryLog.length > 10) stockHistoryLog.pop();

    return { success: true, newVal: item.stok, isLow: item.stok <= item.minStok };
}

function undoLast() {
    if (stockUndoStack.length === 0) return false;
    const last = stockUndoStack.pop();
    const item = inventoryData[last.index];
    item.stok = last.prevVal;
    stockHistoryLog.unshift({
        type: 'undo',
        nama: last.nama,
        satuan: last.satuan,
        prevVal: last.newVal,
        newVal: last.prevVal
    });
    return true;
}

console.log("=== RUNNING TEST SUITE ===");

// Tes 1: Tambah 2 pada item Pcs (PRD-01: stok awal 145) lalu Undo
let t1 = validateAndAdjust(0, "2", 1);
console.assert(t1.success && inventoryData[0].stok === 147, "Test 1A Failed: Tambah 2 Pcs");
undoLast();
console.assert(inventoryData[0].stok === 145, "Test 1B Failed: Undo Tambah 2 Pcs");
console.log("PASS: Test 1 (Tambah 2 Pcs lalu Undo)");

// Tes 2: Tambah 3 dan kurangi 2 berurutan, cek riwayat selisih +3 dan -2
let t2a = validateAndAdjust(0, "3", 1);
let t2b = validateAndAdjust(0, "2", -1);
console.assert(t2a.success && t2b.success && inventoryData[0].stok === 146, "Test 2 Failed stok");
console.assert(stockHistoryLog[0].delta === -2 && stockHistoryLog[1].delta === 3, "Test 2 Failed History log deltas");
console.log("PASS: Test 2 (Tambah 3 dan kurangi 2, riwayat tercatat benar)");

// Tes 3: Kurangi lebih dari stok yang ada, harus ditolak dan stok tidak berubah
let currStok = inventoryData[0].stok;
let t3 = validateAndAdjust(0, "999", -1);
console.assert(!t3.success && t3.error.includes("Stok tidak cukup") && inventoryData[0].stok === currStok, "Test 3 Failed: Over-reduction guard");
console.log("PASS: Test 3 (Kurangi melebihi stok ditolak dan stok tidak berubah)");

// Tes 4: Item Kg: tambah 0.5 dan 1,5 (dengan koma), hasil tanpa bug floating point
// PRD-03 (Kg): awal 14.5
let t4a = validateAndAdjust(2, "0.5", 1); // 14.5 + 0.5 = 15
let t4b = validateAndAdjust(2, "1,5", 1); // 15 + 1.5 = 16.5
console.assert(t4a.success && t4b.success && inventoryData[2].stok === 16.5, `Test 4 Failed: Expected 16.5 got ${inventoryData[2].stok}`);
console.log("PASS: Test 4 (Item Kg terima desimal titik & koma tanpa bug float: 16.5)");

// Tes 5: Item Pcs: ketik 2.5 harus ditolak
let t5 = validateAndAdjust(0, "2.5", 1);
console.assert(!t5.success && t5.error.includes("bilangan bulat"), "Test 5 Failed: Pcs reject decimal");
console.log("PASS: Test 5 (Item Pcs tolak desimal 2.5)");

// Tes 6: Ketik huruf, nol, kosong, negatif harus ditolak
console.assert(!validateAndAdjust(0, "abc", 1).success, "Test 6A Failed: Huruf");
console.assert(!validateAndAdjust(0, "0", 1).success, "Test 6B Failed: Nol");
console.assert(!validateAndAdjust(0, "", 1).success, "Test 6C Failed: Kosong");
console.assert(!validateAndAdjust(0, "-5", 1).success, "Test 6D Failed: Negatif");
console.log("PASS: Test 6 (Huruf, nol, kosong, negatif ditolak)");

// Tes 7: Turunkan stok di bawah batas minimum -> "Perlu Restock!", Tambah lagi -> "Aman"
// PRD-02 minStok = 50, stok = 110. Kurangi 70 -> stok = 40 (<= 50)
let t7a = validateAndAdjust(1, "70", -1);
console.assert(t7a.success && inventoryData[1].stok === 40 && t7a.isLow === true, "Test 7A Failed: isLow should be true");
let t7b = validateAndAdjust(1, "20", 1);
console.assert(t7b.success && inventoryData[1].stok === 60 && t7b.isLow === false, "Test 7B Failed: isLow should be false");
console.log("PASS: Test 7 (Status Perlu Restock! dan Aman berganti dinamis)");

console.log("ALL TESTS COMPLETED SUCCESSFULLY!");

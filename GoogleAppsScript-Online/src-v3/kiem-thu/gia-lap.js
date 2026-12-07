// Google Apps Script giả lập trong bộ nhớ, đủ cho Db.gs / Api.gs / domain chạy trong Node.
// Ô lưu như sheet định dạng '@': ghi gì đọc lại đúng thế (chuỗi).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');

class Range {
  constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
  getValues() {
    const out = [];
    for (let i = 0; i < this.nr; i++) {
      const row = this.sh.data[this.r - 1 + i] || [];
      out.push(Array.from({ length: this.nc }, (_, j) => (row[this.c - 1 + j] === undefined ? '' : row[this.c - 1 + j])));
    }
    return out;
  }
  getValue() { return this.getValues()[0][0]; }
  setValues(v) {
    if (v.length !== this.nr || v.some(r => r.length !== this.nc)) throw Error('setValues: sai kích thước ' + v.length + '×' + (v[0] || []).length + ' ≠ ' + this.nr + '×' + this.nc);
    this.sh.ghi++;
    v.forEach((row, i) => {
      const k = this.r - 1 + i;
      while (this.sh.data.length <= k) this.sh.data.push([]);
      row.forEach((x, j) => { this.sh.data[k][this.c - 1 + j] = x; });
    });
    return this;
  }
  setValue(x) { return this.setValues([[x]]); }
  setNumberFormat() { return this; } setFontWeight() { return this; } setBackground() { return this; }
}
class Sheet {
  constructor(name) { this.name = name; this.data = []; this.ghi = 0; }
  getName() { return this.name; }
  getLastRow() { for (let i = this.data.length - 1; i >= 0; i--) if ((this.data[i] || []).some(x => x !== '' && x !== undefined && x !== null)) return i + 1; return 0; }
  getLastColumn() { return this.data.reduce((m, r) => { for (let j = (r || []).length - 1; j >= 0; j--) if (r[j] !== '' && r[j] !== undefined) return Math.max(m, j + 1); return m; }, 0); }
  getRange(r, c, nr, nc) {
    if (typeof r === 'string') throw Error('Giả lập không hỗ trợ getRange("' + r + '")');
    if (r < 1 || c < 1 || (nr || 1) < 1 || (nc || 1) < 1) throw Error('getRange ngoài bảng: ' + [r, c, nr, nc]);
    return new Range(this, r, c, nr || 1, nc || 1);
  }
  appendRow(row) { this.getRange(this.getLastRow() + 1, 1, 1, row.length).setValues([row.map(x => (x instanceof Date ? x.toISOString() : x))]); }
  setFrozenRows() {}
}
class Spreadsheet {
  constructor(id) { this.id = id; this.sheets = []; }
  getId() { return this.id; }
  getName() { return 'Thành Kính – Dữ liệu V3 (giả lập)'; }
  getSheets() { return this.sheets.slice(); }
  getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }
  insertSheet(n) { if (this.getSheetByName(n)) throw Error('Đã có sheet ' + n); const s = new Sheet(n); this.sheets.push(s); return s; }
}

// Dựng môi trường: file Dữ liệu có đủ bảng (hàng tiêu đề theo v3Cot_), nạp domain + server.
function moTruong(opts) {
  opts = opts || {};
  const ss = new Spreadsheet('DATA');
  const cache = new Map();
  const env = { email: 'chu@gmail.com', khoaBan: false, uuid: 0 };
  const ctx = {
    console: { log() {}, error() {}, warn() {} },
    Session: { getActiveUser: () => ({ getEmail: () => env.email }), getEffectiveUser: () => ({ getEmail: () => 'chu@gmail.com' }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !env.khoaBan, waitLock() {}, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: k => (cache.has(k) ? cache.get(k) : null), put: (k, v) => { cache.set(k, String(v)); }, remove: k => { cache.delete(k); } }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {} },
    Utilities: {
      getUuid: () => 'uuid-' + String(++env.uuid).padStart(8, '0') + '-0000',
      formatDate: (d, tz, f) => { if (f !== 'yy') throw Error('formatDate giả lập chỉ hỗ trợ yy'); return String(new Date(d.getTime() + 7 * 3600e3).getUTCFullYear() % 100).padStart(2, '0'); }
    }
  };
  vm.createContext(ctx);
  const domain = fs.readdirSync(path.join(ROOT, 'domain')).filter(f => f.endsWith('.js'))
    .sort((a, b) => (a === 'chung.js' ? -1 : b === 'chung.js' ? 1 : a.localeCompare(b)));
  const server = fs.readdirSync(path.join(ROOT, 'server')).filter(f => f.endsWith('.gs')).sort();
  const code = domain.map(f => fs.readFileSync(path.join(ROOT, 'domain', f), 'utf8'))
    .concat(server.map(f => fs.readFileSync(path.join(ROOT, 'server', f), 'utf8'))).join('\n;\n');
  vm.runInContext(code, ctx, { filename: 'v3' });
  const g = name => vm.runInContext(name, ctx);
  if (!opts.khongBang) {
    const bang = g('Object.keys(V3_BANG)');
    bang.forEach(t => { const sh = ss.insertSheet(t); sh.getRange(1, 1, 1, g('v3Cot_')(t).length).setValues([g('v3Cot_')(t)]); });
  }
  return { ss, ctx, env, cache, g };
}

module.exports = { moTruong, Spreadsheet, Sheet };

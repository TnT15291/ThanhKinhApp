// Logic nghiệp vụ: hàm thuần, không gọi Firebase, không đụng giao diện. Test: tests/domain.test.js
// Quy tắc giữ đúng như bản Apps Script V2.3 (parseSoTien_, webBlock_, webEditStepsCore_, th23IsPaid_).

export const STEP_FIELDS = Object.freeze([
  { key: 'date', label: 'Ngày' },
  { key: 'amount', label: 'Tiền liên quan' },
  { key: 'assignee', label: 'Người phụ trách' },
  { key: 'status', label: 'Trạng thái công việc' },
  { key: 'note', label: 'Ghi chú riêng', multi: true },
]);

export const INFO_FIELDS = Object.freeze([
  { key: 'name', label: 'Khách hàng', required: true },
  { key: 'address', label: 'Địa chỉ thi công' },
  { key: 'glassType', label: 'Chủng loại kính' },
  { key: 'stairType', label: 'Loại Sập' },
  { key: 'installDate', label: 'Ngày lắp đặt' },
  { key: 'remark', label: 'Lưu ý', multi: true },
]);

export const INCIDENT_STATUS = 'Sự cố';
const MAX_TEXT = 5000;

// Làm tròn tới 2 chữ số lẻ để cộng trừ số thực không làm "còn nợ" thành 0.0000001.
function round2(x) { return Math.round(x * 100) / 100; }
export function isBlank(v) { return v === undefined || v === null || v === ''; }
function oneLine(v) { return String(v ?? '').replace(/\s+/g, ' ').trim(); }

// Như parseSoTien_: "1.500.000", "1,500,000", "1500000đ", "2,5" → số. Trống → null.
export function parseMoney(raw) {
  if (isBlank(raw)) return null;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) throw Error('Số tiền không hợp lệ.');
    return raw;
  }
  let s = String(raw).trim().replace(/\s/g, '').replace(/(?:VNĐ|VND|₫|đ)$/i, '');
  if (s === '') return null;
  if (/^[-+]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else if (/^[-+]?\d+(,\d+)?$/.test(s)) s = s.replace(',', '.');
  if (!/^[-+]?\d+(\.\d+)?$/.test(s) || !Number.isFinite(Number(s))) throw Error('Số tiền không hợp lệ: ' + raw);
  return Number(s);
}

// Ngày dạng YYYY-MM-DD phải là ngày có thật; chữ khác giữ nguyên (Sheets cũng cho ghi chữ ở hàng Ngày).
function checkDateText(t, label) {
  const m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return t;
  const [y, mo, d] = m.slice(1).map(Number), dt = new Date(Date.UTC(y, mo - 1, d));
  if (y < 2000 || y > 2100 || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) throw Error(label + ': ngày không hợp lệ.');
  return t;
}

function text(raw, label, multi) {
  const t = multi ? String(raw ?? '').replace(/\r\n/g, '\n').trim() : oneLine(raw);
  if (t.length > MAX_TEXT) throw Error(label + ': nội dung quá dài.');
  return t;
}

// Đường dẫn được phép sửa từ app → { label, normalize(raw) }. Đường dẫn lạ → lỗi (không cho ghi bừa vào document).
export function fieldAt(path, config) {
  const p = String(path).split('.');
  if (p[0] === 'info' && p.length === 2) {
    const f = INFO_FIELDS.find(x => x.key === p[1]);
    if (f) return {
      label: f.label,
      normalize: raw => {
        const t = text(raw, f.label, f.multi);
        if (f.required && !t) throw Error(f.label + ' không được để trống.');
        return f.key === 'installDate' ? checkDateText(t, f.label) : t;
      },
    };
  }
  if (p.length === 1 && p[0] === 'total') return { label: 'Tổng giá trị đơn hàng', normalize: parseMoney };
  if (p.length === 1 && p[0] === 'driveFolderUrl') return {
    label: 'Link thư mục ảnh/video',
    normalize: raw => {
      const t = oneLine(raw);
      if (t && (!/^https?:\/\/\S+$/i.test(t) || t.length > 2000)) throw Error('Link thư mục ảnh/video phải bắt đầu bằng https://');
      return t;
    },
  };
  if (p[0] === 'steps' && p.length === 3) {
    const i = config.steps.findIndex(s => s.id === p[1]), f = STEP_FIELDS.find(x => x.key === p[2]);
    if (i >= 0 && f) {
      const label = 'Bước ' + (i + 1) + ' / ' + f.label;
      return {
        label,
        normalize: raw => {
          if (f.key === 'amount') {
            try { return parseMoney(raw); } catch (e) { throw Error(label + ': ' + e.message); }
          }
          const t = text(raw, label, f.multi);
          if (f.key === 'date') return checkDateText(t, label);
          if (f.key === 'status' && t && !config.statuses.includes(t)) throw Error(label + ': "' + t + '" không có trong danh sách chọn.');
          return t;
        },
      };
    }
  }
  throw Error('Không sửa được ô "' + path + '".');
}

export function getAt(doc, path) {
  return String(path).split('.').reduce((o, k) => (o == null ? undefined : o[k]), doc);
}
// So sánh giá trị: trống/null/undefined coi như nhau.
function same(a, b) { return (isBlank(a) && isBlank(b)) || a === b; }

/**
 * Kiểm tra xung đột từng ô rồi tính bản ghi mới. Chạy trong transaction với `doc` là bản mới nhất trên máy chủ.
 * changes: [{ path, old, value }] — `old` là giá trị lúc mở form.
 * Trả về { conflicts: [nhãn], updates: { path: value }, audit: [{ path, before, after }] }.
 * Có xung đột → updates rỗng: không ghi gì, giống web hiện tại.
 */
export function applyChanges(doc, changes, config) {
  if (!Array.isArray(changes) || !changes.length) throw Error('Không có thay đổi để lưu.');
  const seen = new Set(), conflicts = [], updates = {}, audit = [];
  for (const c of changes) {
    if (seen.has(c.path)) throw Error('Trùng ô sửa.');
    seen.add(c.path);
    const f = fieldAt(c.path, config), value = f.normalize(c.value), current = getAt(doc, c.path);
    if (!same(current, c.old)) { conflicts.push(f.label); continue; }
    if (same(current, value)) continue;
    updates[c.path] = value;
    audit.push({ path: c.path, before: current ?? null, after: value });
  }
  return conflicts.length ? { conflicts, updates: {}, audit: [] } : { conflicts, updates, audit };
}

// Số liệu suy ra cho danh sách và chi tiết khách (không lưu, tính lại mỗi lần).
export function summarize(customer, config) {
  const steps = customer.steps || {};
  let current = 0, incident = false, paid = 0;
  config.steps.forEach((s, i) => {
    const v = steps[s.id];
    if (!v) return;
    if (STEP_FIELDS.some(f => !isBlank(v[f.key]))) current = i + 1;
    if (v.status === INCIDENT_STATUS) incident = true;
    if (typeof v.amount === 'number') paid += v.amount;
  });
  const total = typeof customer.total === 'number' ? customer.total : null;
  paid = round2(paid);
  const debt = total === null ? null : round2(total - paid);
  return { current, incident, total, paid, debt, paidOff: total !== null && total > 0 && debt === 0 };
}

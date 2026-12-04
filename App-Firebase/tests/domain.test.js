import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMoney, fieldAt, applyChanges, summarize } from '../public/js/domain.js';
import { DEFAULT_CONFIG } from '../public/js/default-config.js';

const cfg = DEFAULT_CONFIG;
const s = i => cfg.steps[i - 1].id; // id của bước thứ i

test('parseMoney đọc số tiền như parseSoTien_', () => {
  assert.equal(parseMoney('1.500.000'), 1500000);
  assert.equal(parseMoney('1,500,000'), 1500000);
  assert.equal(parseMoney('1500000đ'), 1500000);
  assert.equal(parseMoney('2 000 000 VNĐ'), 2000000);
  assert.equal(parseMoney('2,5'), 2.5);
  assert.equal(parseMoney('-500.000'), -500000);
  assert.equal(parseMoney(''), null);
  assert.equal(parseMoney(null), null);
  assert.equal(parseMoney(300), 300);
  assert.throws(() => parseMoney('abc'), /không hợp lệ/);
  assert.throws(() => parseMoney('1.5.0'), /không hợp lệ/);
});

test('fieldAt chặn đường dẫn lạ và kiểm tra dữ liệu', () => {
  assert.throws(() => fieldAt('version', cfg), /Không sửa được/);
  assert.throws(() => fieldAt('steps.s99.status', cfg), /Không sửa được/);
  assert.throws(() => fieldAt('info.hack', cfg), /Không sửa được/);
  assert.throws(() => fieldAt('info.name', cfg).normalize('   '), /không được để trống/);
  assert.equal(fieldAt('info.name', cfg).normalize('  A  Vương \n HN '), 'A Vương HN');
  assert.equal(fieldAt('info.remark', cfg).normalize(' dòng 1\r\ndòng 2 '), 'dòng 1\ndòng 2');
  assert.throws(() => fieldAt(`steps.${s(3)}.status`, cfg).normalize('Xong rồi'), /Bước 3 \/ Trạng thái công việc/);
  assert.equal(fieldAt(`steps.${s(3)}.status`, cfg).normalize('Đã xong'), 'Đã xong');
  assert.equal(fieldAt(`steps.${s(1)}.assignee`, cfg).normalize('Người mới'), 'Người mới'); // người phụ trách không bắt buộc theo danh sách
  assert.equal(fieldAt(`steps.${s(1)}.date`, cfg).normalize('2026-02-28'), '2026-02-28');
  assert.throws(() => fieldAt(`steps.${s(1)}.date`, cfg).normalize('2026-02-30'), /ngày không hợp lệ/);
  assert.equal(fieldAt(`steps.${s(1)}.date`, cfg).normalize('đầu tháng 3'), 'đầu tháng 3');
  assert.throws(() => fieldAt('driveFolderUrl', cfg).normalize('drive.google.com/x'), /https/);
  assert.equal(fieldAt('driveFolderUrl', cfg).normalize(''), '');
});

test('applyChanges: sửa khác ô người khác vừa sửa → vẫn lưu', () => {
  // Người khác vừa sửa bước 2; mình sửa bước 1 (giá trị lúc mở vẫn đúng).
  const doc = { info: { name: 'A' }, steps: { [s(1)]: { status: 'Đang làm' }, [s(2)]: { status: 'Đã xong' } } };
  const r = applyChanges(doc, [{ path: `steps.${s(1)}.status`, old: 'Đang làm', value: 'Đã xong' }], cfg);
  assert.deepEqual(r.conflicts, []);
  assert.deepEqual(r.updates, { [`steps.${s(1)}.status`]: 'Đã xong' });
  assert.deepEqual(r.audit, [{ path: `steps.${s(1)}.status`, before: 'Đang làm', after: 'Đã xong' }]);
});

test('applyChanges: cùng ô đã bị sửa → xung đột, không ghi gì', () => {
  const doc = { info: { name: 'A' }, steps: { [s(1)]: { status: 'Sự cố' } } };
  const r = applyChanges(doc, [
    { path: `steps.${s(1)}.status`, old: 'Đang làm', value: 'Đã xong' },
    { path: 'info.address', old: '', value: 'Hưng Yên' },
  ], cfg);
  assert.deepEqual(r.conflicts, ['Bước 1 / Trạng thái công việc']);
  assert.deepEqual(r.updates, {});
});

test('applyChanges: ô chưa có (undefined) khớp với old rỗng; tiền đọc thành số', () => {
  const r = applyChanges({ info: { name: 'A' } }, [{ path: `steps.${s(3)}.amount`, old: '', value: '5.000.000' }], cfg);
  assert.deepEqual(r.updates, { [`steps.${s(3)}.amount`]: 5000000 });
  assert.equal(r.audit[0].before, null);
});

test('applyChanges: giá trị không đổi → bỏ qua; trùng ô → lỗi; rỗng → lỗi', () => {
  const doc = { info: { name: 'A' } };
  assert.deepEqual(applyChanges(doc, [{ path: 'info.name', old: 'A', value: ' A ' }], cfg).updates, {});
  assert.throws(() => applyChanges(doc, [{ path: 'info.name', old: 'A', value: 'B' }, { path: 'info.name', old: 'A', value: 'C' }], cfg), /Trùng/);
  assert.throws(() => applyChanges(doc, [], cfg), /Không có thay đổi/);
});

test('summarize: bước hiện tại, sự cố, tiền, tất toán', () => {
  const c = {
    total: 20969400.24,
    steps: {
      [s(1)]: { date: '2026-01-14', amount: 500000, assignee: 'Phú', status: 'Đã xong' },
      [s(3)]: { amount: 20469400.24 },
      [s(5)]: { status: 'Sự cố' },
    },
  };
  assert.deepEqual(summarize(c, cfg), { current: 5, incident: true, total: 20969400.24, paid: 20969400.24, debt: 0, paidOff: true });
  assert.deepEqual(summarize({}, cfg), { current: 0, incident: false, total: null, paid: 0, debt: null, paidOff: false });
  // Chưa có tổng giá trị → còn nợ "chưa xác định" (null), không tất toán.
  assert.equal(summarize({ steps: { [s(1)]: { amount: 1 } } }, cfg).debt, null);
  // Tổng 0 → không tính là tất toán (như th23IsPaid_).
  assert.equal(summarize({ total: 0 }, cfg).paidOff, false);
  // Cộng số lẻ không làm lệch còn nợ.
  assert.equal(summarize({ total: 0.3, steps: { [s(1)]: { amount: 0.1 }, [s(2)]: { amount: 0.2 } } }, cfg).paidOff, true);
});

// Test firestore.rules trên emulator. Chạy: npm run test:rules (cần Java 11+ và firebase-tools).
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';

const now = () => firebase.firestore.FieldValue.serverTimestamp();
const USERS = { 'admin@x.com': 'admin', 'staff@x.com': 'staff', 'viewer@x.com': 'viewer' };
let env;

const as = email => env.authenticatedContext(email, { email, email_verified: true }).firestore();

// Ghi khách + nhật ký trong cùng một batch, giống cách app sẽ ghi.
function save(db, email, id, version, data, { audit = true, createdBy = email } = {}) {
  const b = db.batch();
  b.set(db.doc('customers/' + id), {
    info: { name: 'Khách A' }, ...data, version,
    createdBy, createdAt: data.createdAt ?? now(), updatedBy: email, updatedAt: now(),
  });
  if (audit) b.set(db.doc(`auditLog/${id}_v${version}`), { customerId: id, version, by: email, at: now(), changes: [] });
  return b.commit();
}

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-thanhkinh', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    for (const [email, role] of Object.entries(USERS)) await db.doc('users/' + email).set({ role, name: email });
    await db.doc('config/app').set({ steps: [] });
  });
});

test('chưa đăng nhập hoặc chưa được cấp quyền thì không đọc được gì', async () => {
  await assertFails(env.unauthenticatedContext().firestore().doc('config/app').get());
  await assertFails(as('la@x.com').doc('config/app').get());
  await assertFails(as('la@x.com').collection('customers').get());
  // Email chưa xác minh cũng bị chặn.
  const unverified = env.authenticatedContext('staff@x.com', { email: 'staff@x.com', email_verified: false }).firestore();
  await assertFails(unverified.doc('config/app').get());
});

test('email viết hoa vẫn khớp users/{email viết thường}', async () => {
  const db = env.authenticatedContext('S', { email: 'Staff@X.com', email_verified: true }).firestore();
  await assertSucceeds(db.collection('customers').get());
});

test('viewer chỉ xem; staff tạo khách được khi kèm nhật ký', async () => {
  await assertSucceeds(as('viewer@x.com').collection('customers').get());
  await assertFails(save(as('viewer@x.com'), 'viewer@x.com', 'c1', 1, {}));
  await assertFails(save(as('staff@x.com'), 'staff@x.com', 'c1', 1, {}, { audit: false }));
  await assertFails(save(as('staff@x.com'), 'staff@x.com', 'c1', 2, {}));
  await assertFails(save(as('staff@x.com'), 'staff@x.com', 'c1', 1, { info: { name: '' } }));
  await assertSucceeds(save(as('staff@x.com'), 'staff@x.com', 'c1', 1, {}));
});

test('sửa khách: phải tăng version đúng 1, giữ người tạo, ghi đúng người sửa', async () => {
  const staff = as('staff@x.com');
  await save(staff, 'staff@x.com', 'c1', 1, {});
  const createdAt = (await staff.doc('customers/c1').get()).data().createdAt;
  await assertFails(save(staff, 'staff@x.com', 'c1', 1, { createdAt }));                                // không tăng version
  await assertFails(save(staff, 'staff@x.com', 'c1', 3, { createdAt }));                                // nhảy version
  await assertFails(save(staff, 'staff@x.com', 'c1', 2, { createdAt }, { createdBy: 'khac@x.com' }));   // đổi người tạo
  await assertFails(save(staff, 'staff@x.com', 'c1', 2, { createdAt }, { audit: false }));              // thiếu nhật ký
  await assertSucceeds(save(staff, 'staff@x.com', 'c1', 2, { createdAt }));
  await assertFails(staff.doc('customers/c1').delete());
});

test('nhật ký: không ghi lẻ, không sửa, chỉ admin đọc', async () => {
  const staff = as('staff@x.com');
  await save(staff, 'staff@x.com', 'c1', 1, {});
  await assertFails(staff.doc('auditLog/c1_v5').set({ customerId: 'c1', version: 5, by: 'staff@x.com', at: now(), changes: [] }));
  await assertFails(staff.doc('auditLog/c1_v1').update({ changes: ['x'] }));
  await assertFails(staff.doc('auditLog/c1_v1').get());
  await assertSucceeds(as('admin@x.com').doc('auditLog/c1_v1').get());
});

test('chỉ admin sửa cấu hình và người dùng; ai cũng đọc được quyền của chính mình', async () => {
  await assertFails(as('staff@x.com').doc('config/app').set({ steps: [] }));
  await assertSucceeds(as('admin@x.com').doc('config/app').set({ steps: [] }));
  await assertFails(as('staff@x.com').doc('users/staff@x.com').set({ role: 'admin' }));
  await assertSucceeds(as('staff@x.com').doc('users/staff@x.com').get());
  await assertFails(as('staff@x.com').doc('users/admin@x.com').get());
  await assertFails(as('admin@x.com').doc('users/moi@x.com').set({ role: 'superuser' }));
  await assertSucceeds(as('admin@x.com').doc('users/moi@x.com').set({ role: 'staff', name: 'Mới' }));
});

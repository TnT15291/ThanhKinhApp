// Kết nối Firebase. Phiên bản SDK ghim cố định; đổi phiên bản thì sửa cả SDK trong sw.js.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, onAuthStateChanged, signOut,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDoc,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

export const configured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

const app = configured ? initializeApp(firebaseConfig) : null;
const auth = app && getAuth(app);
// Bộ nhớ đệm trên máy (IndexedDB): mất mạng vẫn xem được dữ liệu đã tải; mở nhiều tab vẫn dùng chung.
export const db = app && initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

export function watchAuth(cb) { return onAuthStateChanged(auth, cb); }
export function logout() { return signOut(auth); }

// Popup trước; trình duyệt chặn popup (thường gặp khi app đã cài lên màn hình chính) thì chuyển trang.
export async function login() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
      return signInWithRedirect(auth, provider);
    }
    if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
    throw e;
  }
}

// Vai trò của tài khoản: users/{email viết thường}. Không có document → null (chưa được cấp quyền).
export async function loadRole(email) {
  const snap = await getDoc(doc(db, 'users', email.toLowerCase()));
  return snap.exists() ? snap.data() : null;
}

// Khung app: đăng nhập → kiểm tra quyền → màn hình chính. Các màn hình nghiệp vụ thêm dần theo PLAN.md.
import { configured, watchAuth, login, logout, loadRole } from './firebase.js';

const $ = id => document.getElementById(id);
const ROLE_LABEL = { viewer: 'Chỉ xem', staff: 'Nhân viên', admin: 'Quản trị' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const show = html => { $('view').innerHTML = html; };
const card = (title, body) => show(`<section class="card"><h1>${esc(title)}</h1>${body}</section>`);

// Service worker: cho phép cài lên màn hình chính và mở app khi mất mạng. Chỉ chạy trên https hoặc localhost.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW:', e));

const net = () => { $('net').hidden = navigator.onLine; };
addEventListener('online', net);
addEventListener('offline', net);
net();

$('logout').onclick = () => logout();

function showLogin(error) {
  card('Đăng nhập', `<p>Dùng tài khoản Google đã được quản trị cấp quyền.</p>
    ${error ? `<p class="err">${esc(error)}</p>` : ''}
    <button id="login" class="btn" type="button">Đăng nhập bằng Google</button>`);
  $('login').onclick = async e => {
    e.target.disabled = true;
    try { await login(); } catch (err) { showLogin('Không đăng nhập được: ' + (err.code || err.message)); }
  };
}

async function onUser(user) {
  $('who').hidden = $('logout').hidden = !user;
  if (!user) return showLogin();
  $('who').textContent = user.email;
  show('<p class="muted pad">Đang kiểm tra quyền…</p>');
  let me;
  try { me = await loadRole(user.email); } catch (e) {
    return card('Chưa kiểm tra được quyền', `<p class="err">${esc(navigator.onLine ? e.message : 'Máy đang mất mạng và chưa có dữ liệu lưu sẵn. Kết nối mạng rồi mở lại app.')}</p>`);
  }
  if (!me || !ROLE_LABEL[me.role]) {
    return card('Tài khoản chưa được cấp quyền', `<p>Tài khoản <b>${esc(user.email)}</b> chưa có trong danh sách người dùng.
      Gửi email này cho quản trị để được thêm vào, rồi tải lại trang.</p>`);
  }
  $('who').textContent = (me.name || user.email) + ' · ' + ROLE_LABEL[me.role];
  // Giai đoạn 3 (PLAN.md): danh sách khách thay cho dòng này.
  card('Xin chào ' + (me.name || user.email), `<p>Bạn đang đăng nhập với quyền <b>${esc(ROLE_LABEL[me.role])}</b>.</p>
    <p class="muted">Danh sách khách sẽ có ở giai đoạn 3.</p>`);
}

if (!configured) {
  card('Chưa kết nối Firebase', `<p>Điền cấu hình dự án vào <code>public/js/firebase-config.js</code> (xem README.md).</p>`);
} else {
  watchAuth(onUser);
}

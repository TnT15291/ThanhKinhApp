#!/usr/bin/env node
/**
 * Nén giao diện V3: rút gọn mã trong <script> (không src) và <style> của một trang .html bằng esbuild.
 *  - Khối có scriptlet <? ?> (Index, KiemTra) để nguyên.
 *  - Không đóng gói nên esbuild KHÔNG đổi tên biến toàn cục (V3, DomChung, DomVatTu… vẫn gọi chéo được giữa các file).
 *  - Phía máy chủ (.gs) không nén, để lỗi trên Google còn đọc được.
 * Dùng trong build.js. Chạy riêng: node nen.js <thư mục>  → nén mọi .html trong thư mục đó (vd. bản clasp clone).
 */
'use strict';
let esbuild = null;
try { esbuild = require('esbuild'); } catch (e) { esbuild = null; }

function nenHtml(html, ten) {
  if (!esbuild) throw Error('Thiếu esbuild: chạy `npm install` trong src-v3.');
  return html.replace(/(<(script|style)>)([\s\S]*?)(<\/\2>)/g, (all, mo, the, code, dong) => {
    if (code.indexOf('<?') >= 0) return all;
    try {
      // template-literal tắt: chuỗi có \n giữ dạng "…\n…", không thành `…` có xuống dòng thật (an toàn hơn khi Google xử lý trang).
      const r = esbuild.transformSync(code, { loader: the === 'style' ? 'css' : 'js', minify: true, charset: 'utf8', legalComments: 'none',
        supported: the === 'style' ? undefined : { 'template-literal': false } });
      // Chữ dạng thẻ HTML trơn trong mã (vd. "<Tab>") làm Cài đặt + Hướng dẫn không mở được trên Google (@26–@28): chặn ngay lúc build.
      const the_ = the === 'script' && r.code.match(/<[A-Za-z][\w-]*>/);
      if (the_) throw Error('có chữ dạng thẻ HTML "' + the_[0] + '" trong mã, đổi cách viết (vd. "[Tab]")');
      return mo + r.code.trim() + dong;
    } catch (e) { throw Error('Nén ' + (ten || '') + ' lỗi: ' + e.message); }
  });
}
module.exports = { coNen: () => !!esbuild, nenHtml };

if (require.main === module) {
  const fs = require('fs'), path = require('path'), dir = process.argv[2];
  if (!dir) { console.error('Dùng: node nen.js <thư mục>'); process.exit(1); }
  let truoc = 0, sau = 0;
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.html'))) {
    const p = path.join(dir, f), a = fs.readFileSync(p, 'utf8'), b = nenHtml(a, f);
    fs.writeFileSync(p, b); truoc += Buffer.byteLength(a); sau += Buffer.byteLength(b);
  }
  console.log('nén giao diện: ' + Math.round(truoc / 1024) + ' KB → ' + Math.round(sau / 1024) + ' KB');
}

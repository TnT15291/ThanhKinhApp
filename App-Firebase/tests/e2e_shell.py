"""Kiểm tra khung PWA trên trình duyệt thật (Playwright, Chromium headless).
Chạy: npm run test:e2e   (tự bật máy chủ public/ ở cổng 5173 rồi tắt khi xong)
Kiểm tra: trang tải không lỗi console, service worker điều khiển trang, mất mạng vẫn mở được app.
"""
import functools, http.server, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
URL = 'http://127.0.0.1:5173/'
errors, fails = [], []

# Máy chủ chạy ngay trong tiến trình này: xong là tắt, không để sót. Cổng bận → báo lỗi ngay.
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


handler = functools.partial(Quiet, directory=str(ROOT / 'public'))
server = http.server.ThreadingHTTPServer(('127.0.0.1', 5173), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()


def check(name, ok):
    print(('  OK   ' if ok else '  FAIL ') + name)
    if not ok:
        fails.append(name)


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    ctx = browser.new_context(viewport={'width': 390, 'height': 844})  # cỡ màn hình điện thoại
    page = ctx.new_page()
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.on('pageerror', lambda e: errors.append(str(e)))

    page.goto(URL)
    page.wait_for_load_state('networkidle')
    check('trang hiện nội dung', page.locator('main h1').count() == 1)
    check('service worker đã kích hoạt', page.evaluate('navigator.serviceWorker.ready.then(r => r.active.state)') == 'activated')
    check('manifest có tên app', page.evaluate("fetch('manifest.webmanifest').then(r => r.json()).then(m => m.short_name)") == 'Thành Kính')

    page.reload()
    page.wait_for_load_state('networkidle')
    check('service worker điều khiển trang', page.evaluate('!!navigator.serviceWorker.controller'))

    ctx.set_offline(True)
    page.reload()
    page.wait_for_selector('main h1')
    check('mất mạng: app vẫn mở', page.locator('main h1').count() == 1)
    check('mất mạng: hiện thanh báo', page.locator('#net').is_visible())
    page.screenshot(path=str(ROOT / 'tests' / 'e2e_offline.png'))

    check('không có lỗi console', not errors)
    for e in errors:
        print('    console:', e)
    browser.close()

server.shutdown()
print('Ảnh màn hình khi mất mạng: tests/e2e_offline.png')
sys.exit(1 if fails else 0)

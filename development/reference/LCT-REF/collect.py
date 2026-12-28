# -*- coding: utf-8 -*-
"""LCT 页面收集器：用户手动浏览，画面变化时自动抓屏存档"""
import ctypes
import ctypes.wintypes as w
import subprocess
import time

from PIL import Image, ImageChops

user32 = ctypes.windll.user32
gdi = ctypes.windll.gdi32
PW_RENDERFULLCONTENT = 2


class BMIH(ctypes.Structure):
    _fields_ = [('biSize', w.DWORD), ('biWidth', w.LONG), ('biHeight', w.LONG),
                ('biPlanes', w.WORD), ('biBitCount', w.WORD), ('biCompression', w.DWORD),
                ('biSizeImage', w.DWORD), ('biXPelsPerMeter', w.LONG),
                ('biYPelsPerMeter', w.LONG), ('biClrUsed', w.DWORD),
                ('biClrImportant', w.DWORD)]


def find_lct():
    hits = []

    @ctypes.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
    def cb(h, l):
        n = user32.GetWindowTextLengthW(h)
        if n and user32.IsWindowVisible(h):
            buf = ctypes.create_unicode_buffer(n + 1)
            user32.GetWindowTextW(h, buf, n + 1)
            if 'LCT' in buf.value:
                r = w.RECT()
                user32.GetWindowRect(h, ctypes.byref(r))
                hits.append((h, buf.value, (r.left, r.top, r.right, r.bottom)))
        return True

    user32.EnumWindows(cb, 0)
    return hits


def grab_img(hwnd, rect):
    W, H = rect[2] - rect[0], rect[3] - rect[1]
    if W <= 0 or H <= 0:
        return None
    hdc = user32.GetWindowDC(hwnd)
    mem = gdi.CreateCompatibleDC(hdc)
    bmp = gdi.CreateCompatibleBitmap(hdc, W, H)
    gdi.SelectObject(mem, bmp)
    user32.PrintWindow(hwnd, mem, PW_RENDERFULLCONTENT)
    bmi = BMIH()
    bmi.biSize = ctypes.sizeof(BMIH)
    bmi.biWidth, bmi.biHeight, bmi.biPlanes, bmi.biBitCount = W, -H, 1, 32
    buf = ctypes.create_string_buffer(W * H * 4)
    gdi.GetDIBits(mem, bmp, 0, H, buf, ctypes.byref(bmi), 0)
    gdi.DeleteObject(bmp)
    gdi.DeleteDC(mem)
    user32.ReleaseDC(hwnd, hdc)
    return Image.frombuffer('RGBA', (W, H), buf.raw, 'raw', 'BGRA', 0, 1).convert('RGB')


def fingerprint(img):
    small = img.resize((48, 27)).convert('L')
    return list(small.getdata())


def diff_score(a, b):
    if a is None or b is None:
        return 999
    return sum(abs(x - y) for x, y in zip(a, b)) / len(a)


hits = find_lct()
if not hits:
    print('LCT not running, launching...')
    subprocess.Popen([r'E:\LCT终端\LCT终端.exe'], cwd=r'E:\LCT终端')
    for i in range(40):
        time.sleep(3)
        hits = find_lct()
        if hits:
            print(f'window up at +{i*3}s')
            break
    else:
        raise SystemExit('no window after launch')
hwnd, title, rect = hits[0]
print('collecting from', repr(title[:40]), rect)

prev_fp = None
count = 0
gone = 0
for i in range(200):          # 200 轮 × 3s ≈ 10 分钟
    time.sleep(3)
    hits = find_lct()
    if not hits:
        gone += 1
        if gone >= 3:
            print(f'window closed at round {i}')
            break
        continue
    gone = 0
    hwnd, title, rect = hits[0]
    try:
        img = grab_img(hwnd, rect)
    except Exception as e:
        print('grab fail', e)
        continue
    if img is None:
        continue
    fp = fingerprint(img)
    if diff_score(prev_fp, fp) > 6:      # 画面变了才存
        count += 1
        path = rf'E:\limbussimPro\LCT-REF\lct-capture-{count:02d}.png'
        img.save(path)
        print(f'[{i*3}s] saved capture {count:02d}')
        prev_fp = fp

print('total captures:', count)

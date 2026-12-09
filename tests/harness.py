"""테스트 도구: 편집기를 로컬에서 띄우고, 외부 글꼴 CDN 요청은 로컬 Pretendard로 대신하거나 막는다 (네트워크 없이도 같은 결과)."""
import asyncio, base64, io, json, os, sys, threading, http.server, functools, socketserver
from playwright.async_api import async_playwright
from PIL import Image, ImageChops
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
EDITOR = os.path.dirname(HERE)  # 저장소 루트(index.html이 있는 곳)를 그대로 띄운다
PRET = os.path.join(HERE, "node_modules", "pretendard", "dist", "web", "static")
PORT = int(os.environ.get("TEST_PORT", "8765"))
# 크롬 경로를 주면 그 브라우저로, 없으면 Playwright가 내려받은 Chromium으로 돌린다
CHROME = os.environ.get("CHROME_PATH") or None
os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
os.chdir(HERE)


def launch(p):
    # LCD(서브픽셀) 글자 다듬기를 끈다: 미리보기는 서브픽셀, 저장 이미지는 회색조로 그려져 비교가 흔들리는 환경이 있음 (휴대폰엔 없는 차이)
    kw = {"args": ["--no-sandbox", "--disable-lcd-text"]}
    if CHROME:
        kw["executable_path"] = CHROME
    return p.chromium.launch(**kw)


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = functools.partial(Quiet, directory=EDITOR)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def route(r):
    url = r.request.url
    if "orioncactus/pretendard" in url:
        rel = url.split("/dist/web/static/")[1]
        path = os.path.join(PRET, rel)
        ctype = "text/css" if rel.endswith(".css") else "font/woff2"
        if os.path.exists(path):
            return await r.fulfill(path=path, headers={"content-type": ctype, "access-control-allow-origin": "*"})
        return await r.fulfill(status=404)
    if url.startswith("http://127.0.0.1"):
        return await r.continue_()
    return await r.fulfill(status=404, body="")


async def open_page(p, width=2200, height=1300, mobile=False, storage=None, first_run=False, locale="ko-KR"):
    b = await launch(p)
    ctx = await b.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=1,
        is_mobile=mobile,
        has_touch=mobile,
        locale=locale,  # 화면 언어는 브라우저 언어를 따르므로, 기존 테스트는 한국어로
    )
    await ctx.route("**/*", route)
    if not first_run:
        # 처음 방문 사용법 창이 다른 테스트를 막지 않게
        await ctx.add_init_script("try{localStorage.setItem('excerpt-guide-v1','seen')}catch(e){}")
    if storage:
        await ctx.add_init_script(
            "if(!sessionStorage.__seeded){" + "".join(
                f"localStorage.setItem({json.dumps(k)},{json.dumps(v)});" for k, v in storage.items()
            ) + "sessionStorage.__seeded=1}"
        )
    pg = await ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: errors.append("console." + m.type + ": " + m.text) if m.type in ("error",) else None)
    await pg.goto(f"http://127.0.0.1:{PORT}/index.html")
    await pg.wait_for_timeout(500)
    return b, pg, errors


async def export_png(pg, page=None, scale=1, fmt="png"):
    data = await pg.evaluate(
        """async ([page, scale, fmt]) => {
        const r = await makePageImage(page ?? currentPage, scale, fmt);
        return { url: r.canvas.toDataURL('image/png'), failed: r.failed };
    }""",
        [page, scale, fmt],
    )
    raw = base64.b64decode(data["url"].split(",")[1])
    return Image.open(io.BytesIO(raw)).convert("RGBA"), data["failed"]


async def preview_png(pg):
    raw = await pg.locator("#paper").screenshot()
    return Image.open(io.BytesIO(raw)).convert("RGBA")


def diff(a, b):
    """returns (size_match, fraction of pixels differing by >48 in any channel, mean abs diff)"""
    if abs(a.size[0]-b.size[0])>1 or abs(a.size[1]-b.size[1])>1:
        return False, None, None
    w=min(a.size[0],b.size[0]); h=min(a.size[1],b.size[1])
    a=a.crop((0,0,w,h)); b=b.crop((0,0,w,h))
    A = np.asarray(a.convert("RGB")).astype(int)
    B = np.asarray(b.convert("RGB")).astype(int)
    # 미리보기는 소수점 위치에 그려질 수 있어 이웃 픽셀(±1px)과의 최소 차이로 비교
    H, W = A.shape[:2]
    P = np.pad(B, ((1, 1), (1, 1), (0, 0)), mode="edge")
    best = None
    for dy in (0, 1, 2):
        for dx in (0, 1, 2):
            d = np.abs(A - P[dy:dy + H, dx:dx + W]).max(axis=2)
            best = d if best is None else np.minimum(best, d)
    return True, float((best > 64).mean()), float(best.mean())

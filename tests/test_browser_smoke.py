import base64
import json
import os
import shutil
import socket
import struct
import subprocess
import tempfile
import threading
import time
import unittest
import urllib.request
from pathlib import Path
from unittest.mock import patch

from werkzeug.serving import make_server

from catalog_app import create_app


def _find_chrome():
    candidates = [
        os.environ.get("CHROME_BIN"),
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
        shutil.which("google-chrome"),
        shutil.which("chromium"),
        shutil.which("chromium-browser"),
    ]
    for path in candidates:
        if path and os.path.isfile(path) and os.access(path, os.X_OK):
            return path
    return None


class _CDPClient:
    """Minimal stdlib RFC 6455 WebSocket client for localhost Chrome DevTools Protocol."""

    def __init__(self, ws_url, timeout=15.0):
        assert ws_url.startswith("ws://")
        rest = ws_url[len("ws://"):]
        host_port, path = rest.split("/", 1)
        host, port_s = host_port.split(":")
        self._sock = socket.create_connection((host, int(port_s)), timeout=timeout)
        self._buf = bytearray()
        self._next_id = 0

        key = base64.b64encode(os.urandom(16)).decode("ascii")
        req = (
            f"GET /{path} HTTP/1.1\r\n"
            f"Host: {host_port}\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            "Sec-WebSocket-Version: 13\r\n\r\n"
        )
        self._sock.sendall(req.encode("ascii"))
        while b"\r\n\r\n" not in self._buf:
            chunk = self._sock.recv(4096)
            if not chunk:
                raise ConnectionError("WebSocket handshake closed")
            self._buf.extend(chunk)
        header_end = self._buf.index(b"\r\n\r\n") + 4
        headers = bytes(self._buf[:header_end]).decode("latin1")
        del self._buf[:header_end]
        if "101" not in headers.splitlines()[0]:
            raise ConnectionError(f"Unexpected handshake response: {headers.splitlines()[0]}")

    def _recv_exact(self, n):
        while len(self._buf) < n:
            chunk = self._sock.recv(4096)
            if not chunk:
                raise ConnectionError("WebSocket closed")
            self._buf.extend(chunk)
        data = bytes(self._buf[:n])
        del self._buf[:n]
        return data

    def _send_text(self, text):
        payload = text.encode("utf-8")
        mask = os.urandom(4)
        header = bytearray([0x81])
        length = len(payload)
        if length < 126:
            header.append(0x80 | length)
        elif length < 65536:
            header.append(0x80 | 126)
            header.extend(struct.pack("!H", length))
        else:
            header.append(0x80 | 127)
            header.extend(struct.pack("!Q", length))
        header.extend(mask)
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
        self._sock.sendall(bytes(header) + masked)

    def _recv_message(self):
        chunks = []
        while True:
            b1, b2 = self._recv_exact(2)
            fin = bool(b1 & 0x80)
            opcode = b1 & 0x0F
            length = b2 & 0x7F
            if length == 126:
                length = struct.unpack("!H", self._recv_exact(2))[0]
            elif length == 127:
                length = struct.unpack("!Q", self._recv_exact(8))[0]
            payload = self._recv_exact(length)
            if opcode == 0x8:
                raise ConnectionError("WebSocket closed by server")
            if opcode == 0x9:
                # Reply to ping with pong
                self._sock.sendall(bytes([0x8A, 0x80, 0, 0, 0, 0]))
                continue
            chunks.append(payload)
            if fin:
                return b"".join(chunks).decode("utf-8")

    def call(self, method, params=None):
        self._next_id += 1
        call_id = self._next_id
        self._send_text(json.dumps({"id": call_id, "method": method, "params": params or {}}))
        while True:
            msg = json.loads(self._recv_message())
            if msg.get("id") == call_id:
                if "error" in msg:
                    raise RuntimeError(f"CDP error for {method}: {msg['error']}")
                return msg.get("result", {})

    def eval_js(self, expression):
        result = self.call(
            "Runtime.evaluate",
            {"expression": expression, "returnByValue": True, "awaitPromise": True},
        )
        if "exceptionDetails" in result:
            raise RuntimeError(f"JS exception: {result['exceptionDetails']}")
        return result.get("result", {}).get("value")

    def close(self):
        try:
            self._sock.close()
        except OSError:
            pass


def _wait_until(predicate, timeout=10.0, interval=0.1, label="condition"):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = predicate()
        if value:
            return value
        time.sleep(interval)
    raise AssertionError(f"Timed out waiting for {label}")


class BrowserSmokeTest(unittest.TestCase):
    def test_video_timestamp_search_cart_subtotal_flow(self):
        chrome_bin = _find_chrome()
        if not chrome_bin:
            self.skipTest("Chrome/Chromium binary not found")
        ffmpeg_bin = shutil.which("ffmpeg")
        if not ffmpeg_bin:
            self.skipTest("ffmpeg binary not found")

        # Register the profile first so LIFO cleanup closes Chrome before removing it.
        with self.subTest(browser="Chrome"):
            profile = tempfile.TemporaryDirectory()
            self.addCleanup(profile.cleanup)
            tmpdir = profile.name
            video_path = Path(tmpdir) / "sample.mp4"
            subprocess.run(
                [
                    ffmpeg_bin,
                    "-y",
                    "-f",
                    "lavfi",
                    "-i",
                    "color=c=blue:s=320x240:d=2",
                    "-c:v",
                    "libx264",
                    "-pix_fmt",
                    "yuv420p",
                    str(video_path),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )

            with (
                patch.dict(os.environ, {"AMOCART_FREE_ONLY":"0","AMOCART_DATABASE_URL":"","AMOCART_OFFERS":os.getenv("AMOCART_TEST_OFFERS",""),"AMOCART_ARCHIVE": "", "AMOCART_CATALOG": "", "AMOCART_OPENAI_MODEL": "", "AMOCART_DB": str(Path(tmpdir)/"test.db")}),
                patch("catalog_app.CatalogAI.from_environment") as provider,
            ):
                provider.return_value.search_terms.return_value = "black studio headphones"
                app = create_app()
            server = make_server("127.0.0.1", 0, app)
            port = server.server_port
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            self.addCleanup(server.shutdown)

            user_data_dir = Path(tmpdir) / "chrome-profile"
            with socket.socket() as s:
                s.bind(("127.0.0.1", 0))
                cdp_port = s.getsockname()[1]

            chrome = subprocess.Popen(
                [
                    chrome_bin,
                    "--headless=new",
                    "--no-sandbox",
                    "--disable-gpu",
                    f"--remote-debugging-port={cdp_port}",
                    f"--user-data-dir={user_data_dir}",
                    "about:blank",
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            self.addCleanup(lambda: (chrome.terminate(), chrome.wait(timeout=5)))

            def _get_page_ws():
                try:
                    with urllib.request.urlopen(f"http://127.0.0.1:{cdp_port}/json/list", timeout=1) as resp:
                        targets = json.loads(resp.read().decode("utf-8"))
                    for target in targets:
                        if target.get("type") == "page" and target.get("webSocketDebuggerUrl"):
                            return target["webSocketDebuggerUrl"]
                except OSError:
                    return None
                return None

            ws_url = _wait_until(_get_page_ws, timeout=10.0, label="Chrome CDP target")
            cdp = _CDPClient(ws_url)
            self.addCleanup(cdp.close)

            cdp.call("Page.enable")
            cdp.call("DOM.enable")
            cdp.call("Runtime.enable")
            cdp.call("Page.navigate", {"url": f"http://127.0.0.1:{port}/"})

            self.check_discovery(cdp)
            cdp.call("Page.addScriptToEvaluateOnNewDocument",{"source":"window.err=[];addEventListener('error',e=>err.push(e.message+e.colno))"})
            cdp.call("Page.navigate", {"url": f"http://127.0.0.1:{port}/lens"})
            _wait_until(lambda: cdp.eval_js("!!document.querySelector('#notice')?.textContent || document.querySelector('#signal')?.textContent.includes('unavailable')"),timeout=20)
            _wait_until(lambda:cdp.eval_js("document.querySelectorAll('#stores a').length===2 && !notice.textContent.includes('Searching')"))
            self.assertEqual(cdp.eval_js('window.err'),[])
            self.assertEqual(cdp.eval_js('query.value'),'Computer mouse')
            if os.getenv('AMOCART_TEST_OFFERS'):
                _wait_until(lambda:cdp.eval_js("document.querySelectorAll('#items img').length>=2 && [...document.querySelectorAll('#items img')].slice(0,2).every(i=>i.complete && i.naturalWidth)"))
                self.assertEqual(cdp.eval_js("[...document.querySelectorAll('article small')].slice(0,2).map(x=>x.textContent.split(' ')[0])"),['Amazon','Flipkart'])
            time.sleep(.5)
            for width in (1440,390):
                cdp.call("Emulation.setDeviceMetricsOverride",{"width":width,"height":1050,"deviceScaleFactor":1,"mobile":False})
                self.assertTrue(cdp.eval_js("document.documentElement.scrollWidth <= innerWidth"))
                if dest:=os.getenv("AMOCART_SCREENSHOTS"):
                    pic=cdp.call("Page.captureScreenshot",{"format":"png"})
                    (Path(dest)/f"lens-{width}.png").write_bytes(base64.b64decode(pic["data"]))
            if os.getenv('AMOCART_TEST_OFFERS'):
                cdp.eval_js("document.querySelectorAll('article input')[0].click();document.querySelectorAll('article input')[1].click()")
                _wait_until(lambda:cdp.eval_js("compare.textContent.includes('two')"))
                cdp.eval_js("compare.click()")
                self.assertIn("Different products",cdp.eval_js("difference.textContent"))
                self.assertIn("From ₹",cdp.eval_js("document.querySelector('.price-summary')?.textContent || ''"))
                self.assertTrue(cdp.eval_js("document.querySelectorAll('#pair .pair-card').length===2 && !document.querySelector('#pair .pair-card.lowest') && document.querySelector('#comparison a[data-route]').hidden"))
                cdp.eval_js("comparison.close();document.querySelector('.save-offer').click()")
                _wait_until(lambda:cdp.eval_js("document.querySelector('.save-offer').getAttribute('aria-pressed')==='true'"))
                cdp.eval_js("retailer.value='Flipkart';retailer.dispatchEvent(new Event('change'))")
                self.assertTrue(cdp.eval_js("Array.from(document.querySelectorAll('#items article small')).every(s=>s.textContent.startsWith('Flipkart'))"))
                self.assertGreater(cdp.eval_js("document.querySelectorAll('#items article').length"),0)
                cdp.eval_js("stage.focus()")
                cdp.call("Input.dispatchKeyEvent", {"type":"keyDown","key":"ArrowRight","code":"ArrowRight"})
                self.assertTrue(cdp.eval_js("cloud.disabled && signal.textContent.includes('again')"))

            labels=cdp.eval_js("""(async()=>{
              const {classify}=await import('/static/classifier.js')
              const c=document.createElement('canvas');c.width=c.height=224
              const ctx=c.getContext('2d'), rows=[]
              for(const [x,y,w,h] of [[.025,.64,.36,.33],[.29,.14,.5,.54],[.75,.33,.25,.39],[.76,.74,.21,.16]]){
                ctx.drawImage(movie,x*1280,y*800,w*1280,h*800,0,0,224,224)
                rows.push((await classify(c)).map(r=>[r.name,r.score.toFixed(2)]))
              }return rows
            })()""")
            self.assertIn(labels[1][0][0],['notebook','laptop'])
            self.assertIn(labels[2][0][0],['lampshade','table lamp'])
            self.assertEqual(labels[3][0][0],'mouse')
            print('MobileNet top predictions', [x[0] for x in labels])
            bounds=cdp.eval_js("stage.scrollIntoView({block:'center'});stage.getBoundingClientRect().toJSON()")
            for event,x,y in [("mousePressed",.75,.33),("mouseMoved",.997,.72),("mouseReleased",.997,.72)]:
                cdp.call("Input.dispatchMouseEvent",{"type":event,"button":"left","buttons":0 if event=="mouseReleased" else 1,"x":bounds["x"]+x*bounds["width"],"y":bounds["y"]+y*bounds["height"],"clickCount":1})
            _wait_until(lambda:cdp.eval_js("query.value.toLowerCase().includes('lamp')"))
            doc=cdp.call("DOM.getDocument")["root"]
            node=cdp.call("DOM.querySelector",{"nodeId":doc["nodeId"],"selector":"#file"})
            cdp.call("DOM.setFileInputFiles",{"nodeId":node["nodeId"],"files":[str(video_path)]})
            _wait_until(lambda:cdp.eval_js("signal.textContent.includes('Unsure')"))

            cdp.call("Page.navigate", {"url": f"http://127.0.0.1:{port}/studio"})

            _wait_until(
                lambda: cdp.eval_js("document.readyState === 'complete' && !!document.querySelector('#video-file')"),
                label="page load",
            )

            _wait_until(lambda: cdp.eval_js("document.querySelectorAll('#results li').length === 4"),
                        label="sample products")
            self.assertEqual(cdp.eval_js("getComputedStyle(document.querySelector('#results .product-name')).color"), "rgb(28, 26, 23)")
            self.assertEqual(cdp.eval_js("getComputedStyle(document.querySelector('#results .product-card')).backgroundColor"), "rgb(255, 255, 255)")
            self.assertIn("products.jpg", cdp.eval_js("getComputedStyle(document.querySelector('#results .product-thumb')).backgroundImage"))
            for width in (375, 768, 1280):
                cdp.call("Emulation.setDeviceMetricsOverride", {
                    "width": width, "height": 900, "deviceScaleFactor": 1, "mobile": False,
                })
                self.assertTrue(cdp.eval_js("document.documentElement.scrollWidth <= innerWidth"))
                if destination := os.environ.get("AMOCART_SCREENSHOTS"):
                    cdp.eval_js("Promise.all(document.getAnimations().map(a => a.finished)).then(() => true)")
                    capture = cdp.call("Page.captureScreenshot", {"format": "png"})
                    (Path(destination) / f"studio-{width}.png").write_bytes(base64.b64decode(capture["data"]))
            if os.getenv("AMOCART_TEST_OFFERS"):
                self.assertIn("2",cdp.eval_js("document.querySelector('#shortlist').textContent"))
                self.assertTrue(cdp.eval_js("workspace.library.saved.some(row=>row.url?.includes('amazon.in'))"))
            self.check_mix(cdp)
            cdp.eval_js("document.querySelector('.spot').click()")
            _wait_until(lambda: cdp.eval_js("document.querySelectorAll('#results li').length === 1"),
                        label="scene filter")
            self.assertIn("Headphones", cdp.eval_js("document.querySelector('#results').textContent"))

            # 1. Load local video
            doc = cdp.call("DOM.getDocument")["root"]
            file_node = cdp.call("DOM.querySelector", {"nodeId": doc["nodeId"], "selector": "#video-file"})
            cdp.call("DOM.setFileInputFiles", {"nodeId": file_node["nodeId"], "files": [str(video_path)]})

            _wait_until(
                lambda: cdp.eval_js(
                    "document.querySelector('#video-status').textContent === 'Video ready.' && "
                    "!document.querySelector('#mark-scene').disabled"
                ),
                label="video ready",
            )

            _wait_until(lambda: cdp.eval_js("document.querySelectorAll('#moments button').length >= 2"),
                        label="local filmstrip")
            self.assertEqual(cdp.eval_js("document.querySelector('#clip').currentTime"), 0)
            cdp.eval_js("document.querySelector('#analyze-frame').click()")
            self.assertTrue(cdp.eval_js("document.querySelector('#crop').open"))
            cdp.eval_js("document.querySelector('#local-search').click()")
            _wait_until(lambda: cdp.eval_js("document.querySelector('#local-results').textContent.includes('detailed')"),
                        label="flat frame abstention")
            provider.return_value.search_terms.assert_not_called()
            cdp.eval_js("""
                const zoom = document.querySelector('#zoom');
                zoom.value = 2;
                zoom.dispatchEvent(new Event('input', { bubbles: true }));
            """)
            self.assertEqual(cdp.eval_js("document.querySelector('#preview').width"), 160)
            cdp.eval_js("document.querySelector('#send').click()")
            _wait_until(lambda: cdp.eval_js(
                "document.querySelector('#query').value === 'black studio headphones' && "
                "document.querySelectorAll('#results li').length === 1 && "
                "document.querySelector('#results').textContent.includes('Headphones')"
            ), label="ranked visual match")
            provider.return_value.search_terms.assert_called_once()

            # 2. Seek and save timestamp
            cdp.eval_js(
                """
                new Promise((resolve) => {
                  const clip = document.querySelector('#clip');
                  clip.addEventListener('seeked', () => resolve(clip.currentTime), { once: true });
                  clip.currentTime = 1.0;
                })
                """
            )
            cdp.eval_js("document.querySelector('#mark-scene').click()")
            scene_status = cdp.eval_js("document.querySelector('#scene-status').textContent")
            self.assertEqual(scene_status, "Scene saved at 1.0 seconds.")

            cdp.eval_js("document.querySelector('#results button').click()")
            self.assertIn("sample.mp4 · 0.0s", cdp.eval_js("document.querySelector('#cart').textContent"))
            cdp.eval_js("""
                document.querySelector('#view-cart').click();
                document.querySelector('#cart .btn-remove').click();
                document.querySelector('#basket').close();
            """)

            # 3. Search catalog
            cdp.eval_js(
                """
                const input = document.querySelector('#query');
                input.value = 'USB cable';
                document.querySelector('#search').requestSubmit();
                """
            )
            _wait_until(
                lambda: cdp.eval_js(
                    "document.querySelector('#results-status').textContent.includes('Showing 1 of 1 matches')"
                ),
                label="search results",
            )

            # 4. Add to cart and verify subtotal
            cdp.eval_js("document.querySelector('#results button').click()")
            cdp.eval_js("document.querySelector('#view-cart').click()")
            self.assertTrue(cdp.eval_js("document.querySelector('#basket').open"))
            cart_text = cdp.eval_js("document.querySelector('#cart').textContent")
            cart_status = cdp.eval_js("document.querySelector('#cart-status').textContent")

            self.assertIn("Braided USB-C Charging Cable (1.5m)", cart_text)
            self.assertIn("sample.mp4 · 1.0s", cart_text)
            self.assertIn("1 selected", cart_status)
            self.assertIn("399.00", cart_status)
            cdp.eval_js("document.querySelector('#keep').click()")
            _wait_until(lambda: cdp.eval_js("document.querySelector('#keep').textContent.includes('Added')"),
                        label="transfer studio cart")

            # 5. Seek away and click the saved timestamp to jump back to 1.0s
            cdp.eval_js(
                """
                new Promise((resolve) => {
                  const clip = document.querySelector('#clip');
                  clip.addEventListener('seeked', () => resolve(clip.currentTime), { once: true });
                  clip.currentTime = 0.2;
                })
                """
            )
            jumped_time = cdp.eval_js(
                """
                new Promise((resolve) => {
                  const clip = document.querySelector('#clip');
                  clip.addEventListener('seeked', () => resolve(clip.currentTime), { once: true });
                  document.querySelector('#cart .timestamp-link').click();
                })
                """
            )
            self.assertAlmostEqual(jumped_time, 1.0, delta=0.15)


            cdp.eval_js("document.querySelector('#back-sample').click()")
            _wait_until(lambda: cdp.eval_js("document.querySelectorAll('#results li').length === 4"),
                        label="return to sample")
            self.assertFalse(cdp.eval_js("!!document.querySelector('#cart .timestamp-link')"))
            self.assertEqual(cdp.eval_js("document.querySelector('#quantity').textContent"), "1")
            cdp.eval_js("document.querySelector('#view-cart').click(); document.querySelector('#cart button').click()")
            self.assertEqual(cdp.eval_js("document.querySelector('#quantity').textContent"), "0")
            cdp.eval_js("""
                document.querySelector('#basket').close();
                document.querySelector('#query').value = 'nonexistent';
                document.querySelector('#search').requestSubmit();
            """)
            _wait_until(lambda: cdp.eval_js("!document.querySelector('#results-empty').hidden"),
                        label="empty search")
            cdp.eval_js("document.querySelector('#clear-search').click()")
            _wait_until(lambda: cdp.eval_js("document.querySelectorAll('#results li').length === 6"),
                        label="reset search")

    def check_mix(self, cdp):
        def click(selector):
            cdp.eval_js(f"document.querySelector('{selector}').click()")

        def wait(expression):
            _wait_until(lambda: cdp.eval_js(expression), label=expression)

        click("#wide")
        self.assertTrue(cdp.eval_js("document.querySelector('.side-panel').inert"))
        click("#wide")
        click("#build")
        wait("document.querySelectorAll('.choice.included').length === 3")
        click(".choice")
        wait("document.querySelectorAll('.choice.included').length === 2")
        self.assertIn("3,398.00", cdp.eval_js("document.querySelector('#summary').textContent"))
        if destination := os.environ.get("AMOCART_SCREENSHOTS"):
            cdp.eval_js("Promise.all(document.getAnimations().map(a => a.finished)).then(() => true)")
            capture = cdp.call("Page.captureScreenshot", {"format": "png"})
            (Path(destination) / "mix.png").write_bytes(base64.b64decode(capture["data"]))
        click("#save-mix")
        wait("document.querySelector('#mix-feedback').textContent.includes('Saved')")
        cdp.call("Page.reload")
        wait("document.readyState === 'complete' && document.querySelectorAll('#results li').length === 4")
        click("#saved")
        wait("document.querySelectorAll('.saved-item').length === 2")
        click(".saved-actions .primary")
        self.assertEqual(cdp.eval_js("document.querySelector('#quantity').textContent"), "2")
        click("#cart .btn-remove")
        click("#cart .btn-remove")
        click("#basket .close")
        click("#saved")
        wait("document.querySelectorAll('.saved-item').length === 2")
        click(".saved-actions button:last-child")
        wait("!document.querySelector('#collection section')")
        click("#library .close")

    def check_discovery(self, cdp):
        def click(selector):
            cdp.eval_js(f"document.querySelector('{selector}').click()")

        def wait(expression):
            _wait_until(lambda: cdp.eval_js(expression), label=expression)

        wait("document.querySelectorAll('#grid article').length===12")
        for width in (1440,768,375):
            cdp.call("Emulation.setDeviceMetricsOverride", {
                "width": width, "height": 940, "deviceScaleFactor": 1, "mobile": False,
            })
            self.assertTrue(cdp.eval_js("document.documentElement.scrollWidth <= innerWidth"))
            if destination := os.environ.get("AMOCART_SCREENSHOTS"):
                cdp.eval_js("Promise.all(document.getAnimations().map(a=>a.finished)).then(()=>true)")
                picture = cdp.call("Page.captureScreenshot", {"format":"png"})
                (Path(destination)/f"discover-{width}.png").write_bytes(base64.b64decode(picture["data"]))
        top_hits = cdp.eval_js("""
            (async () => {
              const {nearest} = await import('/static/vision.js');
              const sheet = new Image();
              sheet.src = '/static/objects.jpg';
              await sheet.decode();
              const canvas = document.createElement("canvas");
              canvas.width=canvas.height=160;
              const ctx = canvas.getContext('2d');
              const hits=[];
              for (let i=0;i<8;i++){
                const w=sheet.width/4, h=sheet.height/2;
                ctx.filter='brightness(95%)';
                ctx.drawImage(sheet,(i%4)*w+8,Math.floor(i/4)*h+8,w-16,h-16,0,0,160,160);
                hits.push((await nearest(canvas))[0]?.art);
              }
              return hits;
            })()
        """)
        self.assertEqual(top_hits, list(range(8)))
        self.assertTrue(cdp.eval_js("typeof document.querySelector('#photo-find').onclick === 'function'"))
        root = cdp.call("DOM.getDocument")["root"]
        picker = cdp.call("DOM.querySelector", {"nodeId": root["nodeId"], "selector": "#photo-file"})
        photo = Path(__file__).resolve().parents[1] / "static" / "loft.jpg"
        cdp.call("DOM.setFileInputFiles", {"nodeId": picker["nodeId"], "files": [str(photo)]})
        wait("document.querySelectorAll('#body .line').length === 3")
        click("#close")
        click(".first")
        wait("document.querySelector('#body').textContent.includes('Headphones')")
        click("#close")
        click("#next")
        click(".first")
        wait("document.querySelector('#body').textContent.includes('Riviera')")
        click("#body .heart")
        wait("document.querySelector('#body .heart').getAttribute('aria-pressed')==='true'")
        click("#body .ink")
        wait("document.querySelector('#panel-title').textContent==='Your bag'")
        click("#close")
        cdp.call("Page.reload")
        wait("document.querySelector('#count')?.textContent==='1'")
        click("#saved")
        wait("document.querySelector('#body').textContent.includes('Riviera')")
        click("#close")
        click("#shop")
        wait("document.querySelectorAll('#body .line').length===4")
        click("#close")
        click("#find")
        cdp.eval_js("document.querySelector('#q').value='beach bag under 2000';document.querySelector('#search').requestSubmit()")
        wait("document.querySelector('#grid strong')?.textContent.includes('raffia')")

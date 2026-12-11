"""Records the demo (local screen capture; no generative video)."""
import pathlib, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "demo"; OUT.mkdir(exist_ok=True)
CAP = """(t)=>{let e=document.getElementById('cap');if(!e){e=document.createElement('div');e.id='cap';
e.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:9999;background:rgba(30,27,75,.94);color:#eef2ff;font:500 21px/1.5 "Pretendard","Apple SD Gothic Neo",sans-serif;padding:14px 26px';document.body.appendChild(e);}e.innerHTML=t;}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1280, "height": 720}, record_video_dir=str(OUT), record_video_size={"width": 1280, "height": 720})
    pg = ctx.new_page(); pg.goto((ROOT / "index.html").as_uri()); pg.wait_for_timeout(500)
    def cap(t, w): pg.evaluate(CAP, t); time.sleep(w)
    cap("<b>자리이음 (Jari)</b> — a seating chart that keeps the rules a teacher actually cares about.", 8)
    cap("Every term, the same ten minutes: who needs the front, which two must sit apart, who works best together.", 7)
    pg.wait_for_timeout(1500)
    cap("Each student carries rules: 앞자리 (needs the front), 통로 (aisle), 짝 (buddy), 분리 (keep apart). They are visible on the seat.", 10)
    pg.wait_for_timeout(2500)
    pg.click("#randBtn"); pg.wait_for_timeout(1500)
    rs = pg.locator("#score").inner_text()
    cap(f"A random arrangement scores <b>{rs}</b>. The score is a penalty — lower is better — so every point is a rule being broken.", 9)
    cap("Optimise: 6,000 swaps with simulated annealing. It accepts a worse swap early, then settles.", 8)
    pg.click("#optBtn"); pg.wait_for_timeout(2500)
    os_ = pg.locator("#score").inner_text(); vn = pg.locator("#vCount").inner_text()
    cap(f"<b>{os_}</b> — and the panel lists the {vn} it could not satisfy, by name, instead of hiding them.", 10)
    pg.wait_for_timeout(3000)
    cap("Click two seats to swap. Lock a seat and the optimiser leaves it alone — for the student who must stay at the front.", 8)
    pg.locator(".lock").nth(0).click(); pg.wait_for_timeout(800)
    pg.locator(".seat").nth(0).click(); pg.wait_for_timeout(500)
    pg.locator(".seat").nth(6).click(); pg.wait_for_timeout(1200)
    cap("The same roster always gives the same plan, so a teacher can check it before the class walks in.", 7)
    pg.wait_for_timeout(1200)
    cap("Plain HTML and JavaScript, no dependencies, no server, nothing leaves the browser.<br><span style='font-size:16px;color:#c7c9f5'>github.com/hadangs516/jari · hadangs516.github.io/jari</span>", 12)
    ctx.close(); b.close()
print("recorded")

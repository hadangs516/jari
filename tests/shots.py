import pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "screenshots"; OUT.mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1360, "height": 1000}, device_scale_factor=2)
    pg.goto((ROOT / "index.html").as_uri()); pg.wait_for_timeout(300)
    pg.screenshot(path=str(OUT / "01-before.png"), full_page=True)
    pg.click("#optBtn"); pg.wait_for_timeout(700)
    pg.screenshot(path=str(OUT / "02-optimised.png"), full_page=True)
    pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(200)
    pg.screenshot(path=str(OUT / "03-mobile.png"), full_page=True)
    b.close()
print("ok")

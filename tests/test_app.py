"""자리이음 page tests. python3 tests/test_app.py"""
import pathlib
import sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else " — " + str(detail)))


def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page(viewport={"width": 1280, "height": 900})
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto((ROOT / "index.html").as_uri())
        page.wait_for_timeout(300)

        check("12 seats for 3×4", page.locator(".seat").count() == 12, page.locator(".seat").count())
        check("every seat holds a name", page.locator(".seat .name").count() == 12)
        start = int(page.locator("#score").inner_text())
        check("starting score is reported", start > 0, start)

        # Manual swap
        before = page.locator(".seat").nth(0).inner_text()
        page.locator(".seat").nth(0).click()
        check("first seat is selected", "sel" in (page.locator(".seat").nth(0).get_attribute("class") or ""))
        page.locator(".seat").nth(5).click()
        page.wait_for_timeout(150)
        after = page.locator(".seat").nth(0).inner_text()
        check("clicking two seats swaps them", before != after, f"{before!r} -> {after!r}")

        # Lock
        page.locator(".lock").nth(2).click()
        page.wait_for_timeout(100)
        locked_name = page.locator(".seat").nth(2).inner_text()
        check("lock toggles", "locked" in (page.locator(".seat").nth(2).get_attribute("class") or ""))

        # Optimise
        page.click("#optBtn")
        page.wait_for_timeout(600)
        opt = int(page.locator("#score").inner_text())
        rand = int(page.locator("#randScore").inner_text())
        check("optimised score is shown", page.locator("#optScore").inner_text() != "—")
        check("optimiser does not increase the score", opt <= start, f"{start} -> {opt}")
        check("optimised beats random", opt < rand, f"opt {opt} vs random {rand}")
        check("locked seat keeps its student after optimising",
              page.locator(".seat").nth(2).inner_text()[:2] == locked_name[:2],
              f"{locked_name!r} vs {page.locator('.seat').nth(2).inner_text()!r}")

        # Violations list describes what is left
        v_text = page.locator("#violations").inner_text()
        check("violations panel explains the leftovers", len(v_text) > 2, v_text[:60])

        # Random button
        page.click("#randBtn")
        page.wait_for_timeout(300)
        check("random layout scores worse or equal", int(page.locator("#score").inner_text()) >= opt)

        # Grid resize
        page.select_option("#rows", "4")
        page.select_option("#cols", "5")
        page.wait_for_timeout(300)
        check("resizing redraws the board", page.locator(".seat").count() == 20, page.locator(".seat").count())

        # Rename a student
        page.fill('#roster input[data-i="0"]', "테스트")
        page.dispatch_event('#roster input[data-i="0"]', "change")
        page.wait_for_timeout(200)
        check("renaming updates the board", "테스트" in page.locator("#board").inner_text())

        page.set_viewport_size({"width": 360, "height": 780})
        page.wait_for_timeout(200)
        check("no horizontal overflow at 360px", page.evaluate("document.documentElement.scrollWidth <= 361"), page.evaluate("document.documentElement.scrollWidth"))
        check("no console errors", not errors, errors[:2])
        b.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()

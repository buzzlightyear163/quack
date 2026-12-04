import sys, asyncio
from playwright.async_api import async_playwright
async def main(times):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width":1920,"height":1080})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("file:///home/claude/quack/grafik/video/launch.html")
        await pg.evaluate("window.READY")
        for t in times:
            await pg.evaluate(f"render({t})")
            await pg.screenshot(path=f"/home/claude/scratch/f_{t}.jpg", type="jpeg", quality=85)
        print(errs)
        await b.close()
asyncio.run(main([float(x) for x in sys.argv[1:]]))

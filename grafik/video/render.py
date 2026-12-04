import asyncio, subprocess, os
from playwright.async_api import async_playwright
FPS = 30
SCENES = [(0, 3.6), (3.6, 6.8), (6.8, 11.4), (11.4, 14.2), (14.2, 17.6), (17.6, 21.3)]
ENC = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS)]
async def main():
    os.makedirs("parts", exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1920, "height": 1080})
        await pg.goto("file:///home/claude/quack/grafik/video/launch.html")
        await pg.evaluate("window.READY")
        for i, (a, z) in enumerate(SCENES):
            tmp, out = f"parts/s{i}.tmp.mp4", f"parts/s{i}.mp4"
            ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-", *ENC, tmp], stdin=subprocess.PIPE)
            for f in range(round(a * FPS), round(z * FPS)):
                await pg.evaluate(f"render({f / FPS})")
                ff.stdin.write(await pg.screenshot(type="jpeg", quality=92))
            ff.stdin.close()
            if ff.wait() == 0:
                os.replace(tmp, out); print("scene", i, "ok")
            else:
                raise SystemExit(f"scene {i} failed")
        await b.close()
    with open("parts/list.txt", "w") as fh:
        fh.write("".join(f"file 's{i}.mp4'\n" for i in range(len(SCENES))))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "parts/list.txt", "-c", "copy", "-movflags", "+faststart", "QUACK-launch.tmp.mp4"], check=True)
    os.replace("QUACK-launch.tmp.mp4", "QUACK-launch.mp4")
asyncio.run(main())

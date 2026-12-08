import asyncio
from harness import *
from test_parity import SETUP
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p)
        for name, style, extra in [("dropcap_avatar", {"font": "serif", "bodyMode": "dropcap", "background": "#202b3b", "color": "#e3e8ef", "speakerMode": "inline", "width": 720}, {"avatar": True, "photos": True, "marks": True})]:
            await pg.evaluate(SETUP, [style, extra])
            one, _ = await export_png(pg, scale=1)
            for sc in (2, 3):
                big, f = await export_png(pg, scale=sc)
                down = big.resize(one.size, Image.LANCZOS)
                same, frac, mean = diff(one, down)
                # content must fill the canvas: ink present in the right half and bottom part
                arr = np.asarray(big.convert('L')).astype(int)
                bg = arr[2, 2]
                ink_cols = np.nonzero((np.abs(arr - bg) > 40).any(axis=0))[0]
                print(f"{name} x{sc}: size={big.size} vs 1x={one.size} downscaled-diff={frac:.4f} rightmost-ink={ink_cols.max()}/{big.size[0]}")
                big.save(f"out/scale_{sc}.png")
        print('errors', [e for e in errors if '404' not in e])
        await b.close()
asyncio.run(main())

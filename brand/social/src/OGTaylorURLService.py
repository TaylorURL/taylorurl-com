"""Draws taylorurl.com's share card, measured off the original hand-drawn public/og.png.

OGTaylorwebsiteService.py reuses this layout. Run: python3 brand/social/src/OGTaylorURLService.py public/og.png
"""

import sys

from PIL import Image, ImageDraw

from BrandDrawingService import BLUE_BRIGHT, SLAB, SLAB_INK, SS, Canvas, font

W, H = 1200, 630

# Measured off the original card: the footer hairline runs 84 to 1116; grid lines every 96px.
MARGIN = 84
GRID = 96

# What the bottom-right glow adds to the ground, not the colour it reaches. The smootherstep
# falloff matches the original card within about three levels.
GLOW = (12, 27, 64)
GLOW_RX, GLOW_RY = 1000, 650


def ground():
    """The slab and its corner glow, at delivered size."""
    im = Image.new("RGB", (W, H), SLAB)
    px = im.load()
    for y in range(H):
        dy = ((H - 1 - y) / GLOW_RY) ** 2
        for x in range(W):
            dx = ((W - 1 - x) / GLOW_RX) ** 2
            u = 1 - (dx + dy) ** 0.5
            if u <= 0:
                continue
            t = u * u * u * (u * (u * 6 - 15) + 10)
            px[x, y] = tuple(min(255, round(base + lift * t))
                             for base, lift in zip(SLAB, GLOW))
    return im


def chassis(reach, url):
    """A card with all its shared layout. Each card passes in its place line and its domain."""
    c = Canvas(W, H)
    c.im.paste(ground().resize((W * SS, H * SS), Image.BICUBIC), (0, 0))
    c.d = ImageDraw.Draw(c.im, "RGBA")

    # The drawing sheet behind everything, from the top left corner so a line
    # falls on the margin's own multiple rather than near it.
    c.grid(GRID, SLAB_INK, 0.065)

    c.rect(MARGIN, 88, 47, 2, fill=BLUE_BRIGHT)
    c.rich(
        151,
        97,
        [("TAYLORURL LLC", BLUE_BRIGHT), (f" · {reach}", SLAB_INK)],
        font(21, "medium", mono=True),
        tracking=0.18,
    )

    # Only the domain differs between the two sites' footers.
    c.rect(MARGIN, 502, W - MARGIN * 2 + 1, 1, fill=SLAB_INK)
    c.wordmark(MARGIN, 578, 44, SLAB_INK)
    c.text(
        W - MARGIN,
        577,
        url,
        font(26, "regular", mono=True),
        fill=SLAB_INK,
        tracking=0.03,
        anchor="rs",
    )
    return c


def build(path):
    c = chassis("BAYTOWN, TX", "taylorurl.com")

    # What the studio sells, in two lines, opening on 176 and closing on the
    # baseline at 343.
    head = font(92, "semibold")
    for i, line in enumerate(("Real websites", "for local businesses")):
        c.text(MARGIN, 243 + i * 100, line, head, fill=SLAB_INK, tracking=-0.02)

    # The same words as this image's alt text in `lib/constants/site/SiteRegistryConstants.js`.
    sub = font(28, "regular")
    for i, line in enumerate((
        "Design, build, hosting, and getting found on Google,",
        "for shops and trades around Baytown and Houston.",
    )):
        c.text(MARGIN, 406 + i * 40, line, sub, fill=SLAB_INK)

    return c.save(path)


if __name__ == "__main__":
    print(build(sys.argv[1]))

"""Draws taylor.website's share card on the studio card's exact layout, with this site's own words.
Usage: python3 brand/social/src/OGTaylorwebsiteService.py public/og-taylorwebsite.png"""

import sys

from OGTaylorURLService import MARGIN, chassis
from BrandDrawingService import BLUE_BRIGHT, SLAB_INK, font


def build(path):
    c = chassis("COMPANIES ANYWHERE", "taylor.website")

    # Three headline lines, one per service, sized and placed so the block starts and ends where the
    # studio card's does and the two cards look equally heavy.
    head = font(92, "semibold")
    for i, line in enumerate(("Software built.", "Tracking fixed.")):
        c.text(MARGIN, 243 + i * 100, line, head, fill=SLAB_INK, tracking=-0.02)
    c.text(MARGIN, 443, "Outbound run.", head, fill=BLUE_BRIGHT, tracking=-0.02)

    return c.save(path)


if __name__ == "__main__":
    print(build(sys.argv[1]))

#!/usr/bin/env python3
"""Clears the flat ground around a reviewer's mark in place, starting from its border.
A mark whose border is not one colour is left alone. Usage: KeyMarkService.py <mark>.png (needs Pillow)"""
import sys
from collections import Counter, deque

from PIL import Image

# How far a pixel may sit from the ground colour, per channel, and still be ground. Compressed
# icons turn a flat white into a spread of near-whites.
TOLERANCE = 12

# The band of blended edge pixels keeps the drawing's share and loses the ground's; a hard edge
# would leave a fringe the colour of the removed square.
SOFT = 64

# The share of the border that has to be the ground colour before the border
# is read as one. A mark drawn to its own edge fails this and is left as it is.
FLAT = 0.9


def distance(pixel, ground):
    return max(abs(pixel[channel] - ground[channel]) for channel in range(3))


def key(path):
    image = Image.open(path).convert('RGBA')
    width, height = image.size
    pixels = image.load()
    border = [(x, y) for x in range(width) for y in (0, height - 1)]
    border += [(x, y) for y in range(height) for x in (0, width - 1)]
    opaque = [pixels[x, y] for x, y in border if pixels[x, y][3] > 0]
    if not opaque:
        return f'left {path}: its ground is already clear'
    ground = Counter(pixel[:3] for pixel in opaque).most_common(1)[0][0]
    flat = sum(1 for pixel in opaque if distance(pixel, ground) <= TOLERANCE) / len(border)
    if flat < FLAT:
        return f'left {path}: its border is not one colour'

    seen = bytearray(width * height)
    queue = deque(border)
    cleared = 0
    while queue:
        x, y = queue.popleft()
        if not (0 <= x < width and 0 <= y < height):
            continue
        at = y * width + x
        if seen[at]:
            continue
        seen[at] = 1
        pixel = pixels[x, y]
        if pixel[3] > 0:
            apart = distance(pixel, ground)
            if apart > TOLERANCE:
                if apart < SOFT:
                    share = (apart - TOLERANCE) / (SOFT - TOLERANCE)
                    pixels[x, y] = (pixel[0], pixel[1], pixel[2], round(pixel[3] * share))
                continue
            pixels[x, y] = (pixel[0], pixel[1], pixel[2], 0)
            cleared += 1
        queue.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    image.save(path, optimize=True)
    return f'keyed {path}: {cleared} pixels of {ground} cleared'


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('usage: KeyMarkService.py <png>')
    print(key(sys.argv[1]))

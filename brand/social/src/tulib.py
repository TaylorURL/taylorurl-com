"""Drawing tools for the TaylorURL social images. Drawn at twice size and scaled down, since this
Pillow build has no kerning or hinting. Colours and sizes match the site's custom properties."""

from PIL import Image, ImageDraw, ImageFont

SS = 2

SRC = __file__.rsplit("/", 1)[0]

PAPER = (240, 238, 230)
INK = (20, 20, 19)
BLUE = (26, 78, 216)
BLUE_BRIGHT = (92, 140, 255)
SLAB = (31, 30, 29)
SLAB_INK = (240, 238, 230)

WEIGHTS = {
    "thin": 100, "extralight": 200, "light": 300, "regular": 400,
    "medium": 500, "semibold": 600, "bold": 700, "extrabold": 800, "black": 900,
}

_cache = {}


def font(size, weight="regular", mono=False):
    """A Geist instance at one weight, sized in delivered pixels."""
    key = (round(size * SS), weight, mono)
    if key not in _cache:
        path = f"{SRC}/geist-{'mono-' if mono else ''}variable.ttf"
        f = ImageFont.truetype(path, key[0])
        f.set_variation_by_axes([WEIGHTS[weight]])
        _cache[key] = f
    return _cache[key]


def ink(color, alpha):
    return color + (int(round(alpha * 255)),)


class Canvas:
    """One image, drawn in delivered-pixel coordinates."""

    def __init__(self, w, h, ground=PAPER):
        self.w, self.h = w, h
        self.im = Image.new("RGB", (w * SS, h * SS), ground)
        self.d = ImageDraw.Draw(self.im, "RGBA")

    def rect(self, x, y, w, h, fill=None, outline=None, width=1, radius=0):
        box = [x * SS, y * SS, (x + w) * SS - 1, (y + h) * SS - 1]
        if radius:
            self.d.rounded_rectangle(box, radius * SS, fill=fill,
                                     outline=outline, width=max(1, round(width * SS)))
        else:
            self.d.rectangle(box, fill=fill, outline=outline,
                             width=max(1, round(width * SS)))

    def line(self, x1, y1, x2, y2, fill, width=1):
        self.d.line([x1 * SS, y1 * SS, x2 * SS, y2 * SS], fill=fill,
                    width=max(1, round(width * SS)))

    def rule(self, x, y, w, color=INK, alpha=0.12, width=1):
        """A hairline. Under a pixel wide it is drawn as alpha, not as nothing."""
        self.d.rectangle([x * SS, y * SS, (x + w) * SS - 1,
                          y * SS + max(1, round(width * SS)) - 1], fill=ink(color, alpha))

    def measure(self, s, f, tracking=0.0):
        """Advance width of a string, including the tracking `text` will apply."""
        if not s:
            return 0.0
        w = sum(f.getlength(c) for c in s) + tracking * f.size * (len(s) - 1)
        return w / SS

    def text(self, x, y, s, f, fill=INK, tracking=0.0, anchor="ls"):
        """Draws a tracked string in delivered pixels. `anchor` is l, m or r; y is the baseline."""
        w = self.measure(s, f, tracking) * SS
        px = x * SS
        if anchor[0] == "m":
            px -= w / 2
        elif anchor[0] == "r":
            px -= w
        step = tracking * f.size
        for c in s:
            self.d.text((px, y * SS), c, font=f, fill=fill, anchor="ls")
            px += f.getlength(c) + step
        return w / SS

    def rich(self, x, y, parts, f, tracking=0.0, anchor="ls", default=INK):
        """One line built from (string, colour) runs, tracked as a whole."""
        total = sum(self.measure(s, f, tracking) for s, _ in parts)
        total += tracking * f.size * (len(parts) - 1) / SS
        px = x
        if anchor[0] == "m":
            px -= total / 2
        elif anchor[0] == "r":
            px -= total
        for s, color in parts:
            px += self.text(px, y, s, f, fill=color or default, tracking=tracking)
            px += tracking * f.size / SS
        return total

    def grid(self, step, color=INK, alpha=0.045, origin=(0, 0)):
        """The drawing-sheet grid the site runs behind its sections."""
        x = origin[0]
        while x <= self.w:
            self.rule_v(x, 0, self.h, color, alpha)
            x += step
        y = origin[1]
        while y <= self.h:
            self.rule(0, y, self.w, color, alpha)
            y += step

    def rule_v(self, x, y, h, color=INK, alpha=0.12, width=1):
        self.d.rectangle([x * SS, y * SS, x * SS + max(1, round(width * SS)) - 1,
                          (y + h) * SS - 1], fill=ink(color, alpha))

    def wordmark(self, x, y, height, color=BLUE, anchor="l"):
        """The wordmark, cropped and recoloured. `y` is the baseline; the y descends below it."""
        mark, base = _wordmark(color)
        w = round(height * mark.width / mark.height)
        px = round(x * SS)
        if anchor == "m":
            px -= round(w * SS / 2)
        elif anchor == "r":
            px -= round(w * SS)
        img = mark.resize((round(w * SS), round(height * SS)), Image.LANCZOS)
        self.im.paste(img, (px, round((y - height * base) * SS)), img)
        return w

    def save(self, path):
        out = self.im.resize((self.w, self.h), Image.LANCZOS)
        out.save(path, "PNG", optimize=True)
        return path


_mark_cache = {}


def _wordmark(color):
    """The logo from `public/`, cut to its ink and filled with one colour; the PNG has a halo."""
    if color in _mark_cache:
        return _mark_cache[color]
    im = Image.open(f"{SRC}/../../../public/images/TaylorURL-Logo.png").convert("RGBA")
    alpha = im.getchannel("A").point(lambda v: 0 if v < 90 else 255)
    im.putalpha(alpha)
    im = im.crop(alpha.getbbox())
    flat = Image.new("RGBA", im.size, color + (255,))
    flat.putalpha(im.getchannel("A"))

    # Where the baseline falls in the crop, found rather than assumed: reading
    # up from the bottom, the first row carrying more than the descender alone.
    rows = [sum(1 for x in range(flat.width) if flat.getpixel((x, y))[3] > 0)
            for y in range(flat.height)]
    floor = rows[-1] * 3
    base = next((y for y in range(flat.height - 1, 0, -1) if rows[y] > floor),
                flat.height - 1) / flat.height

    _mark_cache[color] = (flat, base)
    return _mark_cache[color]

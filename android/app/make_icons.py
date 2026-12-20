# Android launcher icons for INDI CITY, made from the game's own icons (game/icons).
#   python3 android/app/make_icons.py game/icons android/app/src/main/res   (from the repository root; needs Pillow)
# Adaptive icon (every Android this app runs on uses it): the full picture as the 108dp layer;
# the launcher shows its middle 72dp, and the name sits inside the 66dp safe circle.
# Also a one-colour layer for themed icons, and plain PNG icons for tools that cannot read adaptive ones.
import sys
from PIL import Image, ImageChops, ImageFilter
SRC, RES = sys.argv[1], sys.argv[2]
DENS = {"mdpi": 1.0, "hdpi": 1.5, "xhdpi": 2.0, "xxhdpi": 3.0, "xxxhdpi": 4.0}
full = Image.open(SRC + "/icon-maskable-512.png").convert("RGB")      # full-bleed picture
plain = Image.open(SRC + "/icon-512.png").convert("RGBA")              # rounded square, see-through corners

# One-colour layer: the bright parts (the name, the sun, its light on the water) as a white shape,
# with a clear gap around the letters so the name does not run into the sun.
big = full.resize((1024, 1024), Image.LANCZOS)
r, g, b = big.split()
soft = lambda ch, lo, hi: ch.point(lambda v: 0 if v <= lo else 255 if v >= hi else int((v - lo) * 255 / (hi - lo)))
bright = ImageChops.multiply(soft(r, 200, 240), soft(g, 105, 135))        # name + sun + light on the water
letters = ImageChops.multiply(bright, soft(b, 170, 220))                  # the white name only
gap = letters.filter(ImageFilter.MaxFilter(27)).filter(ImageFilter.GaussianBlur(1.5))
sun = ImageChops.multiply(ImageChops.subtract(bright, letters), ImageChops.invert(gap))
floor = letters.point(lambda v: 255 if v > 128 else 0).getbbox()[3] + 13  # nothing of the sun beside or above the name
sun.paste(0, (0, 0, sun.size[0], floor))
mask = ImageChops.lighter(letters, sun)
mono_big = Image.merge("RGBA", (Image.new("L", big.size, 255),) * 3 + (mask,))

for name, k in DENS.items():
    d = "%s/mipmap-%s" % (RES, name)
    import os; os.makedirs(d, exist_ok=True)
    layer = round(108 * k)
    full.resize((layer, layer), Image.LANCZOS).save(d + "/ic_launcher_foreground.png", optimize=True)
    mono_big.resize((layer, layer), Image.LANCZOS).save(d + "/ic_launcher_monochrome.png", optimize=True)
    legacy = round(48 * k)
    plain.resize((legacy, legacy), Image.LANCZOS).save(d + "/ic_launcher.png", optimize=True)
print("corner colour", full.getpixel((2, 2)))

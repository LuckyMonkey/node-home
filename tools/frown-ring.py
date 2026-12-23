#!/usr/bin/env python3
"""Draw the Frown badge's text ring (fridge.run front page) as a PNG: "WANT TO KNOW WHAT" upright over the top and
"MAKES US FROWN?" continuing clockwise round the bottom, so it hangs upside down until the ring turns half a turn.
CSS rotates the picture; no live text. Usage: tools/frown-ring.py [out.png]  (default frown-ring.png, 3x of 172 px)."""
import math, sys
import cairo

S = 3                      # pixels per CSS pixel
SIZE = 172 * S
R = 61.5 * S               # baseline radius: the letters stand on the face's rim and point outward
FONT, PX = "Ubuntu", 14.5 * S
TRACK = 0.9 * S            # extra space between letters

def ring(ctx, text, centre_deg):
    ctx.select_font_face(FONT, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    ctx.set_font_size(PX)
    widths = [ctx.text_extents(c).x_advance + TRACK for c in text]
    total = sum(widths) - TRACK
    a = math.radians(centre_deg) - (total / R) / 2          # start angle, running clockwise
    for c, w in zip(text, widths):
        mid = a + (w - TRACK) / 2 / R
        ctx.save()
        ctx.translate(SIZE / 2 + R * math.cos(mid), SIZE / 2 + R * math.sin(mid))
        ctx.rotate(mid + math.pi / 2)                          # tangent, letter tops pointing away from the centre
        ctx.move_to(-(w - TRACK) / 2, 0)
        ctx.text_path(c)
        ctx.restore()
        a += w / R

surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, SIZE, SIZE)
ctx = cairo.Context(surface)
ring(ctx, "WANT TO KNOW WHAT", -90)
ring(ctx, "MAKES US FROWN?", 90)
path = ctx.copy_path()
ctx.set_line_join(cairo.LINE_JOIN_ROUND)
ctx.set_source_rgb(0x1d / 255, 0x1d / 255, 0x1f / 255); ctx.set_line_width(3.2 * S); ctx.stroke()
ctx.append_path(path)
ctx.set_source_rgb(1, 0xd6 / 255, 0x0a / 255); ctx.fill()
surface.write_to_png(sys.argv[1] if len(sys.argv) > 1 else "frown-ring.png")

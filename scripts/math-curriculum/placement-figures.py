#!/usr/bin/env python3
"""Build Queue 831 and 832: each question picture shows only the figure, model or shape the question is about, and
never the question's own words. Boxes are in pixels of the full crop that placement-bank.py makes (its size is
stored too, so running this twice never crops twice). placement-bank.py calls it last.
"""
import json, os
from PIL import Image, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
IMG = os.path.join(ROOT, 'public', 'math-placement')
BOXES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'placement-figures.json')))
PAD = 14

def main():
    for pid, spec in BOXES.items():
        p = os.path.join(IMG, pid + '.png')
        im = Image.open(p).convert('RGB')
        if list(im.size) != spec['full']:
            continue  # already cut to its figure
        x0, y0, x1, y1 = spec['box']
        part = im.crop((max(0, x0), max(0, y0), min(im.width, x1), min(im.height, y1)))
        # trim the white edge, then a little even margin
        bg = Image.new('RGB', part.size, (255, 255, 255))
        diff = ImageChops.difference(part, bg).convert('L').point(lambda v: 255 if v > 40 else 0)
        bb = diff.getbbox()
        if bb:
            part = part.crop(bb)
        out = Image.new('RGB', (part.width + 2 * PAD, part.height + 2 * PAD), (255, 255, 255))
        out.paste(part, (PAD, PAD))
        out.save(p, optimize=True)
        print(pid, im.size, '->', out.size)

if __name__ == '__main__':
    main()

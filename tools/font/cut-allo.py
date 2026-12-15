#!/usr/bin/env python3
"""
Cut the site's text font from the released Allo variable file.

    python3 tools/font/cut-allo.py <AlloVariable.woff2 or .ttf> [--roundness 0]

Needs fonttools and brotli (`pip install fonttools brotli`; a virtual environment is fine).

Allo (https://allo.joshpuckett.me, SIL Open Font License 1.1) is one variable file with three axes:

    wght  100 to 900   weight
    ROND  0 to 100     roundness: 0 Sharp, 50 Friendly (the file's default), 100 Round
    opsz  9 to 32      optical size: Text forms for copy, Display forms for headings; the browser sets it

The released file is about 950 KB, most of it the roundness axis. The site ships a cut: one roundness, the
weights it uses, Latin and the few signs it writes. This script makes that cut and its manifest:

    src/assets/fonts/allo-<name>-latin.woff2   name: sharp (0), friendly (50), round (100), or r<N>
    src/assets/fonts/allo-<name>-latin.json    what the file holds; tests/unit/font.test.ts reads it

Another roundness for the site, or another character, is a new cut: run this again and point the
`@font-face` in src/styles/global.css at the new file. Decks, pictures and films take the released file
itself and set the axes there. DESIGN.md, "Type", has the rules.
"""
import argparse
import hashlib
import io
import json
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'src', 'assets', 'fonts'))

# Weight: body (400) to the page title (800). Change the range here and in the @font-face together.
WEIGHT = (400, 800)

# Latin, as the usual "latin" web subset, and the signs the site writes or may write next:
# arrows, a few math signs, list and control marks.
UNICODES = (
    'U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,'
    'U+2000-206F,U+20AC,U+2122,'
    'U+2190-2193,U+2196-2199,'
    'U+2212,U+2215,U+221E,U+2248,U+2260,U+2264-2265,'
    'U+25A0-25A1,U+25B2,U+25B6,U+25BC,U+25BE,U+25C0,U+25C6,U+25CB,U+25CF,U+2605,U+2713,U+2715,U+2717'
)

# Kerning and marks; ligatures, typed arrows and contextual forms (on by default in a browser); tabular
# figures (every time and count on the site); capital forms and the slashed zero.
# Left in the released file only: single-storey a, open figures, fractions, superscripts (ss01 to ss03,
# cv01 to cv05, frac, sups, subs, numr, dnom).
FEATURES = ['kern', 'mark', 'mkmk', 'ccmp', 'locl', 'calt', 'liga', 'clig', 'tnum', 'case', 'zero']

NAMES = {0: 'sharp', 50: 'friendly', 100: 'round'}


def code_points(spec):
    points = []
    for part in spec.split(','):
        first, _, last = part.replace('U+', '').partition('-')
        points += range(int(first, 16), int(last or first, 16) + 1)
    return points


def as_ranges(points):
    """[32, 33, 34, 160] -> 'U+0020-0022,U+00A0'"""
    parts, start, previous = [], None, None
    for point in sorted(points) + [None]:
        if start is None:
            start = previous = point
        elif point is not None and point == previous + 1:
            previous = point
        else:
            parts.append('U+%04X' % start if start == previous else 'U+%04X-%04X' % (start, previous))
            start = previous = point
    return ','.join(parts)


def main():
    parser = argparse.ArgumentParser(description='Cut the site\'s text font from the released Allo variable file.')
    parser.add_argument('source', help='AlloVariable.woff2 or AlloVariable.ttf from the release')
    parser.add_argument('--roundness', type=int, default=0, help='0 Sharp (the site), 50 Friendly, 100 Round')
    args = parser.parse_args()
    if not 0 <= args.roundness <= 100:
        sys.exit('roundness runs from 0 to 100')

    source = open(args.source, 'rb').read()
    # recalcTimestamp off: the same source gives the same bytes on any day.
    font = TTFont(io.BytesIO(source), recalcTimestamp=False)
    axes = {axis.axisTag: (axis.minValue, axis.maxValue) for axis in font['fvar'].axes}
    if set(axes) != {'wght', 'ROND', 'opsz'}:
        sys.exit('not the Allo variable file: axes %s' % sorted(axes))
    version = font['name'].getDebugName(5).replace('Version ', '')

    # Characters and features first, then the axes: the subsetter wants the variations of every glyph in place.
    options = subset.Options()
    options.layout_features = FEATURES
    options.name_IDs = ['*']  # the copyright and licence lines stay in the file
    options.name_languages = ['*']
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=code_points(UNICODES))
    subsetter.subset(font)
    font = instancer.instantiateVariableFont(font, {'ROND': args.roundness, 'wght': WEIGHT})

    left = {axis.axisTag: [int(axis.minValue), int(axis.maxValue)] for axis in font['fvar'].axes}
    if 'ROND' in left or left.get('wght') != list(WEIGHT):
        sys.exit('the cut kept the wrong axes: %s' % left)

    font.flavor = 'woff2'
    buffer = io.BytesIO()
    font.save(buffer)
    data = buffer.getvalue()

    name = NAMES.get(args.roundness, 'r%d' % args.roundness)
    file = 'allo-%s-latin.woff2' % name
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, file), 'wb') as out:
        out.write(data)
    manifest = {
        'family': 'Allo',
        'version': version,
        'source': {'file': os.path.basename(args.source), 'sha256': hashlib.sha256(source).hexdigest()},
        'file': file,
        'bytes': len(data),
        'sha256': hashlib.sha256(data).hexdigest(),
        'axes': {'ROND': args.roundness, 'wght': left['wght'], 'opsz': left['opsz']},
        'features': FEATURES,
        'glyphs': len(font.getGlyphOrder()),
        'unicodeRange': as_ranges(font.getBestCmap().keys()),
    }
    with open(os.path.join(OUT, file.replace('.woff2', '.json')), 'w') as out:
        json.dump(manifest, out, indent=2)
        out.write('\n')
    print('%s: %d bytes, %d glyphs, axes %s' % (file, len(data), manifest['glyphs'], manifest['axes']))


if __name__ == '__main__':
    main()

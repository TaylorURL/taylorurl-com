#!/usr/bin/env python3
"""Cuts the two Geist fonts down to the characters and features the site uses, for a fast paint.
Usage: FontSubsetService.py <upstream-dir> [--check]; FontCoverageCheckService.js guards the result."""

import argparse
import pathlib
import subprocess
import sys
import tempfile

FACES = ('geist-variable.woff2', 'geist-mono-variable.woff2')

UNICODES = (
    'U+0020-007E',  # Basic Latin
    'U+00A0-00FF',  # Latin-1 Supplement
    'U+0100-017F',  # Latin Extended-A
    'U+02B0-02FF',  # Spacing Modifier Letters
    'U+0300-036F',  # Combining Diacritical Marks
    'U+2000-206F',  # General Punctuation
    'U+2070-209F',  # Superscripts and Subscripts
    'U+20A0-20BF',  # Currency Symbols
    'U+2122',  # Trade mark sign
    'U+2190-21FF',  # Arrows
    'U+2212',  # Minus sign
    'U+2260',  # Not equal to
    'U+2264-2265',  # Less/greater than or equal to
    'U+25CA',  # Lozenge
    'U+FB00-FB04',  # Latin ligatures
)

FEATURES = (
    'ccmp', 'locl', 'liga', 'clig', 'calt', 'rlig', 'kern', 'mark', 'mkmk',
    'ss01', 'ss02', 'tnum', 'pnum', 'case', 'frac', 'numr', 'dnom', 'sups',
    'subs', 'sinf', 'ordn', 'dlig',
)


def subset(source: pathlib.Path, target: pathlib.Path) -> None:
    subprocess.run(
        [
            'pyftsubset',
            str(source),
            f'--output-file={target}',
            '--flavor=woff2',
            f'--unicodes={",".join(UNICODES)}',
            f'--layout-features={",".join(FEATURES)}',
        ],
        check=True,
    )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument('upstream', type=pathlib.Path,
                        help='directory holding the full upstream woff2 files')
    parser.add_argument('--check', action='store_true',
                        help='report what would change, write nothing')
    args = parser.parse_args()

    fonts = pathlib.Path(__file__).resolve().parent.parent.parent / 'public' / 'fonts'
    missing = [f for f in FACES if not (args.upstream / f).is_file()]
    if missing:
        print(f'not in {args.upstream}: {", ".join(missing)}', file=sys.stderr)
        return 1

    with tempfile.TemporaryDirectory() as scratch:
        for face in FACES:
            source = args.upstream / face
            built = pathlib.Path(scratch) / face
            subset(source, built)
            before, after = source.stat().st_size, built.stat().st_size
            cut = 100 * (before - after) / before
            print(f'{face:<28} {before:>7} -> {after:>7} bytes  ({cut:.1f}% off)')
            if not args.check:
                (fonts / face).write_bytes(built.read_bytes())

    return 0


if __name__ == '__main__':
    raise SystemExit(main())

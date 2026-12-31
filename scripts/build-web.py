#!/usr/bin/env python3
"""Build clean production web bundle into dist-web/ without Node.js.

Mirrors the include list in scripts/build-apk.mjs so the exact same files
are used for static hosting (GitHub Pages, tunnels, static hosters) and Capacitor.
"""
import os
import shutil
import sys

INCLUDE = [
    'index.html',
    'styles.css',
    'manifest.webmanifest',
    'sw.js',
    'src',
    'assets',
    'vendor',
]


def build(root=None):
    root = root or os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    dist = os.path.join(root, 'dist-web')
    if os.path.exists(dist):
        shutil.rmtree(dist)
    os.makedirs(dist, exist_ok=True)

    for item in INCLUDE:
        src = os.path.join(root, item)
        dst = os.path.join(dist, item)
        if not os.path.exists(src):
            print(f'Warning: skipped missing item: {item}', file=sys.stderr)
            continue
        if os.path.isdir(src):
            shutil.copytree(src, dst, ignore=shutil.ignore_patterns('__pycache__', '*.pyc'))
        else:
            shutil.copy2(src, dst)

    # Touch .nojekyll in case dist-web is uploaded straight to a GitHub Pages branch
    open(os.path.join(dist, '.nojekyll'), 'w').close()
    return dist


if __name__ == '__main__':
    out = build()
    print(f'dist-web built at {out}')

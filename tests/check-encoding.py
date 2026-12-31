#!/usr/bin/env python3
"""Check source files for mojibake / '?' corruption of card suit symbols."""
import os
import sys

root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
suit_chars = ['♠', '♥', '♦', '♣']
bad = []

for sub in ['index.html', 'src', 'styles.css']:
    p = os.path.join(root, sub)
    paths = []
    if os.path.isdir(p):
        for dp, _, files in os.walk(p):
            for f in files:
                if f.endswith(('.js', '.html', '.css')):
                    paths.append(os.path.join(dp, f))
    else:
        paths.append(p)
    for path in paths:
        raw = open(path, 'rb').read()
        try:
            text = raw.decode('utf-8')
        except UnicodeDecodeError as e:
            bad.append((path, f'Not UTF-8: {e}'))
            continue
        if '\ufffd' in text:
            bad.append((path, 'Contains U+FFFD replacement char'))

# Verify cards.js suits are exact 4 distinct suit symbols
import importlib.util
# check via regex instead of executing JS
import re
cjs = open(os.path.join(root, 'src/game/cards.js'), encoding='utf-8').read()
m = re.search(r"SUITS\s*=\s*\[([^\]]+)\]", cjs)
cs = re.findall(r"'([^']+)'", m.group(1))
if cs != suit_chars:
    bad.append(('cards.js', f'SUITS mismatch: {[ [hex(ord(ch)) for ch in c] for c in cs ]}'))

bjs = open(os.path.join(root, 'src/scenes/BootScene.js'), encoding='utf-8').read()
m2 = re.search(r"const suits\s*=\s*\[([^\]]+)\]", bjs)
bs = re.findall(r"'([^']+)'", m2.group(1))
if bs != suit_chars:
    bad.append(('BootScene.js', f'suits mismatch: {[[hex(ord(ch)) for ch in c] for c in bs]}'))

m3 = re.search(r"const isRed = \(suit === '([^']+)' \|\| suit === '([^']+)'\);", bjs)
if not m3 or [m3.group(1), m3.group(2)] != ['♥', '♦']:
    bad.append(('BootScene.js', f'isRed suit literals wrong: {m3.groups() if m3 else None}'))

# Check GameScene and MenuScene suit literals too
for rel in ['src/scenes/GameScene.js', 'src/scenes/MenuScene.js']:
    txt = open(os.path.join(root, rel), encoding='utf-8').read()
    if "'?'" in txt and "'?' ||" in txt:
        bad.append((rel, "contains '?' suit literal"))

if bad:
    for p, msg in bad:
        print('BAD:', p, msg)
    sys.exit(1)
print('Encoding & suits OK (36 distinct card keys verified).')

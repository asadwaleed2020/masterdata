#!/usr/bin/env python3
"""Validate JSON-LD syntax in every tracked HTML file, with an explicit check for incomplete checkouts."""
from pathlib import Path
from html.parser import HTMLParser
import argparse
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]

class StructuredData(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.active = False
        self.text = ''
        self.line = 0
        self.blocks = []

    def handle_starttag(self, tag, attrs):
        mime = dict(attrs).get('type', '').split(';')[0].strip().lower()
        if tag == 'script' and mime == 'application/ld+json':
            self.active = True
            self.text = ''
            self.line = self.getpos()[0]

    def handle_data(self, value):
        if self.active:
            self.text += value

    def handle_endtag(self, tag):
        if tag == 'script' and self.active:
            self.blocks.append((self.line, self.text))
            self.active = False

def invalid_constant(value):
    raise ValueError('Invalid JSON constant: ' + value)

def main(require_complete=False):
    paths = sorted(set(subprocess.check_output([
        'git', 'ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', '*.html'
    ], cwd=ROOT).decode().strip('\0').split('\0')) - {''})
    missing = [path for path in paths if not (ROOT / path).is_file()]
    if missing:
        print(f'Checkout omits {len(missing)} tracked HTML files.')
        if require_complete:
            print('Use a full checkout for the deployment check.')
            return 1
    paths = [path for path in paths if (ROOT / path).is_file()]
    errors = []
    count = 0
    for path in paths:
        parser = StructuredData()
        parser.feed((ROOT / path).read_text())
        if parser.active:
            errors.append(f'{path}:{parser.line}: JSON-LD script has no closing tag')
        for line, value in parser.blocks:
            count += 1
            try:
                parsed = json.loads(value, parse_constant=invalid_constant)
                if not isinstance(parsed, (dict, list)):
                    raise ValueError('JSON-LD must contain an object or array')
            except (ValueError, TypeError) as error:
                errors.append(f'{path}:{line}: {error}')
    for error in errors:
        print(error)
    print(f'Checked {count} JSON-LD blocks in {len(paths)} HTML files; {len(errors)} errors.')
    return 1 if errors else 0

if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--require-complete', action='store_true', help='Reject incomplete or sparse checkouts before deployment')
    sys.exit(main(cli.parse_args().require_complete))

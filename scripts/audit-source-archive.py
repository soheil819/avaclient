#!/usr/bin/env python3
"""Check a source-only ZIP before manually reviewing and publishing it."""
import argparse
from pathlib import PurePosixPath
import re
import sys
import zipfile

cli=argparse.ArgumentParser()
cli.add_argument('archive')
args=cli.parse_args()
deny_parts={'node_modules','.git','.gradle','.cxx','build','.expo','coverage'}
deny_suffix={'.apk','.aab','.apks','.jks','.keystore','.p12','.pfx','.so','.aar','.log'}
secrets=re.compile(rb'-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|github_pat_[A-Za-z0-9_]{30,}|gh[pousr]_[A-Za-z0-9]{30,}|AKIA[A-Z0-9]{16}|eyJ[A-Za-z0-9_-]{12,}\.eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{16,}|(?:/Users/|/home/)[a-zA-Z0-9_]+/Documents/')
failed=[]
count=0
with zipfile.ZipFile(args.archive) as z:
    for f in z.infolist():
        count+=not f.is_dir()
        name=PurePosixPath(f.filename)
        if name.is_absolute() or '..' in name.parts or set(name.parts)&deny_parts or name.suffix.lower() in deny_suffix or name.name.startswith('.env') or name.name in {'local.properties','.DS_Store'}:
            failed.append(f'{name}: prohibited file')
            continue
        if name.suffix in {'.jar'} and name.name!='gradle-wrapper.jar':
            failed.append(f'{name}: unexpected binary dependency')
            continue
        if ((f.external_attr >> 16) & 0o170000) == 0o120000:
            failed.append(f'{name}: symlink')
            continue
        if not f.is_dir() and secrets.search(z.read(f)):
            failed.append(f'{name}: review possible secret or local path')
if failed:
    print('\n'.join(failed),file=sys.stderr)
    sys.exit(1)
print(f'Preflight passed: {count} source and notice files; no excluded artifacts or matched secret patterns.')

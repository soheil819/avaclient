#!/usr/bin/env python3
"""Materialize only checksum-pinned Maven artifacts, via HTTPS."""
import hashlib
from pathlib import Path
import re
import tempfile
from urllib.parse import urlsplit
from urllib.request import urlopen

root = Path(__file__).resolve().parents[1]
hosts = {'repo.maven.apache.org', 'dl.google.com'}
for line in (root / 'docs/android-dependencies.lock').read_text().splitlines():
    if not line or line.startswith('#'):
        continue
    expected, filename, url = line.split('\t')
    target = root / filename
    assert target.resolve().is_relative_to(root / 'android')
    assert re.fullmatch(r'[0-9a-f]{64}', expected)
    if target.is_file():
        if hashlib.sha256(target.read_bytes()).hexdigest() != expected:
            raise SystemExit(f'Existing dependency hash mismatch: {filename}')
        continue
    initial = urlsplit(url)
    assert initial.scheme == 'https' and initial.hostname in hosts
    target.parent.mkdir(parents=True, exist_ok=True)
    with urlopen(url, timeout=30) as response:
        resolved = urlsplit(response.geturl())
        if resolved.scheme != 'https' or resolved.hostname not in hosts:
            raise SystemExit(f'Unexpected Maven response origin: {filename}')
        body = response.read(64 * 1024 * 1024 + 1)
    if len(body) > 64 * 1024 * 1024 or hashlib.sha256(body).hexdigest() != expected:
        raise SystemExit(f'Download size/hash mismatch: {filename}')
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as f:
        f.write(body)
    Path(f.name).replace(target)
    print(filename)

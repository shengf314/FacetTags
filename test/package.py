# SPDX-License-Identifier: MPL-2.0
"""Rebuild both ZIPs offline in a clean directory and check the updater metadata."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / 'plugin/manifest.json').read_text(encoding='utf-8'))
version = manifest['version']
addon = manifest['applications']['zotero']['id']
name = 'FacetTags-' + version
filename = name + '.xpi'
source = name + '-source.zip'
dist = root / 'dist'

def run(cwd, *args):
    subprocess.run([sys.executable, 'build.py', *args], cwd=cwd, check=True)

def verify_hashes(folder, expected):
    lines = (folder / 'SHA256SUMS').read_text(encoding='ascii').splitlines()
    hashes = dict(line.split('  ', 1)[::-1] for line in lines)
    assert set(hashes) == set(expected)
    for item, value in hashes.items():
        assert sha256((folder / item).read_bytes()).hexdigest() == value
    return hashes

def read_manifest(path):
    with ZipFile(path) as z:
        assert z.testzip() is None
        assert set(z.namelist()) == {
            'LICENSE', 'SOURCE.txt', 'manifest.json', 'bootstrap.js', 'preferences.xhtml', 'preferences.css',
            'preferences.js', 'icon.svg', 'locale/zh-CN/', 'locale/en-US/',
            'locale/zh-CN/facettags.ftl', 'locale/en-US/facettags.ftl'}
        info = json.loads(z.read('manifest.json'))
        assert z.read('LICENSE') == (root / 'LICENSE').read_bytes()
        origin = info.get('homepage_url', 'https://github.com/shengf314/FacetTags')
        notice = z.read('SOURCE.txt').decode('utf-8')
        assert 'MPL-2.0' in notice and origin in notice and source in notice
        return info

with TemporaryDirectory(prefix='facet-package-') as tmp:
    run(root)
    verify_hashes(dist, [filename, source])
    assert read_manifest(dist / filename) == manifest
    with ZipFile(dist / source) as z:
        assert z.testzip() is None
        assert z.read('FacetTags/LICENSE') == (root / 'LICENSE').read_bytes()
        for path in z.namelist():
            assert path.startswith('FacetTags/') and '..' not in path and '\\' not in path
            assert not set(path.split('/')) & {'.git', 'dist', '.qa', '__pycache__'}
            assert Path(path).suffix not in {'.sqlite', '.pdf', '.log', '.xpi', '.env'}
        z.extractall(tmp)
    clean = Path(tmp) / 'FacetTags'
    # Unlisted source, test and locale files must not enter either artifact.
    (clean / 'src/unlisted.js').write_text('private', encoding='utf-8')
    (clean / 'test/unlisted.cjs').write_text('private', encoding='utf-8')
    extra = clean / 'plugin/locale/unlisted'
    extra.mkdir()
    (extra / 'facettags.ftl').write_text('private', encoding='utf-8')
    run(clean)
    for file in [filename, source, 'SHA256SUMS']:
        assert (dist / file).read_bytes() == (clean / 'dist' / file).read_bytes()
    repo = 'example-test/offline-package-test'
    url = 'https://github.com/' + repo
    run(clean, '--repo', repo)
    release = clean / 'dist/release'
    hashes = verify_hashes(release, [filename, source, 'updates.json'])
    current = read_manifest(release / filename)
    assert current['homepage_url'] == url
    options = current['applications']['zotero']
    assert options['id'] == addon and options['update_url'] == url + '/releases/latest/download/updates.json'
    assert (release / source).read_bytes() == (dist / source).read_bytes()
    updates = json.loads((release / 'updates.json').read_text(encoding='utf-8'))
    [entry] = updates['addons'][addon]['updates']
    assert entry['version'] == version == current['version']
    assert entry['update_link'] == f'{url}/releases/download/v{version}/{filename}'
    assert entry['update_hash'] == 'sha256:' + hashes[filename]
    assert entry['applications']['zotero'] == {k:v for k,v in options.items() if k.startswith('strict_')}
    print('PASS: clean rebuild, source allowlist, XPI contents, release manifest and checksums')

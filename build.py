# SPDX-License-Identifier: MPL-2.0
"""Build a self-contained Zotero 7–11 package with Python 3, without network access."""
from pathlib import Path
import hashlib, json, zipfile, argparse, re
base=Path(__file__).resolve().parent
src=base/'src'
dest=base/'dist'
parts=('compat','rules','core','vocabulary','facets','adaptive','personal','synonyms','learning',
       'settings','quick','ui','filter','editor','selection','display','inline','host')
tests=('compat','core','classification','inline','filter','editor','selection','learning','synonyms','display','facets')
locales=('en-US','zh-CN')
assets_list=('icon.svg','preferences.xhtml','preferences.js','preferences.css')

def source_files():
    # Keep the publishable tree independent of temporary profiles and local drafts.
    names=['build.py','LICENSE','.gitignore','.gitattributes','README.md','PRIVACY.md','CHANGELOG.md',
           'docs/BUILD.md','docs/GUIDE.md','docs/images/library-zh.png','docs/images/merge-zh.png','docs/images/priority-zh.png',
           'test/package.py','src/style.css','plugin/manifest.json']
    names += ['src/'+p+'.js' for p in parts]
    names += ['plugin/'+p for p in assets_list]
    names += ['plugin/locale/'+lang+'/facettags.ftl' for lang in locales]
    names += ['test/'+p+'.cjs' for p in tests]
    for name in names:
        p=base/name
        if not p.is_file() or p.resolve()!=p:
            raise ValueError("Missing or linked public file: "+name)
        yield 'FacetTags/'+name,p.read_bytes()

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def update_info(manifest,url,checksum):
    opts=manifest['applications']['zotero']
    version=manifest['version']
    info={'version':version,
          'update_link':url+'/releases/download/v'+version+'/FacetTags-'+version+'.xpi',
          'update_hash':'sha256:'+checksum,
          'applications':{'zotero':{k:v for k,v in opts.items() if k.startswith('strict_')}}}
    return {'addons':{opts['id']:{'updates':[info]}}}

def package(path, files):
    with zipfile.ZipFile(path,'w') as z:
        for name, data in sorted(files.items()):
            info=zipfile.ZipInfo(name, (2026,1,1,0,0,0))
            info.compress_type=zipfile.ZIP_DEFLATED
            z.writestr(info,data)
    print(path.name,path.stat().st_size,digest(path))
def build(repo=None):
    dest.mkdir(exist_ok=True)
    manifest=json.loads((base/'plugin/manifest.json').read_text(encoding='utf-8'))
    if not re.fullmatch(r'[0-9]+(?:\.[0-9]+){2}',manifest['version']):
        raise ValueError("Expected a three-part numeric version")
    sources=dict(source_files())
    name='FacetTags-'+manifest['version']
    target=dest
    if repo is not None:
        if repo.casefold()=='owner/repository':
            raise ValueError("Replace OWNER/REPOSITORY with the verified repository name")
        if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}',repo):
            raise ValueError("Use owner/repository")
        target=dest/'release'
        target.mkdir(exist_ok=True)
        url='https://github.com/'+repo
        manifest['homepage_url']=url
        options=manifest['applications']['zotero']
        options['update_url']=url+'/releases/latest/download/updates.json'
    css=(src/'style.css').read_text(encoding='utf-8')
    code=['"use strict";', 'const FT_CSS = '+json.dumps(css,ensure_ascii=False)+';']
    for part in parts:
        code.append((src/(part+'.js')).read_text(encoding='utf-8'))
    bundle='\n'.join(code)
    xpi=target/(name+'.xpi')
    origin=manifest.get('homepage_url','https://github.com/shengf314/FacetTags')
    notice=('FacetTags '+manifest['version']+'\nMozilla Public License 2.0 (MPL-2.0). See LICENSE.\n'
            'Source code: '+origin+'\n'
            'The matching source archive is '+name+'-source.zip, built alongside the XPI.\n')
    assets={'bootstrap.js':bundle,'manifest.json':json.dumps(manifest,indent=2),
            'LICENSE':sources['FacetTags/LICENSE'],'SOURCE.txt':notice}
    for path in assets_list:
        assets[path]=sources['FacetTags/plugin/'+path]
    for language in locales:
        path='locale/'+language+'/'
        assets[path]=b''
        assets[path+'facettags.ftl']=sources['FacetTags/plugin/'+path+'facettags.ftl']
    package(xpi,assets)
    source=target/(name+'-source.zip')
    package(source,sources)
    artifacts=[xpi,source]
    if repo:
        metadata=target/'updates.json'
        metadata.write_bytes((json.dumps(update_info(manifest,url,digest(xpi)),indent=2)+'\n').encode())
        artifacts.append(metadata)
    checksums=''.join(digest(p)+'  '+p.name+'\n' for p in artifacts)
    (target/'SHA256SUMS').write_bytes(checksums.encode('ascii'))
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--repo',help='Build a release with updates hosted at GitHub owner/repository')
    build(p.parse_args().repo)

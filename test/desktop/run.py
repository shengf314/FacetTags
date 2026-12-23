# SPDX-License-Identifier: MPL-2.0
# Run only on a disposable hosted runner. Do not open an existing Zotero profile.
import pathlib, zipfile, json, tempfile, sys, hashlib, platform, subprocess, os, time, shutil
P=pathlib.Path
root=P(tempfile.mkdtemp(prefix='facettags-',dir=os.environ['RUNNER_TEMP'])).resolve()
out=P('results').resolve()
out.mkdir(exist_ok=True)
profile=root/'profile'
data=root/'data'
ext=profile/'extensions'
ext.mkdir(parents=True)
data.mkdir()
prefs={'extensions.zotero.useDataDir':True,'extensions.zotero.dataDir':str(data),
    'extensions.zotero.firstRun':False, 'extensions.zotero.firstRun2':False,
    'extensions.zotero.httpServer.enabled':False,'extensions.zotero.sync.autoSync':False,
    'extensions.zotero.reportTranslationFailure':False,'extensions.zotero.automaticScraperUpdates':False,
    'extensions.zotero.autoUpdate':False,'extensions.zotero.httpServer.port':24378,
    'extensions.autoDisableScopes':0,'extensions.enabledScopes':15,'extensions.update.enabled':False,
    'app.update.auto':False, 'intl.locale.requested':'en-US'}
(profile/'user.js').write_text(''.join('user_pref('+json.dumps(k)+', '+json.dumps(v)+');\n' for k,v in prefs.items()),encoding='utf-8')

xpi=P('FacetTags-1.2.0.xpi')
digest=hashlib.sha256(xpi.read_bytes()).hexdigest()
if digest!='fdf785872a33859be375867fb21c8938b441376adf937e82da8cde6bec93a8bf':
    raise SystemExit("Wrong XPI checksum")
manifest=json.loads(zipfile.ZipFile(xpi).read("manifest.json"))
installed=ext/(manifest['applications']['zotero']['id']+'.xpi')
shutil.copyfile(xpi,installed)
assert xpi.read_bytes()==installed.read_bytes()

testjs=P(__file__).with_name('check.js').read_text(encoding='utf-8')
for key,value in [('PROFILE_PATH',profile),('DATA_PATH',data),('REPORT_PATH',out/'report.json')]:
    testjs=testjs.replace(key,json.dumps(str(value)))
helperID='ft-ui-test@local.invalid'
manifest.update(name="Isolated selection check",version="1.0",description="Disposable local UI test")
manifest.pop('icons',None)
manifest['applications']['zotero']['id']=helperID
manifest['applications']['zotero']['update_url']='https://facettags.invalid/updates.json'
boots="""function install(){}function uninstall(){}function shutdown(){}
async function startup(){await Zotero.initializationPromise;setTimeout(runLocalCheck,3400);}
"""+testjs
with zipfile.ZipFile(ext/(helperID+'.xpi'),'w') as archive:
 archive.writestr('manifest.json',json.dumps(manifest))
 archive.writestr('bootstrap.js',boots)

expected=sys.argv[2]
metadata={'platform':platform.platform(),'arch':platform.machine(),'os':platform.system(),
          'zotero':expected,'sha256':digest,'result':'FAIL'}
print(json.dumps({k:v for k,v in metadata.items() if k!="result"}),flush=True)
args=[sys.argv[1],'-no-remote','-new-instance','-profile',str(profile)]
child=subprocess.Popen(args,stderr=subprocess.STDOUT)
report=[]
try:
    for i in range(135):
        time.sleep(1)
        if (out/'report.json').exists():
            values=json.loads((out/'report.json').read_text(encoding='utf-8'))
            if values!=report:
                for entry in values[len(report):]:
                    print(json.dumps(entry,ensure_ascii=False)[:1600],flush=True)
                report=values
            if report and report[-1]=="PASS":break
        if child.poll() is not None:break
        if i==28 and not report:
            state=profile/"extensions.json"
            if state.exists():
                addons=json.loads(state.read_text(encoding="utf-8"))["addons"]
                print("Extension status",[(a["id"],a["active"]) for a in addons if a["id"] in (helperID,installed.stem)],flush=True)
                if not any(a["id"]==helperID and a["active"] for a in addons):break
    if not report or report[-1]!="PASS":raise SystemExit("UI test failed or timed out")
    if report[0]['z']!=expected:raise SystemExit("Wrong Zotero version")
    if expected.startswith("11.") and "tab teardown" not in report:raise SystemExit("Missing multi-tab checks")
    if not (out/'info.png').is_file():raise SystemExit("Missing Info screenshot")
    metadata['result']='PASS'
    print(json.dumps(metadata),flush=True)
finally:
    (out/'environment.json').write_text(json.dumps(metadata,indent=2),encoding='utf-8')
    try:child.wait(8)
    except subprocess.TimeoutExpired:
        child.terminate()
        try:child.wait(8)
        except subprocess.TimeoutExpired:child.kill()

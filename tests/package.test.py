"""Read the IPKs without extracting, check their manifests and package contents."""
import pathlib, json, tarfile, subprocess, io, hashlib, re
ROOT=pathlib.Path(__file__).resolve().parents[1]
for variant in ('community',):
    p=next((ROOT/'dist'/variant).glob('*.ipk'))
    assert subprocess.check_output(['ar','t',p]).decode().split()==['debian-binary','control.tar.gz','data.tar.gz']
    assert subprocess.check_output(['ar','p',p,'debian-binary'])==b'2.0\n'
    def tar(member):return tarfile.open(fileobj=io.BytesIO(subprocess.check_output(['ar','p',p,member])),mode='r:gz')
    with tar('control.tar.gz') as t: control=t.extractfile('control').read().decode()
    with tar('data.tar.gz') as t:
        files=t.getmembers(); assert all(f.isfile() and not f.name.startswith('/') and '..' not in pathlib.PurePosixPath(f.name).parts for f in files)
        appinfos=[f for f in files if f.name.endswith('/appinfo.json')]; assert len(appinfos)==1
        prefix=appinfos[0].name.rsplit('/',1)[0]+'/'
        app=json.load(t.extractfile(appinfos[0])); addon=json.load(t.extractfile(prefix+'addon.json'))
        assert ('Package: '+app['id']+'\n') in control and ('Version: '+app['version']+'\n') in control
        assert app['type']=='web' and app['defaultWindowType']=='overlay' and app['transparent'] is True
        assert app['noSplashOnLaunch'] is True and app['spinnerOnLaunch'] is False
        assert addon['api']==1 and not addon.get('permissions') and len(addon['settings'])<=30
        assert len({s['key'] for s in addon['settings']})==len(addon['settings'])
        for name in (app['icon'],app['largeIcon'],app['main'],'fonts/Outfit-Regular.ttf','fonts/OFL-Outfit.txt','style.css','config.js','app.js','model.js'):
            assert t.getmember(prefix+name)
        for f in files:
            assert not ('/services/' in f.name or t.extractfile(f).read(4)==b'\x7fELF')
        assert any('/logos/' in f.name for f in files)==(variant=='personal')
        assert hashlib.sha256(p.read_bytes()).hexdigest()==(p.parent/'SHA256.txt').read_text().strip()
    print(variant+' package validated: '+p.name)

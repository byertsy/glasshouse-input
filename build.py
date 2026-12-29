#!/usr/bin/env python3
"""Reproducible webOS IPK builder. No third-party dependencies or network."""
import argparse, gzip, io, json, pathlib, tarfile, hashlib
ROOT=pathlib.Path(__file__).resolve().parent
APP=json.loads((ROOT/'app/appinfo.json').read_text())
ID=APP['id']; VERSION=APP['version']
def archive(entries):
    out=io.BytesIO()
    with tarfile.open(fileobj=out,mode='w',format=tarfile.USTAR_FORMAT) as t:
        for name,content in sorted(entries.items()):
            info=tarfile.TarInfo(name); info.size=len(content); info.mode=0o644;info.mtime=0;info.uid=info.gid=0
            t.addfile(info,io.BytesIO(content))
    return gzip.compress(out.getvalue(),compresslevel=9,mtime=0)
def ar(entries):
    out=bytearray(b'!<arch>\n')
    for name,data in entries:
        header=f'{name+"/":<16}{0:<12}{0:<6}{0:<6}{100644:<8}{len(data):<10}`\n'.encode('ascii')
        assert len(header)==60
        out.extend(header);out.extend(data)
        if len(data)%2:out.extend(b'\n')
    return bytes(out)
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--logos',type=pathlib.Path,help='Optional local JSON name-to-PNG mapping. Keep custom builds private unless you own the artwork.')
    parser.add_argument('--port',type=int,default=8080)
    parser.add_argument('--output',type=pathlib.Path,default=ROOT/'dist')
    args=parser.parse_args()
    if not 1<=args.port<=65535:parser.error('Invalid port')
    prefix='usr/palm/applications/'+ID+'/'
    runtime=('addon.json','appinfo.json','index.html','app.js','model.js','style.css',
             'icon.png','largeIcon.png','input.png','tv.png','app.png',
             'fonts/Outfit-Regular.ttf','fonts/OFL-Outfit.txt')
    files={prefix+name:(ROOT/'app'/name).read_bytes() for name in runtime}
    cfg='window.COMPACT_INPUTS_PORT = '+str(args.port)+';\n'
    if args.logos:
        names=json.loads(args.logos.read_text(encoding='utf-8'))
        if not isinstance(names,dict) or len(names)>40:
            parser.error('Logo mapping must be a JSON object with at most 40 names')
        icons={}
        for index,(name,source) in enumerate(sorted(names.items())):
            if not isinstance(source,str) or not isinstance(name,str) or not name.strip() or len(name)>150:
                parser.error('Logo names and paths must be nonempty strings')
            path=args.logos.parent/source
            data=path.read_bytes()
            if len(data)>512*1024 or not data.startswith(b'\x89PNG\r\n\x1a\n'):
                parser.error('Each logo must be a PNG no larger than 512 KiB')
            target='logos/custom-'+str(index)+'.png'
            files[prefix+target]=data
            icons[name.strip().lower()]=target
        cfg+='window.COMPACT_INPUTS_LOGOS = '+json.dumps(icons)+';\n'
    files[prefix+'config.js']=cfg.encode()
    pkg={'id':ID,'version':VERSION,'app':ID,'services':[],'package_format_version':2}
    files['usr/palm/packages/'+ID+'/packageinfo.json']=json.dumps(pkg).encode()
    control=f'Package: {ID}\nVersion: {VERSION}\nArchitecture: all\nMaintainer: Compact Inputs\nDescription: Minimal input switcher add-on for Glasshouse\nSection: misc\nPriority: optional\n'
    data=ar([('debian-binary',b'2.0\n'),('control.tar.gz',archive({'control':control.encode()})),('data.tar.gz',archive(files))])
    args.output.mkdir(parents=True,exist_ok=True)
    p=args.output/(ID+'_'+VERSION+'_all.ipk');p.write_bytes(data)
    digest=hashlib.sha256(data).hexdigest()
    (args.output/'SHA256.txt').write_text(digest+'\n',encoding='ascii')
    print(p, len(data),digest)
if __name__=='__main__':main()

from pathlib import Path
import base64,json
base=Path(__file__).parent
web=base/'web'
def data(path,mime):
 return 'data:'+mime+';base64,'+base64.b64encode((web/path).read_bytes()).decode()
css=(web/'style.css').read_text().replace('FONT',data('dm.ttf','font/ttf')).replace('COVER',data('cover.svg','image/svg+xml')).replace('KIT_IMAGE',data('kit.webp','image/webp'))
js='\n'.join((web/path).read_text() for path in ['audio.js','tabs.js','midi.js','mixer.js','viewer.js','palm.js','rhythm.js','zoom.js','transport.js','practice.js','drawer.js','annotations.js','measures.js','completeness.js','notation.js','sections.js','sheet.js','rehearsal.js','selection.js','history.js','ornaments.js','engraving.js','multinote.js','keypad.js','navigation.js','collection.js','tour.js','storage.js','main.js','import.js','export.js','folder.js','home.js'])
reader='// alphaTab 1.9.0 source under MPL 2.0 at https://github.com/CoderLine/alphaTab/tree/9f1aa10460df1b326123d28a2222f7b20d081e61\n'
reader+=(web/'vendor/alphaTab.min.js').read_text()+'\n'+(web/'guitarpro.js').read_text()+'\n'+(web/'gpwrite.js').read_text()
if '</script' in reader.lower():
 raise ValueError('Unsafe inline worker source')
html=(web/'index.html').read_text().replace('/*CSS*/',css).replace('/*JS*/',js).replace('/*WORKER*/',reader)
build=base/'build'
(build/'sounds').mkdir(exist_ok=True,parents=True)
index,bank=(web/'vendor/fluid.bank').read_bytes().split(b'\n',1)
clips=[]
metadata=[]
for program,(start,size,keys,span) in enumerate(json.loads(index)):
 clip=bank[start:start+size]
 assert clip.startswith(b'OggS') and len(clip)==size
 (build/'sounds'/f'{program}.ogg').write_bytes(clip)
 metadata.append([keys,span])
 clips.append(f'<script type="application/octet-stream" id="gm{program}">'+base64.b64encode(clip).decode()+'</script>')
html=html.replace('/*GM_INFO*/',json.dumps(metadata,separators=(',',':')))
html+='\n<!--\n'+(web/'OFL.txt').read_text()+'\n'+(web/'vendor/fluid.LICENSE').read_text()+'\n-->\n'
(build/'Android.html').write_text(html.replace('<!--GM_BANK-->',''))
(build/'Fretline.html').write_text(html.replace('<!--GM_BANK-->','\n'.join(clips)))

# The public player fetches only the presets a song needs.
(build/'index.html').write_text(html.replace('<!--GM_BANK-->','').replace('<body>','<body data-hosted>'))
# Installable browser release. The service worker updates only when its
# assets change, and the sample bank survives changes to the sheet UI.
import hashlib,shutil
head='<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="pick192.png">'
page=(build/'index.html').read_text().replace('</head>',head+'</head>',1)
page=page.replace('</body></html>','<script>'+(web/'offline.js').read_text()+'</script></body></html>')
(build/'index.html').write_text(page)
version=hashlib.sha256(page.encode())
for asset in ['manifest.webmanifest','pick192.png','pick512.png']:
 shutil.copyfile(web/asset,build/asset)
 version.update((web/asset).read_bytes())
shutil.copyfile(web/'vendor/fluid.bank',build/'instruments.bin')
digest=hashlib.sha256((build/'instruments.bin').read_bytes()).hexdigest()
worker=(web/'sw.js').read_text().replace('__BANK__',digest).replace('__SHELL__',version.hexdigest()[:16])
(build/'sw.js').write_text(worker)

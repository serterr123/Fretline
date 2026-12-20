from pathlib import Path
import base64
base=Path(__file__).parent
web=base/'web'
def data(path,mime):
 return 'data:'+mime+';base64,'+base64.b64encode((web/path).read_bytes()).decode()
css=(web/'style.css').read_text().replace('FONT',data('dm.ttf','font/ttf')).replace('COVER',data('cover.svg','image/svg+xml'))
js='\n'.join((web/path).read_text() for path in ['audio.js','tabs.js','midi.js','mixer.js','main.js','import.js'])
reader='// alphaTab 1.9.0 source under MPL 2.0 at https://github.com/CoderLine/alphaTab/tree/9f1aa10460df1b326123d28a2222f7b20d081e61\n'
reader+=(web/'vendor/alphaTab.min.js').read_text()+'\n'+(web/'guitarpro.js').read_text()
if '</script' in reader.lower():
 raise ValueError('Unsafe inline worker source')
html=(web/'index.html').read_text().replace('/*CSS*/',css).replace('/*JS*/',js).replace('/*WORKER*/',reader)
(base/'build').mkdir(exist_ok=True)
(base/'build/Fretline.html').write_text(html+'\n<!--\n'+(web/'OFL.txt').read_text()+'\n-->\n')

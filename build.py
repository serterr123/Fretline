from pathlib import Path
import base64
base=Path(__file__).parent
web=base/'web'
def data(path,mime):
 return 'data:'+mime+';base64,'+base64.b64encode((web/path).read_bytes()).decode()
css=(web/'style.css').read_text().replace('FONT',data('dm.ttf','font/ttf')).replace('COVER',data('cover.svg','image/svg+xml'))
js='\n'.join((web/path).read_text() for path in ['audio.js','tabs.js','midi.js','main.js','import.js'])
html=(web/'index.html').read_text().replace('/*CSS*/',css).replace('/*JS*/',js)
(base/'build').mkdir(exist_ok=True)
(base/'build/Fretline.html').write_text(html+'\n<!--\n'+(web/'OFL.txt').read_text()+'\n-->\n')

"""Partial GP measures, explicit rests, editing, chords and time signatures."""
from pathlib import Path
from pad_tools import tap_tool
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
import subprocess
base=Path(__file__).resolve().parents[1]
folder=base/'build'
subprocess.run(['node','-e',r'''const a=require('./web/vendor/alphaTab.min.js')
const sc=a.importer.ScoreLoader.loadAlphaTex(String.raw`\title "Riff study" .
\track "Lead" \instrument 30 \ts 4 4 :4 (0.6 2.5) 3.6 5.6 | :4 0.6 r 3.6 r | \ts 3 4 :4 4.6 5.6 6.6 | \ts 7 8 :8 7.6 8.6 9.6 10.6 11.6 12.6`)
require('fs').writeFileSync('build/partial.gp',new a.exporter.Gp7Exporter().export(sc))
'''],cwd=base,check=True)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':360,'height':750},is_mobile=True,has_touch=True,device_scale_factor=1)
 page.add_init_script(editor_session)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(12000)
 url='https://appassets.androidplatform.net/Fretline.html'
 page.route('**/*',lambda r:r.fulfill(path=folder/'Android.html',content_type='text/html') if r.request.url==url else r.abort())
 page.goto(url)
 def labels():
  return page.locator('.shortfall, .incomplete .beatCounter').all_text_contents()
 short='3/4 · 1 beat missing'
 assert not labels(),labels()
 page.set_input_files('#file',folder/'partial.gp')
 page.tap('#importTab')
 page.reload()
 assert labels()==[short,'6/7 · 1 eighth note missing'],labels()
 assert page.locator('.number').all_text_contents()==['1','2','3','4']
 page.tap('#inkHandle');page.wait_for_timeout(260);page.tap('#editMode');page.wait_for_function('!playback.open')
 page.tap('.cell[data-string="5"][data-col="6"]')
 tap_tool(page,'len4')
 tap_tool(page,'7')
 short='3/4 \u00b7 1 left'
 assert labels()==['6/7 · 1 left'],labels()
 page.tap('#undo')
 assert labels()[0]==short
 page.evaluate("""()=>{
  library.songs.unshift({name:'Rhythm study',bpm:108,bars:[blank(),blank()],sections:{0:'Verse',1:'Chorus'}})
  selectSong(0)
 }""")
 assert labels()==['0/4 · 4 beats missing']*2
 page.tap('#inkHandle');page.wait_for_timeout(260);page.tap('#editMode');page.wait_for_function('!playback.open')
 for col,string in [(0,5),(0,4),(2,5),(4,5)]:
  page.tap(f'[data-bar="0"] .cell[data-string="{string}"][data-col="{col}"]')
  tap_tool(page,'len4')
  tap_tool(page,col+1)
 assert labels()[0]==short,labels()
 page.evaluate("""()=>{
  song.bars[1][4]=[0,2,3,2,0,2,3,5];draw();save()
 }""")
 assert labels()==[short]
 page.screenshot(path=folder/'short.png')
 page.tap('.number')
 page.fill('#beats','3')
 page.tap('#barForm .primary')
 assert not labels(),labels()
 page.tap('#undo')
 assert labels()==[short]
 page.tap('[data-bar="0"] .cell[data-string="5"][data-col="4"]')
 tap_tool(page,'dotted')
 assert labels()==['3½/4 · ½ left'],labels()
 page.evaluate("""()=>{
  song.grids={6:3}
  const slots=beatSlots(song,0).filter(s=>s.step===6)
  delete song.fx[noteId(0,4,5)].dotted
  for(const s of slots)song.bars[0][5][s.c]=4
  draw()
 }""")
 assert not labels(),labels()
 page.evaluate("""()=>{
  const notes=[0,480,1350].map(tick=>({pitch:53,tick,end:tick+160,velocity:95}))
  const midi={meter:{num:4,den:4},bpm:100,ppq:480,parts:[{notes}]}
  library.songs.unshift({...midiToTab(midi,0).song,name:'MIDI'})
  selectSong(0)
 }""")
 assert not labels(),labels()
 page.evaluate("""()=>{
  for(const row of song.bars[0])row[0]=null
  save();draw()
 }""")
 assert labels()==['3⅔/4 · ⅓ beat missing'],labels()
 page.reload()
 assert labels()==['3⅔/4 · ⅓ beat missing'],labels()
 assert not errors,errors
 print('GP rests, incomplete bars, meter, chords, dotted notes, triplets, MIDI gaps and undo passed')
 br.close()

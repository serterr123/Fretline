"""Decode the packaged General MIDI bank and render a short offline audition."""
from pathlib import Path
import base64, json, wave, zipfile, sys
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
folder=base/'build'
with zipfile.ZipFile(sys.argv[1] if len(sys.argv)>1 else base/'release/Fretline.apk') as apk:
 html=apk.read('assets/Fretline.html').decode()
 bank=[base64.b64encode(apk.read(f'assets/sounds/{i}.ogg')).decode() for i in range(129)]
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':360,'height':720},is_mobile=True,has_touch=True)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto('about:blank')
 page.evaluate('bank=>window.FretlineAudio={preset:i=>bank[i]}',bank)
 page.set_content(html)
 assert page.evaluate('''async()=>{
  for(let i=0;i<129;i++){
   await loadPreset(i)
   const buf=presets.get(i).buffer
   const [keys,span]=gmInfo[i]
   if(!buf||Math.abs(buf.duration-keys.length*span)>.03)throw Error('Missing samples in program '+i)
   const data=buf.getChannelData(0)
   for(let j=0;j<keys.length;j++){
    const clip=data.subarray(j*span*buf.sampleRate,(j+1)*span*buf.sampleRate)
    if(!clip.some(v=>Math.abs(v)>.001))throw Error('Silent program '+i+' key '+keys[j])
   }
   presets.delete(i)
  }
  return true
 }''')
 print('All 128 programs and drum kit decoded from the APK',flush=True)
 samples=page.evaluate('''async()=>{
  const sr=32000
  context=new OfflineAudioContext(1,10*sr,sr)
  output=context.createGain()
  output.gain.value=.78
  output.connect(context.destination)
  reverb=context.createGain()
  song={tracks:[25,27,30,33,128].map(p=>({program:p,percussion:p===128,volume:83}))}
  await prepareSounds()
  connectTracks()
  const line=[40,47,52,55,59,64,59,55]
  tracks().forEach((track,i)=>{
   for(let n=0;n<8;n++){
    const pitch=i===4?[36,42,38,42,36,46,38,42][n]:line[n]-(i===3?12:0)
    if(!sampleNote(track,channels[i],pitch,i*2+.24*n,.32,95,null))throw Error('fallback')
   }
  })
  const rendered=await context.startRendering()
  const pcm=Int16Array.from(rendered.getChannelData(0),v=>Math.round(Math.max(-1,Math.min(1,v))*32767))
  const bytes=new Uint8Array(pcm.buffer)
  let result=''
  for(let i=0;i<bytes.length;i+=8192)result+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(result)
 }''')
 with wave.open(str(folder/'sounds.wav'),'wb') as audio:
  audio.setparams((1,2,32000,0,'NONE','NONE'))
  audio.writeframes(base64.b64decode(samples))
 assert not errors,errors
 br.close()

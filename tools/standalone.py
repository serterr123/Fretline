"""Prepare the separate offline Android app without changing the existing release channel."""
from pathlib import Path
from xml.etree import ElementTree as ET
import sys,shutil
out=Path(sys.argv[1])
ns='{http://schemas.android.com/apk/res/android}'
ET.register_namespace('android',ns[1:-1])
tree=ET.parse('android/AndroidManifest.xml')
root=tree.getroot()
root.set('package','app.fretline.practice')
root.find('uses-sdk').set(ns+'targetSdkVersion','36')
app=root.find('application')
app.set(ns+'label','Fretline 0.4')
app.find('activity').set(ns+'name','app.fretline.tabs.MainActivity')
for permission in root.findall('uses-permission'):
    assert permission.get(ns+'name') in ('android.permission.INTERNET','android.permission.REQUEST_INSTALL_PACKAGES')
    root.remove(permission)
for provider in app.findall('provider'):
    assert provider.get(ns+'name')=='.UpdateFile'
    app.remove(provider)
tree.write(out/'AndroidManifest.xml',encoding='utf-8')
shutil.copytree('android/res',out/'res')
icon=out/'res/drawable/pick.xml'
icon.write_text(icon.read_text().replace('#ffffff','#221947',1).replace('#5547ed','#ffb76c').replace('strokeColor="#ffffff"','strokeColor="#241756"'))
activity=Path('android/src/MainActivity.java').read_text()
for snippet in ('    private Updates updates;\n','        updates=new Updates(this);\n','updates.pause();','updates.resume();','updates.destroy();'):
    activity=activity.replace(snippet,'')
i=activity.index('                if(request.isForMainFrame()')
j=activity.index('                if(request.isForMainFrame()',i+1)
assert 'updates.settings()' in activity[i:j]
activity=activity[:i]+activity[j:]
assert 'updates' not in activity.lower()
activity=activity.replace('        root.requestApplyInsets();','''        root.requestApplyInsets();
        if(Build.VERSION.SDK_INT>=33){
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::navigateBack);
        }''').replace('@Override public void onBackPressed(){','@Override public void onBackPressed(){navigateBack();}\n    private void navigateBack(){')
(out/'MainActivity.java').write_text(activity)
page=Path('build/Android.html').read_text()
i=page.index("if(location.origin==='https://appassets.androidplatform.net'){\n const updates")
j=page.index("$('#library').onclick=",i)
page=page[:i]+"""function transferHelp(){
 menu.close()
 dialog('Bring over your tabs','<p>Fretline 0.4 saves its own library on this phone. Your earlier app keeps its tabs and settings.</p>'+
 '<h3>Already have the song files?</h3><p>Choose Open a tab for a Guitar Pro or MIDI file. Choose Connect folder on Home to browse a folder.</p>'+
 '<h3>Made edits in the earlier app?</h3><p>Open the edited tab there, tap the pick logo and choose Export MIDI or Guitar Pro. Save a Guitar Pro copy to a folder on your phone, then open that file here. Repeat for each song.</p>'+
 '<p>Keep the original app and files. Some effects and complex voices can change during export. Favorites, playback position and mixer settings stay in the earlier app.</p>'+
 '<button id="transferFile" class="primary wide">Open a tab</button>')
 $('#transferFile').onclick=()=>{modal.close();chooseScore()}
}
const transferMenu=document.createElement('button')
transferMenu.innerHTML=icon('import')+'Bring over your tabs'
transferMenu.className='appUpdates'
transferMenu.style.width='100%'
transferMenu.onclick=transferHelp
menu.append(transferMenu)
"""+page[j:]
page=page.replace("  list.append(empty)","""  list.append(empty)
  if(!search&&scope==='recent'){
   const transfer=document.createElement('button')
   transfer.textContent='Bring over tabs from Fretline'
   transfer.style.cssText='color:var(--link);font-size:14px;padding:0;height:36px'
   transfer.onclick=transferHelp
   list.append(transfer)
  }""")
version=root.get(ns+'versionName')
page=page.replace('Fretline</h1>',f'Fretline <small style="font-size:13px;color:var(--link);letter-spacing:0">{version}</small></h1>')
assert 'App updates' not in page and 'https://appassets.androidplatform.net/updates' not in page
(out/'assets/Fretline.html').write_text(page)

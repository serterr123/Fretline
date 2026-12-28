package app.fretline.tabs;

import android.app.Activity;
import android.content.*;
import android.content.pm.ActivityInfo;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.media.AudioAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import java.io.*;
import java.util.ArrayList;
import java.util.concurrent.*;
import org.json.*;

// The WebView gets names and row numbers for a user-selected document tree.
// Never accept a path or URI from the editor. Exports use a separate Save As grant.
public final class TabFiles {
    private static final int TREE=24, SAVE=25, MAX=8*1024*1024;
    private static final int READ=Intent.FLAG_GRANT_READ_URI_PERMISSION;
    private final Activity host;
    private final WebView web;
    private final SharedPreferences prefs;
    private final ExecutorService queue=Executors.newSingleThreadExecutor();
    private final ArrayList<Entry> path=new ArrayList<>(), entries=new ArrayList<>();
    private byte[] pending;
    private int selecting,incoming;
    private static final class Entry {
        final String id,name;
        final boolean directory;
        Entry(String id,String name,boolean directory){this.id=id;this.name=name;this.directory=directory;}
    }
    TabFiles(Activity host,WebView web){
        this.host=host;this.web=web;
        prefs=host.getSharedPreferences("tabs-folder",Context.MODE_PRIVATE);
    }
    private boolean alive(){return !host.isFinishing()&&!host.isDestroyed();}
    private void toast(String text){
        host.runOnUiThread(()->{if(alive())Toast.makeText(host,text,Toast.LENGTH_LONG).show();});
    }
    @JavascriptInterface public void drawerTick(){
        web.post(()->{
            if(!alive()||!web.hasWindowFocus())return;
            try {
                Vibrator motor=host.getSystemService(Vibrator.class);
                if(motor!=null&&motor.hasVibrator()){
                    AudioAttributes touch=new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
                    motor.vibrate(VibrationEffect.createOneShot(22,VibrationEffect.DEFAULT_AMPLITUDE),touch);
                    return;
                }
            } catch(SecurityException ignored) {}
            web.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
        });
    }
    @JavascriptInterface public void theme(boolean dark){
        host.runOnUiThread(()->{
            if(!alive())return;
            int color=Color.parseColor(dark?"#191c27":"#ffffff");
            View decor=host.getWindow().getDecorView();
            decor.setBackgroundColor(color);
            web.setBackgroundColor(color);
            host.getWindow().setStatusBarColor(color);
            host.getWindow().setNavigationBarColor(color);
            int flags=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            int ui=decor.getSystemUiVisibility();
            decor.setSystemUiVisibility(dark?ui&~flags:ui|flags);
        });
    }
    @JavascriptInterface public void fullscreen(boolean on){
        host.runOnUiThread(()->{
            if(!alive())return;
            View decor=host.getWindow().getDecorView();
            int flags=View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION;
            int current=decor.getSystemUiVisibility();
            decor.setSystemUiVisibility(on?current|flags:current&~flags);
        });
    }
    @JavascriptInterface public String orientation(){
        return prefs.getString("orientation","auto");
    }
    @JavascriptInterface public void setOrientation(String mode){
        int orientation;
        if("landscape".equals(mode))orientation=ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE;
        else if("portrait".equals(mode))orientation=ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
        else if("auto".equals(mode))orientation=ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
        else return;
        host.runOnUiThread(()->{
            if(!alive())return;
            host.setRequestedOrientation(orientation);
            prefs.edit().putString("orientation",mode).apply();
        });
    }
    @JavascriptInterface public boolean connected(){return prefs.contains("tree");}
    @JavascriptInterface public void chooseFolder(int request){
        host.runOnUiThread(()->{
            if(!alive())return;
            selecting=request;
            try{
                host.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
                    .addFlags(READ|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION),TREE);
            }catch(ActivityNotFoundException|SecurityException e){fail(request,"No folder picker is available.");}
        });
    }
    private void release(String old){
        if(old==null)return;
        try{host.getContentResolver().releasePersistableUriPermission(Uri.parse(old),READ);}
        catch(RuntimeException ignored){}
    }
    @JavascriptInterface public void disconnect(int request){
        queue.execute(()->{
            String old=prefs.getString("tree",null);
            prefs.edit().remove("tree").apply();
            release(old);entries.clear();path.clear();
            send(request,"{detached:true}");
        });
    }
    // Negative selections refresh the directory (-1) or go up one level (-2).
    @JavascriptInterface public void browse(int request,int index){
        queue.execute(()->{
            try{
                Uri tree=Uri.parse(prefs.getString("tree",""));
                if(!"content".equals(tree.getScheme()))throw new IOException();
                if(path.isEmpty())path.add(new Entry(DocumentsContract.getTreeDocumentId(tree),"My folder",true));
                if(index>=0){
                    Entry item=entries.get(index);
                    if(!item.directory){readFile(request,DocumentsContract.buildDocumentUriUsingTree(tree,item.id),item.name);return;}
                    path.add(item);
                }else if(index==-2&&path.size()>1)path.remove(path.size()-1);
                list(request,tree);
            }catch(Exception e){fail(request,"Couldn’t open this item. Check folder access or reconnect.");}
        });
    }
    // Keep document IDs in the native layer and bound work for large libraries.
    private volatile int scanRequest;
    @JavascriptInterface public void cancelScan(){scanRequest=0;}
    @JavascriptInterface public void subfolders(int request){
        scanRequest=request;
        queue.execute(()->{
            try{
                Uri tree=Uri.parse(prefs.getString("tree",""));
                Entry current=path.get(path.size()-1);
                ArrayList<Entry> dirs=new ArrayList<>(),found=new ArrayList<>();
                java.util.HashSet<String> seen=new java.util.HashSet<>();
                seen.add(current.id);
                dirs.add(new Entry(current.id,"",true));
                JSONArray rows=new JSONArray();
                String[] columns={Document.COLUMN_DOCUMENT_ID,Document.COLUMN_DISPLAY_NAME,Document.COLUMN_MIME_TYPE};
                boolean partial=false;
                int chars=0;
                scan: for(int i=0;i<dirs.size();i++){
                    if(scanRequest!=request)return;
                    Entry dir=dirs.get(i);
                    Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(tree,dir.id);
                    try(Cursor c=host.getContentResolver().query(children,columns,null,null,null)){
                        if(c==null){partial=true;continue;}
                        while(c.moveToNext()){
                            if(scanRequest!=request)return;
                            String id=c.getString(0),name=c.getString(1);
                            if(id==null||name==null)continue;
                            String relative=dir.name+name;
                            if(relative.length()>1024){partial=true;continue;}
                            if(Document.MIME_TYPE_DIR.equals(c.getString(2))){
                                if(dirs.size()>=256){partial=true;continue;}
                                if(seen.add(id))dirs.add(new Entry(id,relative+"/",true));
                            }else if(name.matches("(?i).+[.](mid|midi|gp[3-8x]?)")){
                                if(found.size()>=5000||(chars+=relative.length())>400000){partial=true;break scan;}
                                rows.put(new JSONObject().put("index",found.size()).put("name",relative));
                                found.add(new Entry(id,name,false));
                            }
                        }
                    }catch(RuntimeException e){partial=true;}
                }
                if(scanRequest!=request)return;
                entries.clear();entries.addAll(found);
                send(request,new JSONObject().put("name",current.name).put("recursive",true)
                    .put("partial",partial).put("rows",rows).toString());
            }catch(Exception e){fail(request,"Can’t scan this folder. Reconnect it or try a smaller folder.");}
        });
    }
    private void list(int request,Uri tree)throws Exception{
        Entry current=path.get(path.size()-1);
        Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(tree,current.id);
        String[] columns={Document.COLUMN_DOCUMENT_ID,Document.COLUMN_DISPLAY_NAME,Document.COLUMN_MIME_TYPE};
        entries.clear();
        JSONArray rows=new JSONArray();
        try(Cursor c=host.getContentResolver().query(children,columns,null,null,null)){
            if(c==null)throw new IOException();
            while(c.moveToNext()){
                String id=c.getString(0),name=c.getString(1);
                boolean dir=Document.MIME_TYPE_DIR.equals(c.getString(2));
                if(id==null||name==null||(!dir&&!name.matches("(?i).+[.](mid|midi|gp[3-8x]?)")))continue;
                if(entries.size()>=5000){fail(request,"Choose a folder with at most 5,000 tabs and folders.");return;}
                rows.put(new JSONObject().put("index",entries.size()).put("name",name).put("dir",dir));
                entries.add(new Entry(id,name,dir));
            }
        }
        send(request,new JSONObject().put("name",current.name).put("up",path.size()>1).put("rows",rows).toString());
    }
    void receive(Uri uri){
        cancelScan();
        int request=--incoming;
        send(request,"{incoming:true}");
        queue.execute(()->{
            String name="Shared tab";
            try(Cursor c=host.getContentResolver().query(uri,
                    new String[]{android.provider.OpenableColumns.DISPLAY_NAME},null,null,null)){
                if(c!=null&&c.moveToFirst()&&!c.isNull(0))name=c.getString(0);
            }catch(RuntimeException ignored){}
            try{
                if(name.length()>256)name=name.substring(name.length()-256);
                readFile(request,uri,name);
            }catch(Exception e){fail(request,"Can’t read this attachment. Save it to Files and use Open a tab.");}
        });
    }
    private void readFile(int request,Uri uri,String name)throws Exception{
        try(InputStream input=host.getContentResolver().openInputStream(uri)){
            if(input==null)throw new IOException();
            byte[] buf=new byte[48*1024];
            int total=0,n;
            // Each message stays small even with a large MIDI file.
            while((n=input.read(buf))!=-1){
                if((total+=n)>MAX){fail(request,"Choose a file up to 8 MB.");return;}
                send(request,"{chunk:'"+Base64.encodeToString(buf,0,n,Base64.NO_WRAP)+"'}");
            }
        }
        send(request,new JSONObject().put("file",name).toString());
    }
    private void send(int request,String json){
        String js="window.folderReply("+request+","+json.replace("\u2028","\\u2028").replace("\u2029","\\u2029")+")";
        host.runOnUiThread(()->{if(alive())web.evaluateJavascript(js,null);});
    }
    private void fail(int request,String message){send(request,"{error:"+JSONObject.quote(message)+"}");}

    @JavascriptInterface public void saveMidi(String name,String base64){
        saveFile(name,base64,false);
    }
    @JavascriptInterface public void saveGP(String name,String base64){
        saveFile(name,base64,true);
    }
    private void saveFile(String name,String base64,boolean gp){
        if(base64==null||base64.length()>11200000||name==null||!name.endsWith(gp?".gp":".mid")||name.contains("/")||name.contains("\\"))return;
        byte[] file;
        try{file=Base64.decode(base64,Base64.DEFAULT);}
        catch(IllegalArgumentException e){return;}
        if(file.length<14||file.length>MAX)return;
        if(gp?(file[0]!='P'||file[1]!='K'||file[2]!=3||file[3]!=4):
            (file[0]!='M'||file[1]!='T'||file[2]!='h'||file[3]!='d'))return;
        host.runOnUiThread(()->{
            if(!alive()||pending!=null)return;
            pending=file;
            Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(gp?"application/octet-stream":"audio/midi").putExtra(Intent.EXTRA_TITLE,name);
            try{host.startActivityForResult(save,SAVE);}
            catch(ActivityNotFoundException|SecurityException e){pending=null;toast("No file picker is available.");}
        });
    }
    void result(int code,int result,Intent data){
        Uri uri=result==Activity.RESULT_OK&&data!=null?data.getData():null;
        boolean valid=uri!=null&&"content".equals(uri.getScheme());
        if(code==TREE){
            int request=selecting;
            if(!valid){send(request,"{cancelled:true}");return;}
            queue.execute(()->{
                try{
                    host.getContentResolver().takePersistableUriPermission(uri,READ);
                    String old=prefs.getString("tree",null);
                    prefs.edit().putString("tree",uri.toString()).apply();
                    if(!uri.toString().equals(old))release(old);
                    path.clear();entries.clear();
                    browse(request,-1);
                }catch(RuntimeException e){fail(request,"Choose a folder that allows persistent read access.");}
            });
        }else if(code==SAVE){
            byte[] bytes=pending;pending=null;
            if(!valid)return;
            if(bytes==null){toast("Open the tab and export again.");return;}
            queue.execute(()->{
                try(OutputStream out=host.getContentResolver().openOutputStream(uri,"wt")){
                    if(out==null)throw new IOException();
                    out.write(bytes);
                }catch(Exception e){toast("Couldn’t save file. Try another location.");return;}
                toast(bytes[0]=='P'?"Guitar Pro file saved.":"MIDI file saved.");
            });
        }
    }
    void destroy(){cancelScan();queue.shutdownNow();}
}

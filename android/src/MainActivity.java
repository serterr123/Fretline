package app.fretline.tabs;

import android.app.Activity;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.net.Uri;
import android.widget.Toast;
import android.widget.FrameLayout;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import java.io.*;

public final class MainActivity extends Activity {
    private WebView web;
    private Updates updates;
    private TabFiles files;
    private boolean pageReady;
    private static final int SCORE_FILE=23;
    private ValueCallback<Uri[]> pending;
    private void completePicker(Uri uri) {
        ValueCallback<Uri[]> reply=pending;
        pending=null;
        if(reply!=null)reply.onReceiveValue(uri==null?null:new Uri[]{uri});
    }
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data) {
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode!=SCORE_FILE){files.result(requestCode,resultCode,data);return;}
        Uri uri=resultCode==RESULT_OK && data!=null ? data.getData() : null;
        completePicker(uri!=null && "content".equals(uri.getScheme()) ? uri : null);
    }
    private static final String PAGE="https://appassets.androidplatform.net/Fretline.html";
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        if(state!=null)setIntent(new Intent(Intent.ACTION_MAIN));
        updates=new Updates(this);
        web=new WebView(this);
        // A WebView can draw through its own padding. Size the entire viewport
        // inside the status bar and camera cutout, including in landscape.
        FrameLayout root=new FrameLayout(this);
        root.addView(web,FrameLayout.LayoutParams.MATCH_PARENT,FrameLayout.LayoutParams.MATCH_PARENT);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets safe=insets.getInsets(
                    WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                int keyboard=insets.getInsets(WindowInsets.Type.ime()).bottom;
                v.setPadding(safe.left,safe.top,safe.right,Math.max(safe.bottom,keyboard));
                return WindowInsets.CONSUMED;
            });
        }
        // Reserve only the short handle on the left edge for the app.
        // Leave the rest of Android's Back gesture available.
        if(Build.VERSION.SDK_INT>=29){
            web.addOnLayoutChangeListener((v,l,t,r,b,ol,ot,or,ob)->{
                float d=getResources().getDisplayMetrics().density;
                int y=Math.round(v.getHeight()*.36f),half=Math.round(44*d);
                v.setSystemGestureExclusionRects(java.util.Collections.singletonList(
                    new android.graphics.Rect(0,Math.max(0,y-half),Math.round(22*d),Math.min(v.getHeight(),y+half))));
            });
        }
        setContentView(root);
        root.requestApplyInsets();
        WebSettings settings=web.getSettings();
        settings.setAllowFileAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setAllowContentAccess(true);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        files=new TabFiles(this,web);
        if(!"auto".equals(files.orientation()))files.setOrientation(files.orientation());
        web.addJavascriptInterface(files,"FretlineFiles");
        // Numbered, packaged audio presets for the offline page.
        web.addJavascriptInterface(new Object(){
            @JavascriptInterface public String preset(int id){
                if(id<0||id>128)return "";
                try(InputStream in=getAssets().open("sounds/"+id+".ogg");
                    ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
                    byte[] buf=new byte[16384];
                    int n;
                    while((n=in.read(buf))!=-1)bytes.write(buf,0,n);
                    return android.util.Base64.encodeToString(bytes.toByteArray(),android.util.Base64.NO_WRAP);
                }catch(IOException e){return "";}
            }
        },"FretlineAudio");
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> reply,FileChooserParams params) {
                completePicker(null);
                pending=reply;
                // MIDI and Guitar Pro files may be reported as generic binary data by document providers.
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try {startActivityForResult(intent,SCORE_FILE);}
                catch(ActivityNotFoundException e) {
                    completePicker(null);
                    Toast.makeText(MainActivity.this,"No document picker is available.",Toast.LENGTH_LONG).show();
                }
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient(){
            @Override public void onPageFinished(WebView view,String url){
                pageReady=true;
                receiveScore();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest request){
                if(request.isForMainFrame() && request.hasGesture() &&
                   "https://appassets.androidplatform.net/updates".equals(request.getUrl().toString()))updates.settings();
                if(request.isForMainFrame() && request.hasGesture() &&
                   "https://appassets.androidplatform.net/share".equals(request.getUrl().toString())){
                    Intent send=new Intent(Intent.ACTION_SEND).setType("text/plain");
                    send.putExtra(Intent.EXTRA_TEXT,"https://fretline-tabs.alightmorningglory19.chatgpt.site/");
                    try {startActivity(Intent.createChooser(send,"Share Fretline"));}
                    catch(ActivityNotFoundException e){
                        Toast.makeText(MainActivity.this,"No sharing app available.",Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }
        });
        try (InputStream input=getAssets().open("Fretline.html");
             ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];
            int count;
            while((count=input.read(buf))!=-1) bytes.write(buf,0,count);
            web.loadDataWithBaseURL(PAGE,bytes.toString("UTF-8"),"text/html","UTF-8",null);
        } catch(IOException e){throw new IllegalStateException(e);}
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        setIntent(intent);
        if(pageReady)receiveScore();
    }
    private void receiveScore(){
        Intent intent=getIntent();
        if(intent==null)return;
        String action=intent.getAction();
        if(!Intent.ACTION_VIEW.equals(action)&&!Intent.ACTION_SEND.equals(action))return;
        setIntent(new Intent(Intent.ACTION_MAIN));
        if((intent.getFlags()&Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY)!=0)return;
        Uri uri=null;
        try{
            if(Intent.ACTION_VIEW.equals(action))uri=intent.getData();
            else{
                uri=intent.getParcelableExtra(Intent.EXTRA_STREAM);
                android.content.ClipData clip=intent.getClipData();
                if(uri==null&&clip!=null&&clip.getItemCount()==1)uri=clip.getItemAt(0).getUri();
            }
            if(uri==null||!"content".equals(uri.getScheme())||uri.getAuthority()==null||
               (getPackageName()+".update").equals(uri.getAuthority()))throw new IllegalArgumentException();
        }catch(RuntimeException e){
            Toast.makeText(this,"Share one Guitar Pro or MIDI file, or open it from Fretline.",Toast.LENGTH_LONG).show();
            return;
        }
        files.receive(uri);
    }
    @Override public void onBackPressed(){
        web.evaluateJavascript("(()=>{if(!song)return false;if(importSaving)return true;if(tour.open)finishTour();else if(playback.open)closePlayback();else if(modal.open)modal.close();else if(menu.open)menu.close();else if(home.open){if(!homeFromSheet)return false;resumeTab(false)}else if(!pad.hidden)closePad();else if(rangeStart!==null)cancelRange();else if(picked)clearSelection();else if(chooseAB)clearLoop();else if(fullSheet)setFull(false);else showHome(false);return true})()",r->{
            if(!"true".equals(r))finish();
        });
    }
    @Override protected void onPause(){
        web.evaluateJavascript("if(typeof rememberPosition==='function'){rememberPosition();stop()}",null);
        updates.pause();web.onPause();super.onPause();
    }
    @Override protected void onResume(){super.onResume();web.onResume();updates.resume();}
    @Override protected void onDestroy(){files.destroy();updates.destroy();completePicker(null);web.destroy();super.onDestroy();}
}

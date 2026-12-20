package app.fretline.tabs;

import android.app.Activity;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.net.Uri;
import android.widget.Toast;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import java.io.*;

public final class MainActivity extends Activity {
    private WebView web;
    private Updates updates;
    private static final int MIDI_FILE=23;
    private ValueCallback<Uri[]> pending;
    private void completePicker(Uri uri) {
        ValueCallback<Uri[]> reply=pending;
        pending=null;
        if(reply!=null)reply.onReceiveValue(uri==null?null:new Uri[]{uri});
    }
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data) {
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode!=MIDI_FILE)return;
        Uri uri=resultCode==RESULT_OK && data!=null ? data.getData() : null;
        completePicker(uri!=null && "content".equals(uri.getScheme()) ? uri : null);
    }
    private static final String PAGE="https://appassets.androidplatform.net/Fretline.html";
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        updates=new Updates(this);
        web=new WebView(this);
        if(Build.VERSION.SDK_INT>=35)web.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets edges=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
            v.setPadding(edges.left,edges.top,edges.right,edges.bottom);
            return WindowInsets.CONSUMED;
        });
        setContentView(web);
        WebSettings settings=web.getSettings();
        settings.setAllowFileAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setAllowContentAccess(true);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> reply,FileChooserParams params) {
                completePicker(null);
                pending=reply;
                // MIDI may be reported as generic binary data by document providers.
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try {startActivityForResult(intent,MIDI_FILE);}
                catch(ActivityNotFoundException e) {
                    completePicker(null);
                    Toast.makeText(MainActivity.this,"No document picker is available.",Toast.LENGTH_LONG).show();
                }
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest request){
                if(request.isForMainFrame() && request.hasGesture() &&
                   "https://appassets.androidplatform.net/updates".equals(request.getUrl().toString()))updates.settings();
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
    @Override public void onBackPressed(){
        web.evaluateJavascript("(()=>{if(modal.open)modal.close();else if(!pad.hidden)closePad();else return false;return true})()",r->{
            if(!"true".equals(r))finish();
        });
    }
    @Override protected void onPause(){
        web.evaluateJavascript("if(typeof stop==='function')stop()",null);
        updates.pause();web.onPause();super.onPause();
    }
    @Override protected void onResume(){super.onResume();web.onResume();updates.resume();}
    @Override protected void onDestroy(){updates.destroy();completePicker(null);web.destroy();super.onDestroy();}
}

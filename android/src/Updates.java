package app.fretline.tabs;

import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.*;
import java.io.*;
import java.util.concurrent.*;

final class Updates {
    private final Activity host;
    private final SharedPreferences prefs;
    private final ExecutorService queue=Executors.newSingleThreadExecutor();
    private final PackageInfo current;
    private final String defaultRepo;
    private final boolean practice;
    private boolean busy,foreground,waitingForPermission;
    private static final long DAY=86400000L;

    Updates(Activity activity){
        host=activity;
        practice=Release.PRACTICE_PACKAGE.equals(host.getPackageName());
        prefs=host.getSharedPreferences("updates",Context.MODE_PRIVATE);
        try{
            current=host.getPackageManager().getPackageInfo(host.getPackageName(),flags());
        }catch(PackageManager.NameNotFoundException e){throw new IllegalStateException(e);}
        String bundled="";
        try(BufferedReader in=new BufferedReader(new InputStreamReader(host.getAssets().open("release-repo.txt"),"UTF-8"))){
            String line=in.readLine();
            if(line!=null&&!line.isEmpty())bundled=Release.repo(line);
        }catch(IOException|IllegalArgumentException ignored){}
        defaultRepo=bundled;
    }
    private int flags(){return Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;}
    private byte[] signer(PackageInfo info){
        Signature[] certs=Build.VERSION.SDK_INT>=28?info.signingInfo.getApkContentsSigners():info.signatures;
        return certs!=null&&certs.length==1?certs[0].toByteArray():null;
    }
    private long version(PackageInfo info){return Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;}
    private boolean valid(){return foreground&&!host.isFinishing()&&!host.isDestroyed();}
    private String source(){return practice?Release.OFFICIAL_REPO:prefs.getString("repo",defaultRepo);}
    private void toast(String message){if(valid())Toast.makeText(host,message,Toast.LENGTH_LONG).show();}
    void pause(){foreground=false;}
    void destroy(){queue.shutdownNow();}
    void resume(){
        foreground=true;
        if(waitingForPermission){
            waitingForPermission=false;
            if(host.getPackageManager().canRequestPackageInstalls())install();
            else toast("Update paused. Your current version is unchanged.");
            return;
        }
        long elapsed=System.currentTimeMillis()-prefs.getLong("last",0);
        if(!practice&&!busy&&!source().isEmpty()&&prefs.getBoolean("auto",true)&&(elapsed>=DAY||elapsed<0))check(false);
    }
    void settings(){
        if(busy){toast("An update check or download is already running.");return;}
        if(practice){check(true);return;}
        LinearLayout box=new LinearLayout(host);
        box.setOrientation(LinearLayout.VERTICAL);
        int pad=(int)(22*host.getResources().getDisplayMetrics().density);
        box.setPadding(pad,pad/2,pad,0);
        TextView info=new TextView(host);
        info.setText("Fretline "+current.versionName+" · Android\n\n"+(source().isEmpty()?
            "Enter the GitHub repository that publishes Fretline releases. Only use a source you trust.":
            "Fretline checks the APK checksum, version and signing certificate before opening the Android installer."));
        box.addView(info);
        EditText field=new EditText(host);
        field.setSingleLine(true);field.setHint("owner/repository");
        field.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_URI);
        field.setText(source());box.addView(field);
        CheckBox auto=new CheckBox(host);auto.setText("Check once a day when I open Fretline");
        auto.setChecked(prefs.getBoolean("auto",true));box.addView(auto);
        TextView note=new TextView(host);note.setText("Tabs stay on this device. Keep Play Protect on. If it flags the app as harmful, stop the installation.");box.addView(note);
        AlertDialog d=new AlertDialog.Builder(host).setTitle("App updates").setView(box)
            .setPositiveButton("Check now",null).setNeutralButton("Save",null).setNegativeButton("Cancel",null).create();
        d.show();
        for(int button:new int[]{AlertDialog.BUTTON_POSITIVE,AlertDialog.BUTTON_NEUTRAL}){
            d.getButton(button).setOnClickListener(v->{
                String value=field.getText().toString().trim();
                try{
                    String repo=value.isEmpty()&&button==AlertDialog.BUTTON_NEUTRAL?"":Release.repo(value);
                    SharedPreferences.Editor edit=prefs.edit();
                    if(!source().equals(repo))edit.remove("last");
                    edit.putString("repo",repo).putBoolean("auto",auto.isChecked()).apply();
                    d.dismiss();
                    if(button==AlertDialog.BUTTON_POSITIVE)check(true);
                    else toast(repo.isEmpty()?"No release source configured.":"Update settings saved.");
                }catch(IllegalArgumentException e){field.setError(e.getMessage());}
            });
        }
    }
    private void check(boolean manual){
        if(busy||source().isEmpty())return;
        busy=true;
        String repo=source();
        if(manual)toast("Checking GitHub Releases…");
        queue.execute(()->{
            try{
                Release release=practice?Release.latestPractice(current.versionCode):Release.latest(repo,current.versionCode);
                host.runOnUiThread(()->{
                    busy=false;
                    if(!valid()||!repo.equals(source()))return;
                    prefs.edit().putLong("last",System.currentTimeMillis()).apply();
                    if(release==null){if(manual)toast("Fretline "+current.versionName+" is up to date.");return;}
                    new AlertDialog.Builder(host).setTitle("Fretline "+release.tag+" is available")
                        .setMessage("Download the update from "+repo+"? Your saved tabs stay on this device. Android will ask you to confirm.")
                        .setNegativeButton("Later",null).setPositiveButton("Update",(d,b)->download(repo,release)).show();
                });
            }catch(Exception e){
                host.runOnUiThread(()->{
                    busy=false;
                    if(!manual){
                        // Back off after an unavailable network or repository.
                        prefs.edit().putLong("last",System.currentTimeMillis()-DAY+3600000).apply();
                    }else toast(e instanceof FileNotFoundException?"No public release found. Check the repository name.":"Couldn’t check for a compatible release. Try again later.");
                });
            }
        });
    }
    private void download(String repo,Release release){
        busy=true;toast("Downloading and verifying the update…");
        queue.execute(()->{
            File temp=new File(host.getCacheDir(),"pending.apk");
            try{
                release.download(temp);
                PackageInfo candidate=host.getPackageManager().getPackageArchiveInfo(temp.getAbsolutePath(),flags());
                if(candidate==null)throw new IOException();
                byte[] cert=signer(candidate);
                boolean matches=practice?release.matchesPractice(candidate.versionName,cert):
                    release.matchesRelease(repo,candidate.versionName,cert);
                if(!matches||
                    !Release.trusted(current.packageName,version(current),signer(current),
                        candidate.packageName,version(candidate),cert,release.code))throw new IOException();
                if(!temp.renameTo(UpdateFile.file(host)))throw new IOException();
                host.runOnUiThread(()->{
                    busy=false;
                    if(!valid())return;
                    toast("Fretline "+release.tag+" · Checksum and signature verified");
                    install();
                });
            }catch(Exception e){
                temp.delete();
                host.runOnUiThread(()->{busy=false;toast("Update unavailable or verification failed. Your app is unchanged.");});
            }
        });
    }
    private void install(){
        if(!UpdateFile.file(host).isFile()){toast("Please download the update again.");return;}
        if(!host.getPackageManager().canRequestPackageInstalls()){
            new AlertDialog.Builder(host).setTitle("Allow updates from Fretline")
                .setMessage("In Android settings, allow this source, then return to finish the update.")
                .setNegativeButton("Cancel",null).setPositiveButton("Open settings",(d,b)->{
                    try{
                        waitingForPermission=true;
                        host.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+host.getPackageName())));
                    }catch(ActivityNotFoundException|SecurityException e){waitingForPermission=false;toast("Installation is restricted on this device.");}
                }).show();
            return;
        }
        Intent intent=new Intent(Intent.ACTION_VIEW).setDataAndType(UpdateFile.uri(host),UpdateFile.MIME)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try{host.startActivity(intent);}catch(ActivityNotFoundException|SecurityException e){toast("Android could not open the installer.");}
    }
}

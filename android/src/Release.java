package app.fretline.tabs;

import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.regex.*;
import org.json.*;

/** Policy and bounded HTTPS client shared by the updater and its JVM tests. */
final class Release {
    private static final Pattern REPO = Pattern.compile("([A-Za-z0-9][A-Za-z0-9-]{0,38})/([A-Za-z0-9_.-]{1,100})");
    private static final Pattern APK = Pattern.compile("Fretline-([1-9][0-9]{0,8})[.]apk");
    private static final int MAX_BYTES=32*1024*1024;
    static final String PRACTICE_PACKAGE="app.fretline.practice";
    private static final String PRACTICE_SIGNER="5f9100b840a34415c06bff52c36feb9769c11c770b6d3e3cf56aa5df4918cb8b";
    static final String OFFICIAL_REPO="serterr123/Fretline";
    private static final String OFFICIAL_SIGNER="a97178fa0b5c3397584370e85ea5cc02087700dae80f6edb3e9292fb5e19a88d";
    final String tag, link, digest;
    final int code, bytes;
    Release(String tag,String link,String digest,int code,int bytes){
        this.tag=tag;this.link=link;this.digest=digest;this.code=code;this.bytes=bytes;
    }
    static String repo(String raw){
        String s=raw.trim().replaceFirst("(?i)^https://github[.]com/","").replaceFirst("/$","");
        if(s.split("/").length>2)s=s.replaceFirst("/releases(/latest)?$","");
        if(!REPO.matcher(s).matches()||s.endsWith("/.")||s.contains(".."))throw new IllegalArgumentException("Enter a GitHub owner and repository, for example owner/fretline.");
        return s;
    }
    static Release parse(String repository,JSONObject data,int current) throws JSONException,IOException {
        String tag=data.getString("tag_name");
        if(data.optBoolean("draft")||data.optBoolean("prerelease")||!tag.matches("v[0-9]+([.][0-9]+){1,3}"))
            throw new IOException("Unexpected release");
        JSONArray assets=data.getJSONArray("assets");
        for(int i=0;i<assets.length();i++){
            JSONObject asset=assets.getJSONObject(i);
            String filename=asset.getString("name");
            Matcher m=APK.matcher(filename);
            if(!m.matches())continue;
            int code=Integer.parseInt(m.group(1));
            Release result=asset(repository,tag,asset,code);
            return code>current?result:null;
        }
        throw new IOException("Release has no Fretline installer");
    }
    private static Release asset(String repository,String tag,JSONObject asset,int code)throws JSONException,IOException{
        String filename=asset.getString("name");
        String link="https://github.com/"+repo(repository)+"/releases/download/"+tag+"/"+filename;
        String digest=asset.getString("digest");
        long bytes=asset.getLong("size");
        if(!link.equalsIgnoreCase(asset.getString("browser_download_url"))||!digest.matches("sha256:[a-f0-9]{64}")||bytes<=0||bytes>MAX_BYTES)
            throw new IOException("Unexpected metadata");
        return new Release(tag,link,digest,code,(int)bytes);
    }
    // Gold builds are deliberately excluded from GitHub's /latest pointer.
    // The version-to-build mapping is enforced by verify-practice.sh.
    static Release practice(JSONArray list,int installed)throws JSONException,IOException{
        JSONObject newest=null;
        int code=-1;
        for(int i=0;i<list.length();i++){
            JSONObject item=list.getJSONObject(i);
            String tag=item.optString("tag_name");
            if(item.optBoolean("draft")||item.optBoolean("prerelease")||
               !tag.matches("v0[.]4[.](0|[1-9][0-9]{0,7})"))continue;
            int candidate=25+Integer.parseInt(tag.substring(5));
            if(candidate>code){newest=item;code=candidate;}
        }
        if(newest==null)throw new IOException("No practice release found");
        if(code<=installed)return null;
        String tag=newest.getString("tag_name");
        JSONArray assets=newest.getJSONArray("assets");
        for(int i=0;i<assets.length();i++){
            JSONObject apk=assets.getJSONObject(i);
            if(("Fretline-"+tag.substring(1)+".apk").equals(apk.getString("name")))
                return asset(OFFICIAL_REPO,tag,apk,code);
        }
        throw new IOException("Missing practice APK");
    }
    static Release latestPractice(int installed)throws Exception{
        ByteArrayOutputStream data=new ByteArrayOutputStream();
        fetch("https://api.github.com/repos/"+OFFICIAL_REPO+"/releases?per_page=100",4*1024*1024,null,data);
        return practice(new JSONArray(data.toString("UTF-8")),installed);
    }
    boolean matchesPractice(String version,byte[] cert)throws java.security.NoSuchAlgorithmException{
        return cert!=null&&tag.equals("v"+version)&&
            PRACTICE_SIGNER.equals(hex(MessageDigest.getInstance("SHA-256").digest(cert)));
    }
    static boolean allowedRedirect(URL u){
        String h=u.getHost().toLowerCase(Locale.ROOT);
        return "https".equals(u.getProtocol())&&u.getUserInfo()==null&&(u.getPort()==-1||u.getPort()==443)
            &&(h.equals("release-assets.githubusercontent.com")||h.equals("objects.githubusercontent.com")||h.equals("github.com"));
    }
    static boolean trusted(String pkg,long installedCode,byte[] oldCert,String newPkg,long newCode,byte[] newCert,int expected){
        return pkg.equals(newPkg)&&newCode==expected&&newCode>installedCode&&oldCert!=null&&newCert!=null&&MessageDigest.isEqual(oldCert,newCert);
    }
    private static String hex(byte[] bytes){
        StringBuilder text=new StringBuilder();
        for(byte b:bytes)text.append(String.format(Locale.ROOT,"%02x",b&255));
        return text.toString();
    }
    boolean matchesRelease(String repository,String version,byte[] cert)throws java.security.NoSuchAlgorithmException{
        if(version==null||cert==null||!tag.equals("v"+version))return false;
        // A fork can have its own key, but the official source has one known signer.
        return !OFFICIAL_REPO.equalsIgnoreCase(repo(repository))||
            OFFICIAL_SIGNER.equals(hex(MessageDigest.getInstance("SHA-256").digest(cert)));
    }
    static void copy(InputStream input,OutputStream output,int budget,String digest) throws Exception {
        MessageDigest sha=MessageDigest.getInstance("SHA-256");
        byte[] buffer=new byte[16384];
        int n,total=0;
        while((n=input.read(buffer))!=-1){
            total+=n;
            if(total>budget||Thread.currentThread().isInterrupted())throw new IOException("Invalid download");
            output.write(buffer,0,n);
            sha.update(buffer,0,n);
        }
        if(digest!=null){
            if(total!=budget||!digest.equals("sha256:"+hex(sha.digest())))throw new IOException("Release checksum mismatch");
        }
    }
    private static void fetch(String link,int budget,String digest,OutputStream out) throws Exception {
        URL url=new URL(link);
        for(int i=0;i<4;i++){
            HttpURLConnection c=(HttpURLConnection)url.openConnection();
            try{
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(10000);c.setReadTimeout(18000);
                c.setRequestProperty("User-Agent","Fretline-Android");
                c.setRequestProperty("Accept",digest==null?"application/vnd.github+json":"application/octet-stream");
                int status=c.getResponseCode();
                if(status>=300&&status<400&&digest!=null){
                    String location=c.getHeaderField("Location");
                    if(location==null)throw new IOException();
                    url=new URL(url,location);
                    if(!allowedRedirect(url))throw new IOException("Unexpected host");
                    continue;
                }
                if(status==404)throw new FileNotFoundException();
                if(status!=200||c.getContentLengthLong()>budget)throw new IOException();
                try(InputStream input=c.getInputStream()){copy(input,out,budget,digest);}
                return;
            }finally{c.disconnect();}
        }
        throw new IOException("Redirect limit");
    }
    static Release latest(String repository,int installed) throws Exception {
        ByteArrayOutputStream data=new ByteArrayOutputStream();
        fetch("https://api.github.com/repos/"+repo(repository)+"/releases/latest",1024*1024,null,data);
        return parse(repository,new JSONObject(data.toString("UTF-8")),installed);
    }
    void download(File file)throws Exception {
        try(FileOutputStream out=new FileOutputStream(file)){fetch(link,bytes,digest,out);}
    }
}

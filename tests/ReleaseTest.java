package app.fretline.tabs;
import java.io.*;
import java.net.*;
import org.json.*;

public final class ReleaseTest{
    interface Case{void test() throws Exception;}
    static void fails(Case action)throws Exception{
        try{action.test();}catch(Exception expected){return;}
        throw new AssertionError("Invalid input accepted");
    }
    static void require(boolean value){if(!value)throw new AssertionError();}
    public static void main(String[] args)throws Exception{
        String repo="example/fretline";
        require(Release.repo("https://github.com/example/fretline/releases/latest").equals(repo));
        require(Release.repo(repo).equals(repo));
        for(String invalid:new String[]{"../outside","owner/name?token=abc","https://elsewhere.com/foo","user/..","","user/a/b","name@host/x"})
            fails(()->Release.repo(invalid));
        require(Release.allowedRedirect(new URL("https://release-assets.githubusercontent.com/github-production-release-asset/1")));
        for(String host:new String[]{"http://github.com/","https://github.com.evil.example/","https://github.com:123/","https://user@github.com/"})
            require(!Release.allowedRedirect(new URL(host)));
        String digest="sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
        JSONObject asset=new JSONObject().put("name","Fretline-4.apk").put("digest",digest).put("size",3)
            .put("browser_download_url","https://github.com/example/fretline/releases/download/v0.3.1/Fretline-4.apk");
        JSONObject data=new JSONObject().put("tag_name","v0.3.1").put("assets",new JSONArray().put(asset));
        JSONObject goldAsset=new JSONObject().put("name","Fretline-0.4.10.apk").put("digest",digest).put("size",3)
            .put("browser_download_url","https://github.com/serterr123/Fretline/releases/download/v0.4.10/Fretline-0.4.10.apk");
        JSONObject gold=new JSONObject().put("tag_name","v0.4.10").put("assets",new JSONArray().put(asset).put(goldAsset));
        JSONArray feed=new JSONArray().put(data).put(new JSONObject().put("tag_name","v0.4.11").put("prerelease",true))
            .put(gold).put(new JSONObject().put("tag_name","v0.4.12").put("draft",true))
            .put(new JSONObject().put("tag_name","v0.4.9"));
        Release practice=Release.practice(feed,28);
        require(practice.code==35&&practice.tag.equals("v0.4.10")&&practice.link.endsWith("/Fretline-0.4.10.apk"));
        require(!practice.matchesPractice("0.4.10",new byte[]{1}));
        require(Release.practice(feed,35)==null&&Release.practice(feed,36)==null);
        fails(()->Release.practice(new JSONArray().put(data),28));
        goldAsset.put("name","Fretline-35.apk");
        fails(()->Release.practice(feed,28));
        goldAsset.put("name","Fretline-0.4.10.apk").put("digest","sha256:invalid");
        fails(()->Release.practice(feed,28));
        goldAsset.put("digest",digest).put("browser_download_url","https://example.com/Fretline-0.4.10.apk");
        fails(()->Release.practice(feed,28));
        Release release=Release.parse(repo,data,3);
        require(release.code==4);
        require(release.matchesRelease(repo,"0.3.1",new byte[]{1}));
        require(!release.matchesRelease(repo,"0.3.2",new byte[]{1}));
        require(!release.matchesRelease(repo,null,new byte[]{1}));
        require(!release.matchesRelease(repo,"0.3.1",null));
        require(!release.matchesRelease("SERTERR123/fretline","0.3.1",new byte[]{1}));
        // Use the public certificate in the last published APK. No signing key needed.
        try(java.util.jar.JarFile apk=new java.util.jar.JarFile("release/Fretline.apk")){
            try(InputStream input=apk.getInputStream(apk.getJarEntry("META-INF/FRETLINE.RSA"))){
                byte[] signer=java.security.cert.CertificateFactory.getInstance("X.509")
                    .generateCertificates(input).iterator().next().getEncoded();
                require(release.matchesRelease("serterr123/Fretline","0.3.1",signer));
            }
        }
        require(Release.parse(repo,data,4)==null);
        require(Release.parse(repo,data,5)==null);
        fails(()->Release.parse("example/other",data,3));
        data.put("prerelease",true);fails(()->Release.parse(repo,data,3));data.remove("prerelease");
        data.put("draft",true);fails(()->Release.parse(repo,data,3));data.remove("draft");
        asset.put("size",999999999);fails(()->Release.parse(repo,data,3));asset.put("size",3);
        asset.put("digest","sha256:invalid");fails(()->Release.parse(repo,data,3));
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        Release.copy(new ByteArrayInputStream("abc".getBytes()),out,3,digest);
        require(out.toString().equals("abc"));
        for(String invalid:new String[]{"ab","xyz","abcd"})fails(()->Release.copy(new ByteArrayInputStream(invalid.getBytes()),out,3,digest));
        byte[] old={1},other={2};
        require(Release.trusted("app",3,old,"app",4,old,4));
        require(!Release.trusted("app",3,old,"app",4,other,4));
        require(!Release.trusted("app",3,old,"app",3,old,3));
        require(!Release.trusted("app",3,old,"app",5,old,4));
        require(!Release.trusted("app",3,old,"other",4,old,4));
        require(!Release.trusted("app",3,old,"app",4,null,4));
        System.out.println("Release and signature policy tests passed");
    }
}

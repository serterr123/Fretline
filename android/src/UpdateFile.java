package app.fretline.tabs;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

/** The installer gets read-only access to one verified APK in the private cache. */
public final class UpdateFile extends ContentProvider {
    static Uri uri(Context context){return Uri.parse("content://"+context.getPackageName()+".update/Fretline.apk");}
    static final String MIME="application/vnd.android.package-archive";
    static File file(Context context){return new File(context.getCacheDir(),"Fretline.apk");}
    @Override public boolean onCreate(){return true;}
    @Override public String getType(Uri u){return uri(getContext()).equals(u)?MIME:null;}
    @Override public ParcelFileDescriptor openFile(Uri u,String mode)throws FileNotFoundException{
        if(!uri(getContext()).equals(u)||!"r".equals(mode))throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file(getContext()),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri u,String[] p,String s,String[] args,String order){
        if(!uri(getContext()).equals(u))return null;
        File f=file(getContext());
        if(p==null)p=new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
        MatrixCursor c=new MatrixCursor(p);
        MatrixCursor.RowBuilder row=c.newRow();
        for(String col:p){
            if(col.equals(OpenableColumns.SIZE))row.add(f.length());
            else if(col.equals(OpenableColumns.DISPLAY_NAME))row.add(f.getName());
            else row.add(null);
        }
        return c;
    }
    @Override public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
    @Override public int delete(Uri u,String s,String[] a){throw new UnsupportedOperationException();}
    @Override public int update(Uri u,ContentValues v,String s,String[] a){throw new UnsupportedOperationException();}
}

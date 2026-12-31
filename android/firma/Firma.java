import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.Collections;

/** Firma un APK y comprueba que la firma es buena: Firma entrada.apk salida.apk almacén clave alias */
public class Firma {
    public static void main(String[] a) throws Exception {
        KeyStore almacen = KeyStore.getInstance("PKCS12");
        try (InputStream en = new FileInputStream(a[2])) {
            almacen.load(en, a[3].toCharArray());
        }
        PrivateKey clave = (PrivateKey) almacen.getKey(a[4], a[3].toCharArray());
        X509Certificate certificado = (X509Certificate) almacen.getCertificate(a[4]);
        ApkSigner.SignerConfig quien =
                new ApkSigner.SignerConfig.Builder("bobo", clave, Collections.singletonList(certificado)).build();
        new ApkSigner.Builder(Collections.singletonList(quien))
                .setInputApk(new File(a[0])).setOutputApk(new File(a[1]))
                .setV1SigningEnabled(true).setV2SigningEnabled(true).setV3SigningEnabled(true)
                .build().sign();

        ApkVerifier.Result r = new ApkVerifier.Builder(new File(a[1])).build().verify();
        for (ApkVerifier.IssueWithParams e : r.getErrors()) System.out.println("ERROR " + e);
        for (ApkVerifier.IssueWithParams e : r.getWarnings()) System.out.println("aviso " + e);
        System.out.println("firma " + (r.isVerified() ? "correcta" : "INCORRECTA")
                + " (v2 " + r.isVerifiedUsingV2Scheme() + ", v3 " + r.isVerifiedUsingV3Scheme() + ")");
        if (!r.isVerified()) System.exit(1);
    }
}

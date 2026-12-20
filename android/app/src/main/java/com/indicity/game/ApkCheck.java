package com.indicity.game;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.os.Build;

import java.io.File;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Reads what an APK says about itself (package, version, lowest Android, signing certificates),
 * and the same for the installed app, so {@link Updater} can refuse anything Android would refuse
 * (or worse, accept from someone else) before the player is asked.
 *
 * The certificates are given as lower-case hex SHA-256 of their bytes, the same digest that
 * apksigner prints and CI writes into version.json as certSha256.
 */
final class ApkCheck {

    /** What one APK (or the installed app) says. */
    static final class Facts {
        final String packageName;
        final long versionCode;
        final int minSdk;
        /** The key(s) it is signed with now. */
        final List<String> signers;
        /** Its proof of key rotation, oldest key first (holds the current key last); may be empty. */
        final List<String> history;

        Facts(String packageName, long versionCode, int minSdk, List<String> signers, List<String> history) {
            this.packageName = packageName;
            this.versionCode = versionCode;
            this.minSdk = minSdk;
            this.signers = signers;
            this.history = history;
        }
    }

    private ApkCheck() {
    }

    /** The installed app (this one), or null when Android does not say. */
    static Facts installed(Context context) {
        PackageManager pm = context.getPackageManager();
        try {
            PackageInfo info;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                info = pm.getPackageInfo(context.getPackageName(),
                        PackageManager.PackageInfoFlags.of(PackageManager.GET_SIGNING_CERTIFICATES));
            } else {
                info = getPackageInfoOld(pm, context.getPackageName());
            }
            return facts(info);
        } catch (PackageManager.NameNotFoundException | RuntimeException e) {
            return null;
        }
    }

    /** A downloaded APK, or null when it is not a readable APK. */
    static Facts archive(Context context, File apk) {
        PackageManager pm = context.getPackageManager();
        String path = apk.getAbsolutePath();
        try {
            PackageInfo info;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                info = pm.getPackageArchiveInfo(path,
                        PackageManager.PackageInfoFlags.of(PackageManager.GET_SIGNING_CERTIFICATES));
            } else {
                info = getPackageArchiveInfoOld(pm, path, PackageManager.GET_SIGNING_CERTIFICATES);
            }
            Facts f = facts(info);
            if (f != null && f.signers.isEmpty()) {
                // Some Android versions leave signingInfo out for a file that is not installed.
                // The older question still gives the current signer(s) (without rotation history).
                f = factsFromOldSignatures(getPackageArchiveInfoOld(pm, path, oldSignaturesFlag()));
            }
            return f;
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static Facts facts(PackageInfo info) {
        if (info == null || info.packageName == null) {
            return null;
        }
        List<String> signers = new ArrayList<>();
        List<String> history = new ArrayList<>();
        SigningInfo s = info.signingInfo;
        if (s != null) {
            if (s.hasMultipleSigners()) {
                addAll(signers, s.getApkContentsSigners());
            } else {
                Signature[] current = s.getApkContentsSigners();
                Signature[] past = s.getSigningCertificateHistory();
                if (current != null && current.length > 0) {
                    addAll(signers, current);
                } else if (past != null && past.length > 0) {
                    addAll(signers, new Signature[] {past[past.length - 1]});
                }
                if (s.hasPastSigningCertificates()) {
                    addAll(history, past);
                }
            }
        }
        return new Facts(info.packageName, info.getLongVersionCode(), minSdkOf(info),
                Collections.unmodifiableList(signers), Collections.unmodifiableList(history));
    }

    private static Facts factsFromOldSignatures(PackageInfo info) {
        if (info == null || info.packageName == null) {
            return null;
        }
        List<String> signers = new ArrayList<>();
        addAll(signers, oldSignatures(info));
        return new Facts(info.packageName, info.getLongVersionCode(), minSdkOf(info),
                Collections.unmodifiableList(signers), Collections.<String>emptyList());
    }

    private static int minSdkOf(PackageInfo info) {
        return info.applicationInfo == null ? 0 : info.applicationInfo.minSdkVersion;
    }

    private static void addAll(List<String> into, Signature[] signatures) {
        if (signatures == null) {
            return;
        }
        for (Signature sig : signatures) {
            if (sig != null) {
                into.add(sha256(sig.toByteArray()));
            }
        }
    }

    /** Lower-case hex SHA-256. */
    static String sha256(byte[] bytes) {
        try {
            return UpdateRules.hex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);     // every Android has SHA-256
        }
    }

    // ---- the forms Android 10 to 12 know (replaced by PackageInfoFlags in Android 13) ----

    @SuppressWarnings("deprecation")
    private static PackageInfo getPackageInfoOld(PackageManager pm, String name)
            throws PackageManager.NameNotFoundException {
        return pm.getPackageInfo(name, PackageManager.GET_SIGNING_CERTIFICATES);
    }

    @SuppressWarnings("deprecation")
    private static PackageInfo getPackageArchiveInfoOld(PackageManager pm, String path, int flags) {
        return pm.getPackageArchiveInfo(path, flags);
    }

    /**
     * GET_SIGNATURES, the question from before key rotation existed. Only used for a downloaded
     * file when the newer question gave no signer at all; with one signer it gives that signer.
     */
    @SuppressWarnings("deprecation")
    private static int oldSignaturesFlag() {
        return PackageManager.GET_SIGNATURES;
    }

    @SuppressWarnings("deprecation")
    private static Signature[] oldSignatures(PackageInfo info) {
        return info.signatures;
    }
}

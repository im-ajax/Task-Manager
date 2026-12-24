#!/bin/bash
# Builds, signs and checks the APK. Needs: aapt, dalvik-exchange, zipalign, apksigner, a JDK and the API 23 android.jar.
set -e; cd "$(dirname "$0")"; : "${KEY_PASS:?Set KEY_PASS to your signing key password first}"; export KEY_PASS; python3 build_www.py; JAR=/usr/lib/android-sdk/platforms/android-23/android.jar; rm -rf out; mkdir -p out/gen out/cls
aapt package -f -m -J out/gen -M AndroidManifest.xml -S res -I $JAR
javac -Xlint:-options -source 8 -target 8 -bootclasspath $JAR -d out/cls $(find java out/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output=out/classes.dex out/cls
aapt package -f -M AndroidManifest.xml -S res -A www -I $JAR -F out/raw.apk
(cd out && aapt add raw.apk classes.dex >/dev/null)
zipalign -f 4 out/raw.apk out/al.apk
[ -f key.jks ] || keytool -genkeypair -keystore key.jks -storepass:env KEY_PASS -keypass:env KEY_PASS -alias app -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=Task manager"
apksigner sign --ks key.jks --ks-pass env:KEY_PASS --min-sdk-version 26 --out Task-manager-phone.apk out/al.apk
apksigner verify --verbose --min-sdk-version 26 Task-manager-phone.apk | head -5

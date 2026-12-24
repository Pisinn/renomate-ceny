#!/bin/bash
# Sestaví build/nahlas.apk. Potřebuje ANDROID_HOME (platforms;android-34, build-tools;34.0.0), JDK 17+
# a podpisový klíč: nahlas.jks + klic.properties s řádkem heslo=... (nejsou v repozitáři).
set -euo pipefail
cd "$(dirname "$0")"
VERZE=4   # před každým vydáním zvýšit
BT=$ANDROID_HOME/build-tools/34.0.0
JAR=$ANDROID_HOME/platforms/android-34/android.jar
HESLO=$(sed -n 's/^heslo=//p' klic.properties); export HESLO

rm -rf build && mkdir -p build/tridy
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/1.apk -I "$JAR" --manifest AndroidManifest.xml --java build -A assets \
  --min-sdk-version 26 --target-sdk-version 34 --version-code $VERZE --version-name "1.$((VERZE - 1))" build/res.zip
# -parameters: bez něj d8 34.0.0 padá na třídách z JDK 21
javac -parameters -encoding UTF-8 --release 17 -cp "$JAR" -d build/tridy build/cz/nahlas/app/R.java java/cz/nahlas/app/*.java
"$BT/d8" --release --min-api 26 --lib "$JAR" --output build $(find build/tridy -name '*.class')
(cd build && zip -q 1.apk classes.dex)
"$BT/zipalign" -f 4 build/1.apk build/2.apk
"$BT/apksigner" sign --ks nahlas.jks --ks-key-alias nahlas --ks-pass env:HESLO --out build/nahlas.apk build/2.apk
"$BT/apksigner" verify build/nahlas.apk && ls -l build/nahlas.apk

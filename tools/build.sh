#!/usr/bin/env bash
# SDK-only build used locally and in GitHub Actions. No Gradle caches or Maven dependencies.
set -euo pipefail
cd "$(dirname "$0")/.."
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
: "${SDK:?Set ANDROID_HOME to the Android SDK root}"
BT="$SDK/build-tools/${BUILD_TOOLS_VERSION:-35.0.0}"
PLATFORM="$SDK/platforms/android-35/android.jar"
for tool in aapt2 d8 zipalign apksigner; do test -x "$BT/$tool" || { echo "Missing $BT/$tool" >&2; exit 1; }; done
test -f "$PLATFORM" || { echo 'Missing SDK platform 35' >&2; exit 1; }
mkdir -p build dist
WORK="$(mktemp -d "$PWD/build/apk.XXXXXX")"
trap 'rm -rf -- "$WORK"' EXIT
cd "$WORK"
ROOT="$(cd ../.. && pwd)"
APP="$ROOT/app/src/main"
mkdir classes dex
"$BT/aapt2" compile --dir "$APP/res" -o res.zip
"$BT/aapt2" link -I "$PLATFORM" -o base.apk --manifest "$APP/AndroidManifest.xml" \
    -A "$APP/assets" -0 mp3 -0 webp -0 woff2 res.zip
if command -v javac >/dev/null; then
    compiler=(javac)
else
    compiler=(java -m jdk.compiler/com.sun.tools.javac.Main)
fi
"${compiler[@]}" -encoding UTF-8 -source 8 -target 8 -Xlint:-options -bootclasspath "$PLATFORM" \
    -d classes "$APP/java/app/kasumi/sudoku/MainActivity.java"
"$BT/d8" --min-api 26 --release --lib "$PLATFORM" --output dex classes/app/kasumi/sudoku/*.class
zip -q -j base.apk dex/classes.dex
"$BT/zipalign" -P 16 -f 4 base.apk aligned.apk
if [[ -z "${KASUMI_KEYSTORE:-}" ]]; then
    export KASUMI_KEYSTORE="$WORK/test.p12"
    export KASUMI_PASSWORD="$(openssl rand -hex 24)"
    keytool -genkeypair -alias kasumi -keyalg RSA -keysize 3072 -validity 10000 -storetype PKCS12 \
        -keystore "$KASUMI_KEYSTORE" -storepass:env KASUMI_PASSWORD -keypass:env KASUMI_PASSWORD \
        -dname 'CN=Kasumi Test Build' -noprompt
    echo 'Using an isolated test signature. Specify a signing key to produce upgradeable builds.'
fi
: "${KASUMI_PASSWORD:?Missing keystore password}"
OUT="$ROOT/dist/Kasumi-Sudoku.apk"
"$BT/apksigner" sign --ks "$KASUMI_KEYSTORE" --ks-key-alias kasumi --ks-pass env:KASUMI_PASSWORD \
    --key-pass env:KASUMI_PASSWORD --v4-signing-enabled false --out "$OUT" aligned.apk
"$BT/zipalign" -c -P 16 4 "$OUT"
"$BT/apksigner" verify --verbose --print-certs "$OUT"
cd "$ROOT/dist"
sha256sum Kasumi-Sudoku.apk > Kasumi-Sudoku.apk.sha256
cat Kasumi-Sudoku.apk.sha256

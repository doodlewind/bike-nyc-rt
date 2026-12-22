#!/bin/zsh
# Plays .threert/package off screen. tools/run.sh [seconds] [WxH]; then tools/js.sh 'code'
cd "$(dirname $0)/.."; mkdir -p stage; rm -f stage/quit stage/cmd.js stage/cmd.out
R=../ThreeRT-bike
BIN=$(ls -t $R/android/native/target/device/build/threert-android/*/out/threert_android-*(N.x) | head -1)
# JavaScriptCore compiles only in a process that may (allow-jit), as the shipped client.
codesign -d --entitlements - $BIN 2>/dev/null | grep -q allow-jit || codesign -s - -f --entitlements $R/macos/ThreeRT/ThreeRT.entitlements $BIN 2>/dev/null
PKG_DIR=${PKG:-$PWD/.threert/package} PKG_PAGE=$R/macos/build/ThreeRT.app/Contents/Resources/page PKG_OUT=$PWD/stage PKG_SECONDS=${1:-50} PKG_SIZE=${2:-1920x1080} \
  $BIN --ignored --nocapture --test-threads=1 package_test::package > stage/run.log 2>&1

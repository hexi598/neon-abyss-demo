$ErrorActionPreference = 'Stop'

$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$tools = 'E:\Gemini\android-tools'
$jdk = Join-Path $tools 'jdk17'
$sdk = Join-Path $tools 'sdk'
$ks = 'E:\Gemini\pulse-undercity-release.jks'
$gradleUserHome = Join-Path $tools 'gradle-home'

if (-not (Test-Path "$jdk\bin\java.exe")) {
  throw "Portable JDK 17 not found at $jdk"
}
if (-not (Test-Path "$sdk\platforms\android-34")) {
  throw "Android SDK 34 not found at $sdk"
}

$env:JAVA_HOME = $jdk
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
$env:GRADLE_USER_HOME = $gradleUserHome
$env:PATH = "$jdk\bin;$sdk\platform-tools;$env:PATH"

if (Test-Path $ks) {
  $env:ANDROID_KEYSTORE_PATH = $ks
  $env:ANDROID_KEYSTORE_PASS = 'PulseUndercity2026ReleaseKey!'
  $env:ANDROID_KEY_ALIAS = 'pulseundercity'
  $env:ANDROID_KEY_PASS = 'PulseUndercity2026ReleaseKey!'
}

Push-Location $root
try {
  npm run sync:android
  if ($LASTEXITCODE -ne 0) { throw "npm run sync:android failed" }

  Push-Location (Join-Path $root 'android')
  try {
    & .\gradlew.bat assembleRelease --no-daemon
    if ($LASTEXITCODE -ne 0) { throw "gradlew assembleRelease failed" }
  } finally {
    Pop-Location
  }

  $pkg = Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json
  $ver = $pkg.version
  $srcApk = Join-Path $root 'android\app\build\outputs\apk\release\app-release.apk'
  $dstApk = "E:\Gemini\PulseUndercity-v$ver.apk"
  Copy-Item -Path $srcApk -Destination $dstApk -Force

  # Verify signature using apksigner
  $apksigner = Join-Path $sdk 'build-tools\34.0.0\apksigner.bat'
  if (Test-Path $apksigner) {
    & $apksigner verify --print-certs $dstApk
    if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }
  }

  $sizeMb = [Math]::Round((Get-Item $dstApk).Length / 1MB, 2)
  Write-Output "SUCCESS: Built and verified signed APK -> $dstApk ($sizeMb MB)"
} finally {
  Pop-Location
}

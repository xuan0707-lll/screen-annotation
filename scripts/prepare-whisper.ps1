#Requires -Version 7.0
# Build on Windows with CMake and Visual Studio's Desktop development with C++.
# All network access happens at build time. No downloaded binary is executed.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if (-not $IsWindows) { throw 'Run this build step on Windows x64.' }

$lock = Get-Content -LiteralPath "$PSScriptRoot/whisper-lock.json" -Raw | ConvertFrom-Json
$dest = Join-Path (Split-Path $PSScriptRoot) 'release/whisper'
$work = Join-Path ([IO.Path]::GetTempPath()) ('whisper-' + [IO.Path]::GetRandomFileName())
[IO.Directory]::CreateDirectory($work) | Out-Null

function Get-VerifiedFile($spec, [string]$path) {
    if ((Test-Path -LiteralPath $path -PathType Leaf) -and
        (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -eq $spec.sha256) { return }
    $temp = Join-Path $work 'download'
    & curl.exe --proto '=https' --proto-redir '=https' --fail --silent --show-error --location --retry 3 --connect-timeout 30 --max-time 600 --output $temp $spec.url
    if ($LASTEXITCODE -ne 0) { throw "Download failed: $($spec.url)" }
    if ((Get-FileHash -LiteralPath $temp -Algorithm SHA256).Hash -ne $spec.sha256) {
        throw "SHA256 mismatch: $($spec.url)"
    }
    Move-Item -LiteralPath $temp -Destination $path -Force
}

try {
    [IO.Directory]::CreateDirectory($dest) | Out-Null
    Get-VerifiedFile $lock.model (Join-Path $dest $lock.model.name)
    Get-VerifiedFile $lock.source "$work/source.tar.gz"
    & tar.exe -xzf "$work/source.tar.gz" -C $work
    if ($LASTEXITCODE -ne 0) { throw 'Failed to extract whisper.cpp' }
    $src = Join-Path $work "whisper.cpp-$($lock.source.version)"

    # The CLI takes narrow argv. Let Windows convert it to UTF-8, including
    # file paths under non-ASCII user profiles and initial prompts in Chinese.
    @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
  <application xmlns="urn:schemas-microsoft-com:asm.v3">
    <windowsSettings>
      <activeCodePage xmlns="http://schemas.microsoft.com/SMI/2019/WindowsSettings">UTF-8</activeCodePage>
    </windowsSettings>
  </application>
</assembly>
'@ | Set-Content -LiteralPath "$src/examples/cli/utf8.manifest" -Encoding utf8NoBOM
    Add-Content -LiteralPath "$src/examples/cli/CMakeLists.txt" -Value "`ntarget_sources(whisper-cli PRIVATE utf8.manifest)"

    # Static MSVC and ggml builds. No runtime installers or OpenMP DLL needed.
    # Override x86 flags explicitly: GGML_NATIVE=OFF alone still enables AVX2.
    $common = @(
        '-A', 'x64', '-DCMAKE_POLICY_DEFAULT_CMP0091=NEW', '-DCMAKE_MSVC_RUNTIME_LIBRARY=MultiThreaded',
        '-DBUILD_SHARED_LIBS=OFF', '-DWHISPER_BUILD_IS_DEV=OFF', '-DWHISPER_BUILD_TESTS=OFF',
        '-DWHISPER_CURL=OFF', '-DGGML_OPENMP=OFF', '-DGGML_NATIVE=OFF', '-DGGML_LLAMAFILE=OFF',
        '-DGGML_SSE42=OFF', '-DGGML_AVX=OFF', '-DGGML_BMI2=OFF'
    )
    foreach ($avx in @('OFF','ON')) {
        $build = Join-Path $work "build-$avx"
        $name = if ($avx -eq 'ON') { 'whisper-cli-avx2.exe' } else { 'whisper-cli.exe' }
        & cmake -S $src -B $build @common "-DGGML_AVX2=$avx"
        if ($LASTEXITCODE -ne 0) { throw "Failed to configure $name" }
        & cmake --build $build --config Release --target whisper-cli --parallel 4
        if ($LASTEXITCODE -ne 0) { throw "Failed to build $name" }
        $exe = Join-Path $dest $name
        Copy-Item -LiteralPath "$build/bin/Release/whisper-cli.exe" -Destination $exe -Force
        if ($avx -eq 'OFF' -or [System.Runtime.Intrinsics.X86.Avx2]::IsSupported) {
            $version = & $exe --version
            if ($LASTEXITCODE -ne 0 -or $version -ne "whisper.cpp version: $($lock.source.version)") {
                throw "$name did not report the expected version: $version"
            }
            Write-Host "$name $version"
        }
    }
} finally {
    Remove-Item -LiteralPath $work -Recurse -Force
}

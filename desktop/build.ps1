param([switch] $SmokeTest)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$framework = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
$version = '1.0.3537.50'
$cache = Join-Path $root '.work/deps'
$destination = Join-Path $root 'dist/Di-Di-Windows-x64'
$archive = Join-Path $cache "webview2-$version.zip"
$sdk = Join-Path $cache "webview2-$version"
$checksum = '5EA526BBD728ADDA0DA4D31219267E96460494A427E4894C4E09D9F320F4B9AA'
[void][System.IO.Directory]::CreateDirectory($cache)
[void][System.IO.Directory]::CreateDirectory($destination)
if (!(Test-Path -LiteralPath $archive)) {
    $url = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg"
    Invoke-WebRequest -Uri $url -OutFile $archive -UseBasicParsing
}
if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $checksum) {
    throw 'Unexpected WebView2 SDK checksum'
}
if (!(Test-Path -LiteralPath (Join-Path $sdk 'lib/net462/Microsoft.Web.WebView2.Core.dll'))) {
    Expand-Archive -LiteralPath $archive -DestinationPath $sdk -Force
}
$bindings = @('lib/net462/Microsoft.Web.WebView2.Core.dll','lib/net462/Microsoft.Web.WebView2.Wpf.dll','runtimes/win-x64/native/WebView2Loader.dll','LICENSE.txt','NOTICE.txt')
foreach ($file in $bindings) {
    Copy-Item -LiteralPath (Join-Path $sdk $file) -Destination $destination -Force
}
& node.exe (Join-Path $root 'tools/portable.cjs')
if ($LASTEXITCODE -ne 0) { throw 'HTML build failed' }
& node.exe (Join-Path $root 'tools/icon.cjs')
if ($LASTEXITCODE -ne 0) { throw 'Icon build failed' }
Copy-Item -LiteralPath (Join-Path $root 'dist/Di-Di.html') -Destination $destination -Force
$exe = Join-Path $destination 'Di Di.exe'
$single = Join-Path $root 'dist/Di-Di.exe'
$references = @('System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Xaml.dll','WPF/WindowsBase.dll','WPF/PresentationCore.dll','WPF/PresentationFramework.dll') | ForEach-Object { '/reference:'+(Join-Path $framework $_) }
$references += '/reference:'+(Join-Path $destination 'Microsoft.Web.WebView2.Core.dll')
$references += '/reference:'+(Join-Path $destination 'Microsoft.Web.WebView2.Wpf.dll')
$references += '/reference:'+(Join-Path $framework 'WPF/UIAutomationClient.dll')
$references += '/reference:'+(Join-Path $framework 'WPF/UIAutomationTypes.dll')
$settings = @('/nologo','/target:winexe','/platform:x64','/codepage:65001','/optimize+',"/win32icon:$root/dist/Di-Di.ico")
$sources = @((Join-Path $PSScriptRoot 'DiDi.cs'), (Join-Path $PSScriptRoot 'Capture.cs'))
& $compiler @settings "/out:$exe" @references @sources
if ($LASTEXITCODE -ne 0) { throw 'Windows build failed' }
$resources = foreach ($file in ($bindings + 'Di-Di.html')) {
    $name = [System.IO.Path]::GetFileName($file)
    '/resource:' + (Join-Path $destination $name) + ',' + $name
}
& $compiler @settings "/out:$single" /main:DiDi.Bundle @references @resources (Join-Path $PSScriptRoot 'Bundle.cs') @sources
if ($LASTEXITCODE -ne 0) { throw 'Single-file build failed' }
if ($SmokeTest) {
    foreach ($program in @($exe,$single)) {
        $check = Start-Process -FilePath $program -ArgumentList '--smoke-test' -WindowStyle Hidden -Wait -PassThru
        if ($check.ExitCode -ne 0) { throw "$program smoke test returned $($check.ExitCode)" }
        Write-Output "$program loaded the desktop and passed the pointer test."
    }
}
Compress-Archive -LiteralPath $destination -DestinationPath (Join-Path $root 'dist/Di-Di-Windows-x64.zip') -Force
Write-Output $exe
Write-Output $single

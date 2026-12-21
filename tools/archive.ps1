param([switch]$IncludeSources)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$dist = Join-Path $root 'dist'
$cast = @('collie','shepherd','westie','rabbit','pomeranian')

function Export-DiDiArchive([string]$name, [hashtable]$files) {
    $level = [System.IO.Compression.CompressionLevel]::Optimal
    $archive = Join-Path $dist "Di~~-$name.zip"
    $source = @{}
    foreach($target in $files.Keys) {
        if ($target -match '(^/|\\|\.\.|golden)') { throw "Bad entry $target" }
        $item = Get-Item -LiteralPath (Join-Path $root $files[$target])
        if (!$item.FullName.StartsWith($root+'\') -or !$item.Length) { throw "Invalid source $target" }
        $source[$target] = $item
    }
    $outStream = [IO.File]::Open($archive,[IO.FileMode]::Create)
    try {
        $zip = [IO.Compression.ZipArchive]::new($outStream,[IO.Compression.ZipArchiveMode]::Create)
        try {
            foreach ($target in ($files.Keys | Sort-Object)) {
                [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$source[$target].FullName,$target,$level)
            }
        } finally { $zip.Dispose() }
    } finally { $outStream.Dispose() }

    $check = [IO.Compression.ZipFile]::OpenRead($archive)
    try {
        if($check.Entries.Count -ne $files.Count) {throw "Incomplete zip $archive"}
        foreach ($entry in $check.Entries) {
            if($entry.Length -ne $source[$entry.FullName].Length){throw "Wrong size for $($entry.FullName)"}
            $stream = $entry.Open()
            try { $stream.CopyTo([IO.Stream]::Null) } finally { $stream.Dispose() }
        }
    } finally { $check.Dispose() }
    Write-Output "$archive   $($files.Count) files"
}

$gifs = @{'README.md'='docs/animations.md'}
foreach ($name in $cast) {
    foreach ($action in @('idle','typing','mouse')) {
        $gifs["scenes/$name/$action.gif"]="dist/gifs/$name/$action.gif"
    }
    foreach ($action in @('idle','typing','mouse','walk')) {
        $gifs["layers/$name/$action.gif"]="dist/layers/$name/$action.gif"
    }
    foreach ($other in $cast) {
        if($name -eq $other) {continue}
        $gif="exchanges/$name-to-$other.gif"
        $gifs[$gif]="dist/$gif"
    }
}
foreach ($action in @('greet','exit')) {
    $gifs["layers/pomeranian/$action.gif"]="dist/layers/pomeranian/$action.gif"
}
if($gifs.Count -ne 58){throw 'Expected 57 GIFs and the index'}
Export-DiDiArchive 'GIF' $gifs

$art = @{'lineup.png'='art/lineup.png';'rabbit.png'='dist/art/rabbit.png';'rabbit-lookback.png'='art/rabbit-lookback-hd.png'}
$art['pomeranian.png']='art/dogs/pomeranian-prototype.png'
$art['Di~~.ico']='dist/Di~~.ico'
$art['Di~~-Icon.png']='dist/Di~~-Icon.png'
foreach($name in $cast[0..2]){
    $art["$name.png"]="art/dogs/$name.png"
    foreach($pose in @('turn','profile')){$art["$pose/$name.png"]="art/dogs/$pose/$name.png"}
}
Export-DiDiArchive 'Art' $art

if ($IncludeSources) {
    $seedance = @{'seedance.json'='art/seedance.json'}
    $clips = (Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $root 'art/seedance.json') | ConvertFrom-Json).clips
    foreach ($clip in $clips) {
        $seedance[$clip.file]='dist/'+$clip.file
        $seedance[$clip.reference]='art/'+$clip.reference
    }
    if ($seedance.Count -ne 37) {throw 'Expected 18 takes and 18 plates'}
    Export-DiDiArchive 'Seedance-720p' $seedance
}

$bundle = @{'README.md'='docs/animations.md'}
foreach ($name in @('Di~~.exe','Di~~.html','Di~~-Motion.html','Di~~-GIF.zip','Di~~-Art.zip')) {
    $bundle[$name]='dist/'+$name
}
foreach ($name in @('Di~~-Walkthrough.mp4','Di~~-Typing-720p.mp4')) {
    if (Test-Path -LiteralPath (Join-Path $dist $name) -PathType Leaf) {
        $bundle[$name]='dist/'+$name
    }
}
Export-DiDiArchive 'Complete' $bundle

# Read-only preflight shared by the updater, Setup and the uninstaller.
# Output is a status token and (only for a recognized installation) the EXE version.
param([string]$Directory = $env:LLLLVLV_INSTALL_DIR, [string]$Target = $env:LLLLVLV_TARGET_VERSION, [string]$Mode = 'app')
$ErrorActionPreference = 'Stop'
function Finish-Inspection([string]$result) {
    [Console]::Write($result)
    exit 0
}

$root = [IO.Path]::GetFullPath($Directory).TrimEnd('\')
$id = 'f75353b1-16ff-5b48-b365-927671ef7528'
$existing = @()
foreach ($hive in 'CurrentUser','LocalMachine') {
    $base = [Microsoft.Win32.RegistryKey]::OpenBaseKey($hive, 'Registry64')
    $registration = $base.OpenSubKey("Software\$id")
    $uninstall = $base.OpenSubKey("Software\Microsoft\Windows\CurrentVersion\Uninstall\$id")
    if (!$registration -and !$uninstall) { continue }
    if (!$registration -or !$uninstall) { Finish-Inspection 'registration' }
    $existing += [pscustomobject]@{
        Folder = [string]$registration.GetValue('InstallLocation')
        Command = [string]$uninstall.GetValue('UninstallString')
    }
}

if (!$existing.Count) {
    if ($Mode -eq 'initial') { Finish-Inspection 'new' }
    if ($Mode -ne 'setup') { Finish-Inspection 'registration' }
    if ((Test-Path -LiteralPath $root) -and (Get-ChildItem -LiteralPath $root -Force | Select-Object -First 1)) {
        Finish-Inspection 'occupied'
    }
    Finish-Inspection 'new'
}
if ($existing.Count -ne 1 -or $existing[0].Folder.TrimEnd('\') -ne $root) {
    Finish-Inspection 'location'
}

# The previous uninstaller can remove the whole tree even with KEEP_APP_DATA.
$pointer = Join-Path ([Environment]::GetFolderPath('ApplicationData')) 'Freebo-data-location.json'
$paths = @((Join-Path (Split-Path $pointer) 'Freebo'))
if (Test-Path -LiteralPath $pointer) {
    $location = Get-Content -Raw -Encoding UTF8 -LiteralPath $pointer | ConvertFrom-Json
    $paths += $location.current, $location.pending.source, $location.pending.target
}
foreach ($path in $paths) {
    if (!$path) { continue }
    $profile = [IO.Path]::GetFullPath($path).TrimEnd('\')
    if ($profile -eq $root -or $profile.StartsWith("$root\", [StringComparison]::OrdinalIgnoreCase)) {
        Finish-Inspection 'profile'
    }
}

$exe = Join-Path $root 'Lllllvlv.exe'
$remover = Join-Path $root 'Uninstall Lllllvlv.exe'
if ($existing[0].Command -notmatch '^"([^"]+)"' -or $Matches[1] -ne $remover -or
    !(Test-Path -LiteralPath $remover -PathType Leaf) -or !(Test-Path -LiteralPath $exe -PathType Leaf)) {
    Finish-Inspection 'registration'
}
$info = (Get-Item -LiteralPath $exe).VersionInfo
if ($info.ProductName -ne 'Lllllvlv') { Finish-Inspection 'registration' }
$installed = [version]::new($info.FileMajorPart, $info.FileMinorPart, $info.FileBuildPart)
if ($Mode -ne 'uninstall' -and $installed -gt [version]$Target) { Finish-Inspection 'older' }

$files = @('Lllllvlv.exe','Uninstall Lllllvlv.exe','uninstallerIcon.ico','chrome_100_percent.pak',
    'chrome_200_percent.pak','d3dcompiler_47.dll','dxcompiler.dll','dxil.dll','ffmpeg.dll',
    'icudtl.dat','libEGL.dll','libGLESv2.dll','LICENSE.electron.txt','LICENSES.chromium.html',
    'resources.pak','snapshot_blob.bin','v8_context_snapshot.bin','version','vk_swiftshader.dll',
    'vk_swiftshader_icd.json','vulkan-1.dll','debug.log','desktop.ini')
foreach ($entry in Get-ChildItem -LiteralPath $root -Force) {
    if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { Finish-Inspection 'occupied' }
    if ($entry.PSIsContainer) {
        if ($entry.Name -notin 'resources','locales') { Finish-Inspection 'occupied' }
    } elseif ($entry.Name -notin $files) { Finish-Inspection 'occupied' }
}
Finish-Inspection $installed.ToString()

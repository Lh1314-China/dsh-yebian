# dsh-yebian one-click installer (Windows)
# Usage: powershell -ExecutionPolicy Bypass -File .\install.ps1 [-DshProfile desktop]
param(
  [string]$DshProfile = $(if ($env:DSH_PROFILE) { $env:DSH_PROFILE } else { 'desktop' })
)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$tgzName = 'dsh-yebian-0.2.8.tgz'
$tgz = Join-Path $here $tgzName
if (-not (Test-Path $tgz)) {
  Write-Host "[x] $tgzName not found next to this script." -ForegroundColor Red
  exit 1
}

# Verify the package hash before running anything.
$sumFile = Join-Path $here 'SHA256SUMS.txt'
if (Test-Path $sumFile) {
  $line = Get-Content $sumFile | Where-Object { $_ -match [regex]::Escape($tgzName) } | Select-Object -First 1
  if ($line) {
    $expected = ($line -split '\s+')[0].ToUpper()
    $actual = (Get-FileHash $tgz -Algorithm SHA256).Hash.ToUpper()
    if ($expected -ne $actual) {
      Write-Host "[x] SHA256 mismatch." -ForegroundColor Red
      Write-Host "    expected $expected"
      Write-Host "    actual   $actual"
      exit 4
    }
  }
}

# Locate the DSH CLI. No developer-machine path is hardcoded.
$candidates = @()
if ($env:DSH_CLI) { $candidates += $env:DSH_CLI }
$onPath = Get-Command dsh -ErrorAction SilentlyContinue
if ($onPath) { $candidates += $onPath.Source }

# 1) A running DSH: derive <install>\resources\runtime\cli\bin\dsh.cmd
foreach ($p in (Get-Process -Name 'DeepSeek Harness' -ErrorAction SilentlyContinue)) {
  try {
    $base = Split-Path -Parent $p.Path
    if ($base) { $candidates += (Join-Path $base 'resources\runtime\cli\bin\dsh.cmd') }
  } catch { }
}

# 2) Uninstall registry entries: InstallLocation or DisplayIcon
$regRoots = @(
  'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
  'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
  'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
)
foreach ($root in $regRoots) {
  try {
    Get-ItemProperty $root -ErrorAction SilentlyContinue |
      Where-Object { $_.DisplayName -like 'DeepSeek Harness*' } |
      ForEach-Object {
        if ($_.InstallLocation) { $candidates += (Join-Path $_.InstallLocation 'resources\runtime\cli\bin\dsh.cmd') }
        if ($_.DisplayIcon) {
          $icon = ($_.DisplayIcon -replace ',\d+$', '').Trim('"')
          if ($icon) { $candidates += (Join-Path (Split-Path -Parent $icon) 'resources\runtime\cli\bin\dsh.cmd') }
        }
      }
  } catch { }
}

# 3) Standard install locations
$candidates += @(
  (Join-Path $env:LOCALAPPDATA 'Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd'),
  (Join-Path $env:ProgramFiles 'DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd'),
  (Join-Path ${env:ProgramFiles(x86)} 'DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd')
)

# 4) Last resort: portable installs at a drive root
foreach ($d in (Get-PSDrive -PSProvider FileSystem -ErrorAction SilentlyContinue)) {
  $candidates += (Join-Path $d.Root 'Deepseek Harness\resources\runtime\cli\bin\dsh.cmd')
  $candidates += (Join-Path $d.Root 'DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd')
}

$cli = $null
foreach ($c in ($candidates | Where-Object { $_ })) {
  if (Test-Path $c) { $cli = $c; break }
}
if (-not $cli) {
  Write-Host "[x] DSH CLI (dsh.cmd) was not found." -ForegroundColor Red
  Write-Host "    Open DSH -> Plugins -> Add plugin and pick $tgzName manually."
  exit 2
}

Write-Host "[1/2] Installing into profile: $DshProfile" -ForegroundColor Cyan
& $cli plugin --profile $DshProfile add $tgz
if ($LASTEXITCODE -ne 0) {
  Write-Host "[x] Install failed (exit $LASTEXITCODE)." -ForegroundColor Red
  exit $LASTEXITCODE
}

# Double-check the profile dependency.
$homeDir = if ($env:DSH_HOME) { $env:DSH_HOME } else { Join-Path $env:USERPROFILE '.dsh' }
$pkg = Join-Path $homeDir (Join-Path 'profiles' (Join-Path $DshProfile 'package.json'))
if (Test-Path $pkg) {
  try { $json = Get-Content $pkg -Raw | ConvertFrom-Json } catch { $json = $null }
  $dep = $false
  if ($json -and $json.dependencies) { $dep = $null -ne $json.dependencies.'dsh-yebian' }
  if (-not $dep) {
    Write-Host "[x] dsh-yebian is missing from $pkg" -ForegroundColor Red
    exit 3
  }
}

Write-Host "[2/2] Done." -ForegroundColor Green
Write-Host "Quit DSH completely and reopen it (a page refresh is not enough)." -ForegroundColor Yellow
Write-Host "The sidebar will show Night Letter. First launch seeds 2 default personas, avatars, stickers, wallpapers and music."
Write-Host "They are normal files: edit or delete them in the plugin. Sessions, memory and API keys are never shipped."

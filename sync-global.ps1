<#
.SYNOPSIS
  Synchronisiert J.A.R.V.I.S. (CLAUDE.md, Skills, Subagents, Security-Settings, MEMORY.md)
  aus diesem Repo nach $HOME\.claude\ (global, fuer jedes Projekt).

.DESCRIPTION
  - Lokal, ohne Netzwerkzugriff, ohne Telemetrie.
  - Sichert vor jeder Aenderung ueberschriebene Dateien nach ~\.claude\backups\sync-<Zeitstempel>\.
  - Fremde globale Skills (z. B. "synced") und Agents bleiben unberuehrt.
  - Skills, die im Repo unter archive\skills\ liegen (stillgelegt), werden aus ~\.claude\skills\ entfernt,
    vorher mit Backup. Nur Ordnernamen aus dem Repo-Archiv, nie andere.
  - Danach Verifikation per SHA-256: jede Skill- und Agent-Datei des Repos muss global identisch vorliegen,
    stillgelegte Skills duerfen nicht mehr aktiv sein. Bei Abweichung Exit-Code 1. Im DryRun uebersprungen.
  - settings.json wird gemerged: permissions.deny/ask (Vereinigung), defaultMode und env
    kommen aus dem Repo, alle uebrigen globalen Einstellungen (model, theme, ...) bleiben.
  - PreToolUse-Waechter: .claude\hooks\pretool_guard.py wird nach ~\.claude\hooks\ kopiert, die Hook-Eintraege
    (Bash, Edit|Write|MultiEdit|NotebookEdit) werden in settings.json eingetragen (fremde Hooks bleiben).
  - Mit -DryRun wird nur angezeigt, was passieren wuerde.
  - Dateien, die nur global in einem Skill-Ordner des Repos liegen (das Repo hat sie entfernt oder umbenannt),
    werden gemeldet (UEBRIG). Mit -Prune werden genau diese Dateien nach Backup entfernt, nie andere.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\sync-global.ps1 -DryRun
  powershell -ExecutionPolicy Bypass -File .\sync-global.ps1
  powershell -ExecutionPolicy Bypass -File .\sync-global.ps1 -Prune
  powershell -ExecutionPolicy Bypass -File .\sync-global.ps1 -InstallHooks

  -InstallHooks (optional): installiert im Repo einen Git-pre-commit-Hook, der `verify_gate.py check`
  erzwingt, sobald .verify-state.json aktiv ist. Ruft scripts/install-hooks.sh ueber bash auf (Git for Windows).
#>
[CmdletBinding()]
param([switch]$DryRun, [switch]$Prune, [switch]$InstallHooks)

Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'

$repo   = $PSScriptRoot
$global = Join-Path $HOME '.claude'
$stamp  = Get-Date -Format 'yyyyMMdd-HHmmss'
$backup = Join-Path $global "backups\sync-$stamp"
$utf8   = New-Object System.Text.UTF8Encoding($false)

function Say($m) { if ($DryRun) { Write-Host "[DRY] $m" } else { Write-Host $m } }

function Save-Backup($path) {
    if (Test-Path -LiteralPath $path) {
        $rel  = $path.Substring($global.Length).TrimStart('\')
        $dest = Join-Path $backup $rel
        Say "  Backup: $rel"
        if (-not $DryRun) {
            New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
            Copy-Item -LiteralPath $path -Destination $dest -Recurse -Force
        }
    }
}

function Sync-File($src, $dst) {
    if (-not (Test-Path -LiteralPath $src)) { throw "Quelle fehlt: $src" }
    $same = (Test-Path -LiteralPath $dst) -and ((Get-FileHash $src).Hash -eq (Get-FileHash $dst).Hash)
    if ($same) { Say "  unveraendert: $dst"; return }
    Save-Backup $dst
    Say "  kopiere: $dst"
    if (-not $DryRun) {
        New-Item -ItemType Directory -Force -Path (Split-Path $dst) | Out-Null
        Copy-Item -LiteralPath $src -Destination $dst -Force
    }
}

function Verify-Dir($src, $dst) {
    $bad = 0
    $n = 0
    foreach ($f in Get-ChildItem -LiteralPath $src -Recurse -File) {
        $rel = $f.FullName.Substring($src.Length).TrimStart('\')
        $d = Join-Path $dst $rel
        $n++
        if (-not (Test-Path -LiteralPath $d) -or (Get-FileHash -LiteralPath $f.FullName).Hash -ne (Get-FileHash -LiteralPath $d).Hash) {
            $bad++
            Say "  ABWEICHUNG: $rel"
        }
    }
    Say "  $n Dateien geprueft, $bad Abweichungen: $dst"
    return $bad
}

function Find-Extra($src, $dst) {
    $extra = @()
    foreach ($d in Get-ChildItem -LiteralPath $src -Directory) {
        $g = Join-Path $dst $d.Name
        if (-not (Test-Path -LiteralPath $g)) { continue }
        foreach ($f in Get-ChildItem -LiteralPath $g -Recurse -File) {
            $rel = $f.FullName.Substring($g.Length).TrimStart('\')
            if (-not (Test-Path -LiteralPath (Join-Path $d.FullName $rel))) { $extra += $f.FullName }
        }
    }
    return $extra
}

function Sync-Dir($src, $dst) {
    if (-not (Test-Path -LiteralPath $src)) { throw "Quelle fehlt: $src" }
    foreach ($f in Get-ChildItem -LiteralPath $src -Recurse -File) {
        $rel = $f.FullName.Substring($src.Length).TrimStart('\')
        Sync-File $f.FullName (Join-Path $dst $rel)
    }
}

# Repo-Pruefung
foreach ($p in 'CLAUDE.md', 'MEMORY.md', '.claude\settings.json', '.claude\skills', '.claude\agents') {
    if (-not (Test-Path -LiteralPath (Join-Path $repo $p))) { throw "Kein gueltiges Repo, fehlt: $p" }
}

Say "Repo:   $repo"
Say "Global: $global"

Say "`n[1/4] CLAUDE.md und MEMORY.md"
Sync-File (Join-Path $repo 'CLAUDE.md')  (Join-Path $global 'CLAUDE.md')
Sync-File (Join-Path $repo 'MEMORY.md')  (Join-Path $global 'MEMORY.md')

Say "`n[2/4] Subagents"
Sync-Dir (Join-Path $repo '.claude\agents') (Join-Path $global 'agents')

Say "`n[3/4] Skills (inkl. Lizenzdateien)"
Sync-Dir (Join-Path $repo '.claude\skills') (Join-Path $global 'skills')

Say "`n[3b] Stillgelegte Skills (archive\skills)"
$archDir = Join-Path $repo 'archive\skills'
if (Test-Path -LiteralPath $archDir) {
    foreach ($d in Get-ChildItem -LiteralPath $archDir -Directory) {
        if ($d.Name -notmatch '^[a-z0-9][a-z0-9-]*$') { Say "  uebersprungen (Name): $($d.Name)"; continue }
        $target = Join-Path (Join-Path $global 'skills') $d.Name
        if (Test-Path -LiteralPath $target) {
            Save-Backup $target
            Say "  entferne stillgelegten Skill: $($d.Name)"
            if (-not $DryRun) { Remove-Item -LiteralPath $target -Recurse -Force }
        } else {
            Say "  bereits entfernt: $($d.Name)"
        }
    }
}

Say "`n[4/4] settings.json (Merge)"
$repoSet = Get-Content -LiteralPath (Join-Path $repo '.claude\settings.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$gPath   = Join-Path $global 'settings.json'
if (Test-Path -LiteralPath $gPath) {
    $gSet = Get-Content -LiteralPath $gPath -Raw -Encoding UTF8 | ConvertFrom-Json
} else {
    $gSet = [pscustomobject]@{}
}

function Set-Prop($obj, $name, $value) { $obj | Add-Member -NotePropertyName $name -NotePropertyValue $value -Force }
function Get-Prop($obj, $name) { if ($obj.PSObject.Properties[$name]) { $obj.$name } else { $null } }

# env
$env2 = Get-Prop $gSet 'env'
if (-not $env2) { $env2 = [pscustomobject]@{} }
foreach ($p in (Get-Prop $repoSet 'env').PSObject.Properties) { Set-Prop $env2 $p.Name $p.Value }
Set-Prop $gSet 'env' $env2

# permissions
$perm = Get-Prop $gSet 'permissions'
if (-not $perm) { $perm = [pscustomobject]@{} }
$rp = Get-Prop $repoSet 'permissions'
Set-Prop $perm 'defaultMode' $rp.defaultMode
foreach ($list in 'deny', 'ask') {
    $existing = @(Get-Prop $perm $list)
    $merged = @($existing + @($rp.$list)) | Where-Object { $_ } | Select-Object -Unique
    Set-Prop $perm $list ([string[]]$merged)
}
Set-Prop $gSet 'permissions' $perm

# hooks: PreToolUse-Waechter global (Eintraege mit pretool_guard.py werden ersetzt, fremde Hooks bleiben)
$guardCmd = 'f="$HOME/.claude/hooks/pretool_guard.py"; [ -f "$f" ] || exit 0; exec python3 -B -I "$f"'
$hooks = Get-Prop $gSet 'hooks'
if (-not $hooks) { $hooks = [pscustomobject]@{} }
$pre = @(Get-Prop $hooks 'PreToolUse') | Where-Object { $_ }
$pre = @($pre | Where-Object { -not (@(Get-Prop $_ 'hooks' | ForEach-Object { Get-Prop $_ 'command' }) -match 'pretool_guard\.py') })
foreach ($m in 'Bash', 'Edit|Write|MultiEdit|NotebookEdit') {
    $pre += [pscustomobject]@{ matcher = $m; hooks = @([pscustomobject]@{ type = 'command'; command = $guardCmd }) }
}
Set-Prop $hooks 'PreToolUse' $pre
Set-Prop $gSet 'hooks' $hooks
Sync-File (Join-Path $repo '.claude\hooks\pretool_guard.py') (Join-Path $global 'hooks\pretool_guard.py')

$json = $gSet | ConvertTo-Json -Depth 20
if (Test-Path -LiteralPath $gPath) {
    $old = (Get-Content -LiteralPath $gPath -Raw -Encoding UTF8)
    if ($old.Trim() -eq $json.Trim()) { Say "  unveraendert: $gPath"; $json = $null }
}
if ($json) {
    Save-Backup $gPath
    Say "  merge: $gPath"
    if (-not $DryRun) { [System.IO.File]::WriteAllText($gPath, $json + "`n", $utf8) }
}

Say "`n[5/5] Verifikation (SHA-256, Repo gegen global)"
$failed = 0
if ($DryRun) {
    Say "  uebersprungen (DryRun kopiert nichts)"
} else {
    $failed += Verify-Dir (Join-Path $repo '.claude\skills') (Join-Path $global 'skills')
    $failed += Verify-Dir (Join-Path $repo '.claude\agents') (Join-Path $global 'agents')
    $archDir2 = Join-Path $repo 'archive\skills'
    if (Test-Path -LiteralPath $archDir2) {
        foreach ($d in Get-ChildItem -LiteralPath $archDir2 -Directory) {
            if (Test-Path -LiteralPath (Join-Path (Join-Path $global 'skills') $d.Name)) {
                $failed++
                Say "  NOCH AKTIV (stillgelegt): $($d.Name)"
            }
        }
    }
}

Say "`n[5b] Dateien nur global (Skill-Ordner des Repos)"
$extras = @(Find-Extra (Join-Path $repo '.claude\skills') (Join-Path $global 'skills'))
if ($extras.Count -eq 0) { Say "  keine" }
foreach ($x in $extras) {
    if ($Prune) {
        Save-Backup $x
        Say "  entferne (nur global): $x"
        if (-not $DryRun) { Remove-Item -LiteralPath $x -Force }
    } else {
        Say "  UEBRIG (nur global, mit -Prune entfernen): $x"
    }
}

if ($InstallHooks) {
    Say "`n[6] Git-pre-commit-Hook (god-verify) im Repo"
    $hookScript = Join-Path $repo 'scripts\install-hooks.sh'
    $bash = Get-Command bash -ErrorAction SilentlyContinue
    if ($DryRun) {
        Say "  wuerde ausfuehren: bash scripts/install-hooks.sh (im Repo $repo)"
    } elseif (-not $bash) {
        Write-Host "  FEHLER: bash nicht gefunden (Git for Windows liefert es)."; $failed++
    } elseif (-not (Test-Path -LiteralPath $hookScript)) {
        Write-Host "  FEHLER: $hookScript fehlt."; $failed++
    } else {
        Push-Location $repo
        try { & $bash.Source 'scripts/install-hooks.sh'; if ($LASTEXITCODE -ne 0) { $failed++ } } finally { Pop-Location }
    }
}

Say "`nFertig. Backup (falls etwas ersetzt wurde): $backup"
if ($DryRun) { Write-Host '[DRY] Nichts wurde veraendert.' }
if ($failed -gt 0) { Write-Host "VERIFIKATION FEHLGESCHLAGEN: $failed Abweichungen (siehe oben)."; exit 1 }

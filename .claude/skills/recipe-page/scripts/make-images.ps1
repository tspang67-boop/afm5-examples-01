<#
Generates recipe images for free with Pollinations.ai (no API key needed).

Prompt file format (UTF-8 markdown), one section per image:

    ## doenjang.png
    alt: one-sentence description
    prompt text (one or more lines)

Usage:
    powershell -File make-images.ps1 -PromptFile "<folder>\prompts.md"
    Options: -OutDir <folder> (default: the prompt file's folder)
             -Width 1024 -Height 768 -Seed 42 -Delay 15 (seconds between images)
             -Force (overwrite existing files)
#>
param(
    [Parameter(Mandatory = $true)][string]$PromptFile,
    [string]$OutDir,
    [int]$Width = 1024,
    [int]$Height = 768,
    [int]$Seed = 42,
    [int]$Delay = 15,
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$PromptFile = (Resolve-Path -LiteralPath $PromptFile).Path
if (-not $OutDir) { $OutDir = Split-Path -Parent $PromptFile }
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

# Parse "## <name>.png" sections; skip "alt:" lines and code fences.
$items = @()
$current = $null
foreach ($line in (Get-Content -LiteralPath $PromptFile -Encoding UTF8)) {
    if ($line -match '^\s*#{2,3}\s*`?([^`\s]+\.png)`?\s*$') {
        if ($current) { $items += $current }
        $current = [pscustomobject]@{ Name = $Matches[1]; Lines = @() }
        continue
    }
    if ($line -match '^\s*#') { if ($current) { $items += $current }; $current = $null; continue }
    if (-not $current) { continue }
    $t = $line.Trim()
    if ($t -eq '' -or $t.StartsWith('```') -or $t -match '^(alt|ALT)\s*:') { continue }
    $current.Lines += $t.TrimStart('>', '-', ' ')
}
if ($current) { $items += $current }

if ($items.Count -eq 0) { throw "No '## <name>.png' sections found in $PromptFile" }

$i = 0
$failed = @()
foreach ($item in $items) {
    $i++
    $target = Join-Path $OutDir $item.Name
    if ((Test-Path -LiteralPath $target) -and -not $Force) {
        Write-Host "[$i/$($items.Count)] skip (exists): $($item.Name)"
        continue
    }
    $prompt = ($item.Lines -join ' ').Trim()
    if (-not $prompt) { Write-Host "[$i/$($items.Count)] skip (empty prompt): $($item.Name)"; continue }

    $url = 'https://image.pollinations.ai/prompt/' + [uri]::EscapeDataString($prompt) +
           "?width=$Width&height=$Height&seed=$($Seed + $i)&nologo=true"
    $tmp = [System.IO.Path]::GetTempFileName()
    $ok = $false
    # Free tier allows roughly one request at a time per IP: pause between images.
    if ($i -gt 1) { Start-Sleep -Seconds $Delay }
    for ($try = 1; $try -le 5 -and -not $ok; $try++) {
        try {
            Write-Host "[$i/$($items.Count)] generating $($item.Name) (try $try)..."
            Invoke-WebRequest -Uri $url -OutFile $tmp -TimeoutSec 180 -UseBasicParsing | Out-Null
            # Pollinations returns JPEG; re-encode as a real PNG so the extension matches.
            $img = [System.Drawing.Image]::FromFile($tmp)
            try { $img.Save($target, [System.Drawing.Imaging.ImageFormat]::Png) } finally { $img.Dispose() }
            $ok = $true
        } catch {
            Write-Host "   failed: $($_.Exception.Message) - waiting $(20 * $try)s"
            Start-Sleep -Seconds (20 * $try)
        }
    }
    Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue
    if (-not $ok) { $failed += $item.Name }
}

if ($failed.Count) { Write-Host "Failed: $($failed -join ', ')"; exit 1 }
Write-Host "Done. Images saved to $OutDir"

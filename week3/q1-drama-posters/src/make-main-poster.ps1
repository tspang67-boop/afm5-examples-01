<#
메인 포스터 합성: AI 로 만든 배경(src/main-bg.png) 위에 제목과 카피를 얹어 poster-main.png 로 저장.
AI 이미지는 한글을 잘 못 쓰기 때문에 글자는 여기서 직접 그린다.
사용: powershell -File make-main-poster.ps1
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$bgPath = Join-Path $here 'main-bg.png'
$out = Join-Path (Split-Path -Parent $here) 'poster-main.jpg'

$W = 800; $H = 1200
$bmp = New-Object System.Drawing.Bitmap $W, $H
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.TextRenderingHint = 'AntiAliasGridFit'
$g.InterpolationMode = 'HighQualityBicubic'

# 1) 배경: 비율 유지하며 꽉 채우기
$bg = [System.Drawing.Image]::FromFile($bgPath)
$scale = [Math]::Max($W / $bg.Width, $H / $bg.Height)
$bw = $bg.Width * $scale; $bh = $bg.Height * $scale
$g.DrawImage($bg, [single](($W - $bw) / 2), [single](($H - $bh) / 2), [single]$bw, [single]$bh)
$bg.Dispose()

# 2) 초록빛 색보정 + 아래쪽 어둡게
$tint = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(40, 0, 40, 25))
$g.FillRectangle($tint, 0, 0, $W, $H)
$rect = New-Object System.Drawing.Rectangle 0, 560, $W, 640
$fade = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.Color]::FromArgb(0, 0, 2, 2)), ([System.Drawing.Color]::FromArgb(250, 0, 2, 2)), 90
$g.FillRectangle($fade, $rect)
$top = New-Object System.Drawing.Rectangle 0, 0, $W, 220
$fadeTop = New-Object System.Drawing.Drawing2D.LinearGradientBrush $top, ([System.Drawing.Color]::FromArgb(200, 0, 2, 2)), ([System.Drawing.Color]::FromArgb(0, 0, 2, 2)), 90
$g.FillRectangle($fadeTop, $top)

# 3) 주사선
$line = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(28, 0, 0, 0)), 1
for ($y = 0; $y -lt $H; $y += 3) { $g.DrawLine($line, 0, $y, $W, $y) }

$green = [System.Drawing.Color]::FromArgb(255, 63, 216, 150)
$red = [System.Drawing.Color]::FromArgb(255, 255, 46, 46)
$white = [System.Drawing.Color]::FromArgb(255, 240, 248, 244)
$muted = [System.Drawing.Color]::FromArgb(255, 150, 175, 165)
$center = New-Object System.Drawing.StringFormat
$center.Alignment = 'Center'

function Draw-Text($text, $font, $color, $x, $y, $w, $fmt) {
    $b = New-Object System.Drawing.SolidBrush $color
    $g.DrawString($text, $font, $b, (New-Object System.Drawing.RectangleF $x, $y, $w, 400), $fmt)
}

# 4) 상단: REC 표시 + 방송 정보
$mono = New-Object System.Drawing.Font 'Consolas', 17, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$g.FillEllipse((New-Object System.Drawing.SolidBrush $red), 48, 52, 14, 14)
Draw-Text 'REC  CAM 001 · 03:00:00' $mono $red 70 47 500 (New-Object System.Drawing.StringFormat)
$right = New-Object System.Drawing.StringFormat; $right.Alignment = 'Far'
Draw-Text '2027.01.08 FRI 10PM' $mono $green ($W - 548) 47 500 $right

# 5) 카피 (제목 위)
$copyFont = New-Object System.Drawing.Font 'Malgun Gothic', 30, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
Draw-Text "모든 걸 볼 수 있다면,`n무엇을 보지 말아야 할까" $copyFont $white 0 700 $W $center

# 6) 제목 (두 줄): 빨강/초록 글리치 그림자 + 흰 글자
$small1 = New-Object System.Drawing.Font 'Malgun Gothic', 58, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$titleFont = New-Object System.Drawing.Font 'Malgun Gothic', 108, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
foreach ($pair in @(@($small1, '전지적', 800), @($titleFont, 'CCTV 시점', 862))) {
    $f = $pair[0]; $t = $pair[1]; $y = $pair[2]
    Draw-Text $t $f ([System.Drawing.Color]::FromArgb(170, 255, 46, 46)) 5 ($y + 2) $W $center
    Draw-Text $t $f ([System.Drawing.Color]::FromArgb(150, 63, 216, 150)) -5 ($y - 2) $W $center
    Draw-Text $t $f $white 0 $y $W $center
}

# 7) 하단 정보
$small = New-Object System.Drawing.Font 'Malgun Gothic', 19, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
Draw-Text '당신이 본 것은, 증거가 아니다.' $small $green 0 1048 $W $center
Draw-Text '판타지 · 범죄 · 사회 정의    |    3 CHAPTERS · 9 EPISODES' $small $muted 0 1100 $W $center

$g.Dispose()
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 88L
$bmp.Save($out, $codec, $ep)
$bmp.Dispose()
Write-Host "saved $out"

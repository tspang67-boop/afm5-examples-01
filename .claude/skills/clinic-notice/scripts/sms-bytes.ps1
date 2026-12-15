<#
문자 길이(바이트) 계산기. 한국 통신사 기준(EUC-KR 계열)으로
한글·한자·특수기호 = 2바이트, 영문·숫자·공백·기본 기호 = 1바이트로 센다.
  SMS : 90바이트 이하
  LMS : 2,000바이트 이하
사용:
  powershell -File sms-bytes.ps1 -Text "[바른한의원] 12/24(목) 오후 휴진합니다."
  powershell -File sms-bytes.ps1 -File message.txt
#>
param(
    [string]$Text,
    [string]$File
)
if ($File) { $Text = Get-Content -LiteralPath $File -Raw -Encoding UTF8 }
if ($null -eq $Text) { Write-Error 'Text 또는 File 중 하나를 주세요.'; exit 2 }
$Text = $Text -replace "`r`n", "`n"
$Text = $Text.TrimEnd("`n")

$bytes = 0
foreach ($ch in $Text.ToCharArray()) {
    if ([int]$ch -lt 128) { $bytes += 1 } else { $bytes += 2 }
}

$type = if ($bytes -le 90) { 'SMS' } elseif ($bytes -le 2000) { 'LMS' } else { 'TOO LONG' }
Write-Output ("{0} bytes / {1} chars -> {2}" -f $bytes, $Text.Length, $type)
if ($bytes -gt 90 -and $bytes -le 2000) { Write-Output ("SMS 로 보내려면 {0}바이트(한글 약 {1}자) 줄이세요." -f ($bytes - 90), [Math]::Ceiling(($bytes - 90) / 2)) }
if ($type -eq 'TOO LONG') { exit 1 }

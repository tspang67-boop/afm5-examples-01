param([string]$Tsv, [string]$Out)
# Builds budget.xlsx: sheet 1 = transactions, sheet 2 = category totals with SUMIF/COUNTIF formulas.
$ErrorActionPreference = 'Stop'
$rows = Get-Content -Encoding UTF8 $Tsv | Where-Object { $_.Trim() } | ForEach-Object { ,($_ -split "`t") }
$cats = @('배달', '식비', '쇼핑', '기타', '교통', '카페', '구독')

$xl = New-Object -ComObject Excel.Application
$xl.Visible = $false; $xl.DisplayAlerts = $false
$wb = $xl.Workbooks.Add()
try {
  while ($wb.Worksheets.Count -lt 2) { [void]$wb.Worksheets.Add([Type]::Missing, $wb.Worksheets.Item($wb.Worksheets.Count)) }
  $ws = $wb.Worksheets.Item(1); $ws.Name = '내역'
  $hdr = @('날짜', '사용처', '카테고리', '금액')
  for ($j = 0; $j -lt 4; $j++) { $ws.Cells.Item(1, $j + 1).Value2 = $hdr[$j] }
  $r = 2
  foreach ($row in $rows) {
    $ws.Range("A$r").Formula = [string]([datetime]::ParseExact($row[0], 'yyyy-MM-dd', $null)).ToOADate()
    $ws.Cells.Item($r, 2).Value2 = $row[1]
    $ws.Cells.Item($r, 3).Value2 = $row[2]
    $ws.Cells.Item($r, 4).Value2 = [double]$row[3]
    $r++
  }
  $last = $r - 1
  $ws.Range("A2:A$last").NumberFormat = 'yyyy-mm-dd'
  $ws.Range("D2:D$last").NumberFormat = '#,##0"원"'
  $ws.Cells.Item($last + 1, 3).Value2 = '총합계'
  $ws.Cells.Item($last + 1, 4).Formula = "=SUM(D2:D$last)"
  $ws.Cells.Item($last + 1, 4).NumberFormat = '#,##0"원"'
  $ws.Range("C$($last + 1):D$($last + 1)").Font.Bold = $true
  $ws.Range('A1:D1').Font.Bold = $true
  $ws.Range('A1:D1').Interior.Color = 3355443   # dark grey (BGR)
  $ws.Range('A1:D1').Font.Color = 16777215
  $ws.Columns.Item(1).ColumnWidth = 12; $ws.Columns.Item(2).ColumnWidth = 30
  $ws.Columns.Item(3).ColumnWidth = 10; $ws.Columns.Item(4).ColumnWidth = 13
  $ws.Application.ActiveWindow.SplitRow = 1; $ws.Application.ActiveWindow.FreezePanes = $true
  [void]$ws.Range("A1:D$last").AutoFilter()

  $sum = $wb.Worksheets.Item(2); $sum.Name = '카테고리별 합계'
  $h2 = @('카테고리', '합계', '건수', '비율', '건당 평균')
  for ($j = 0; $j -lt 5; $j++) { $sum.Cells.Item(1, $j + 1).Value2 = $h2[$j] }
  $n = $cats.Count
  $tot = $n + 2
  for ($i = 0; $i -lt $n; $i++) {
    $rr = $i + 2
    $sum.Cells.Item($rr, 1).Value2 = $cats[$i]
    $sum.Cells.Item($rr, 2).Formula = "=SUMIF(내역!`$C`$2:`$C`$$last,A$rr,내역!`$D`$2:`$D`$$last)"
    $sum.Cells.Item($rr, 3).Formula = "=COUNTIF(내역!`$C`$2:`$C`$$last,A$rr)"
    $sum.Cells.Item($rr, 4).Formula = "=B$rr/`$B`$$tot"
    $sum.Cells.Item($rr, 5).Formula = "=IF(C$rr=0,0,B$rr/C$rr)"
  }
  $sum.Cells.Item($tot, 1).Value2 = '총합계'
  $sum.Cells.Item($tot, 2).Formula = "=SUM(B2:B$($tot - 1))"
  $sum.Cells.Item($tot, 3).Formula = "=SUM(C2:C$($tot - 1))"
  $sum.Cells.Item($tot, 4).Formula = "=SUM(D2:D$($tot - 1))"
  $sum.Cells.Item($tot, 5).Formula = "=B$tot/C$tot"
  $sum.Cells.Item($tot + 2, 1).Value2 = '검산 (내역 시트 합계)'
  $sum.Cells.Item($tot + 2, 2).Formula = "=내역!D$($last + 1)"
  $sum.Cells.Item($tot + 3, 1).Value2 = '일치 여부'
  $sum.Cells.Item($tot + 3, 2).Formula = "=IF(B$tot=B$($tot + 2),""일치"",""불일치"")"
  $sum.Range("B2:B$($tot + 2)").NumberFormat = '#,##0"원"'
  $sum.Range("E2:E$tot").NumberFormat = '#,##0"원"'
  $sum.Range("D2:D$tot").NumberFormat = '0.0%'
  $sum.Range('A1:E1').Font.Bold = $true
  $sum.Range('A1:E1').Interior.Color = 3355443; $sum.Range('A1:E1').Font.Color = 16777215
  $sum.Range("A$($tot):E$($tot)").Font.Bold = $true
  $sum.Range('A2:E2').Interior.Color = 13421823   # light red highlight for the culprit row
  $sum.Columns.Item(1).ColumnWidth = 22
  for ($c = 2; $c -le 5; $c++) { $sum.Columns.Item($c).ColumnWidth = 13 }

  $xl.Calculate()
  "rows $($last - 1)"
  for ($rr = 2; $rr -le $tot; $rr++) {
    '{0} | {1} | {2} | {3:P1}' -f $sum.Cells.Item($rr, 1).Text, $sum.Cells.Item($rr, 2).Value2, $sum.Cells.Item($rr, 3).Value2, $sum.Cells.Item($rr, 4).Value2
  }
  'check ' + $sum.Cells.Item($tot + 3, 2).Text
  $ws.Activate(); $ws.Range('A1').Select()
  $wb.SaveAs($Out, 51)
  "saved $Out"
}
finally {
  $wb.Close($false); $xl.Quit()
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($xl)
}

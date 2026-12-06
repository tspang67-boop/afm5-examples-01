param([string]$Json, [string]$OutBase)
# Builds a Korean official-style draft document (gian) in Word from a JSON block list,
# saves it as .docx and exports a .pdf next to it.
$ErrorActionPreference = 'Stop'
$data = Get-Content -Raw -Encoding UTF8 $Json | ConvertFrom-Json
$font = [string]$data.font

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$doc = $word.Documents.Add()
try {
  $doc.PageSetup.TopMargin = 40; $doc.PageSetup.BottomMargin = 30
  $doc.PageSetup.LeftMargin = 62; $doc.PageSetup.RightMargin = 62
  $s = $word.Selection

  function Set-Fmt($size, $bold, $align, $after, $indent, $color) {
    $s.Font.Name = $font; $s.Font.Size = [single]$size; $s.Font.Bold = $bold; $s.Font.Color = $color
    $s.ParagraphFormat.Alignment = $align
    $s.ParagraphFormat.SpaceBefore = 0; $s.ParagraphFormat.SpaceAfter = $after
    $s.ParagraphFormat.LineSpacingRule = 0
    $s.ParagraphFormat.LeftIndent = $indent; $s.ParagraphFormat.FirstLineIndent = 0; $s.ParagraphFormat.PageBreakBefore = 0
  }
  function Get-Or($v, $d) { if ($null -eq $v) { $d } else { $v } }

  function Add-Table($rows, $widths, $header, $stampRow, $rightAlign, $rowHeight) {
    $nr = $rows.Count; $nc = $rows[0].Count
    Set-Fmt 10 0 1 0 0 0
    $t = $doc.Tables.Add($s.Range, $nr, $nc)
    $t.Borders.Enable = 1
    $t.Range.Font.Name = $font; $t.Range.Font.Size = 10
    $t.Range.ParagraphFormat.SpaceAfter = 0
    $t.Range.ParagraphFormat.Alignment = 1
    for ($i = 0; $i -lt $nr; $i++) {
      for ($j = 0; $j -lt $nc; $j++) {
        $c = $t.Cell($i + 1, $j + 1)
        $c.Range.Text = [string]$rows[$i][$j]
        $c.VerticalAlignment = 1
      }
    }
    if ($widths) { for ($j = 0; $j -lt $nc; $j++) { $t.Columns.Item($j + 1).Width = [double]$widths[$j] } }
    if ($header) { $t.Rows.Item(1).Range.Font.Bold = 1; $t.Rows.Item(1).Shading.BackgroundPatternColor = 15132390 }
    if ($rowHeight) { for ($i = 2; $i -le $nr; $i++) { $t.Rows.Item($i).Height = [double]$rowHeight; $t.Rows.Item($i).HeightRule = 2 } }
    if ($stampRow) { $r = $t.Rows.Item([int]$stampRow).Range; $r.Font.Color = 255; $r.Font.Bold = 1; $r.Font.Size = 13 }
    $t.Rows.AllowBreakAcrossPages = 0
    if ($rightAlign) { $t.Rows.Alignment = 2 } else { $t.Rows.Alignment = 1 }
    $s.EndKey(6) | Out-Null
  }

  foreach ($b in $data.blocks) {
    switch ($b.type) {
      'title' { Set-Fmt 18 1 1 0 0 0; $s.TypeText($b.text); $s.TypeParagraph() }
      'sub'   { Set-Fmt 9 0 1 6 0 8421504; $s.TypeText($b.text); $s.TypeParagraph() }
      'p' {
        Set-Fmt (Get-Or $b.size 10.5) (Get-Or $b.bold 0) (Get-Or $b.align 0) (Get-Or $b.after 1) (Get-Or $b.indent 0) 0
        if ($b.pbb) { $s.ParagraphFormat.PageBreakBefore = -1 }
        $s.TypeText($b.text); $s.TypeParagraph()
      }
      'h' { Set-Fmt 12 1 0 2 0 0; $s.ParagraphFormat.SpaceBefore = 6; $s.TypeText($b.text); $s.TypeParagraph() }
      'hr' {
        Set-Fmt 4 0 0 3 0 0
        $s.ParagraphFormat.Borders.Item(-3).LineStyle = 1
        $s.ParagraphFormat.Borders.Item(-3).LineWidth = 12
        $s.TypeParagraph()
        $s.ParagraphFormat.Borders.Enable = 0
      }
      'gap' { Set-Fmt (Get-Or $b.size 6) 0 0 0 0 0; $s.TypeParagraph() }
      'table' { Add-Table $b.rows $b.widths $b.header $b.stampRow $b.right $b.rowHeight }
      'pagebreak' { $s.InsertBreak(7) }
    }
  }

  $docx = "$OutBase.docx"; $pdf = "$OutBase.pdf"
  $doc.SaveAs2($docx, 16)
  $doc.ExportAsFixedFormat($pdf, 17)
  "saved $docx"
  "pages " + $doc.ComputeStatistics(2)
}
finally {
  $doc.Close(0)
  $word.Quit()
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)
}

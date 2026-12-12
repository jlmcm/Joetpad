param([string]$Path = "$PSScriptRoot\..\src\Joetpad.Desktop\joetpad.ico")
Add-Type -AssemblyName System.Drawing
$bitmap = New-Object System.Drawing.Bitmap 128,128
$g = [System.Drawing.Graphics]::FromImage($bitmap)
$g.SmoothingMode = 'AntiAlias'
$p = New-Object System.Drawing.Drawing2D.GraphicsPath
$p.AddArc(10,6,48,48,180,90)
$p.AddArc(68,6,48,48,270,90)
$p.AddArc(68,74,48,48,0,90)
$p.AddArc(10,74,48,48,90,90)
$p.CloseFigure()
$brush = New-Object Drawing.Drawing2D.LinearGradientBrush ([Drawing.Point]::new(10,6)),([Drawing.Point]::new(95,120)),([Drawing.Color]::FromArgb(17,167,151)),([Drawing.Color]::FromArgb(0,111,112))
$g.FillPath($brush,$p)
$g.FillRectangle([Drawing.Brushes]::PaleTurquoise,24,36,6,56)
$g.FillRectangle([Drawing.Brushes]::PaleTurquoise,46,28,48,12)
$pen = New-Object System.Drawing.Pen ([Drawing.Color]::White),16
$g.DrawLine($pen,80,46,80,74)
$g.DrawArc($pen,48,58,32,32,0,180)
$stream = [IO.MemoryStream]::new()
$bitmap.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
$writer = [IO.BinaryWriter]::new([IO.File]::Create($Path))
try {
    $writer.Write([byte[]](0,0,1,0,1,0,128,128,0,0,1,0,32,0))
    $writer.Write([int]$stream.Length)
    $writer.Write([int]22)
    $writer.Write($stream.ToArray())
} finally {
    $writer.Dispose()
    $stream.Dispose()
    $g.Dispose()
    $pen.Dispose()
    $brush.Dispose()
    $p.Dispose()
    $bitmap.Dispose()
}

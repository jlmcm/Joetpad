# Render the same rounded rectangle and letter used in public/joetpad.svg.
param([string]$Path = "$PSScriptRoot\..\src\Joetpad.Desktop\joetpad.ico")
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

function Get-JoetpadIconFrame([int]$Size) {
    $bitmap = [Drawing.Bitmap]::new($Size,$Size)
    $g = [Drawing.Graphics]::FromImage($bitmap)
    $shape = [Drawing.Drawing2D.GraphicsPath]::new()
    $blue = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#058cdd'))
    $stream = [IO.MemoryStream]::new()
    try {
        $g.SmoothingMode = 'AntiAlias'
        $g.PixelOffsetMode = 'Half'
        $g.ScaleTransform($Size/128.0,$Size/128.0)
        $shape.AddArc(13,4,28,28,180,90)
        $shape.AddArc(87,4,28,28,270,90)
        $shape.AddArc(87,96,28,28,0,90)
        $shape.AddArc(13,96,28,28,90,90)
        $shape.CloseFigure()
        $g.FillPath($blue,$shape)
        $shape.Reset()
        $shape.AddLine(50,27,90,27)
        $shape.AddLine(90,27,90,75)
        $shape.AddBezier(90,75,90,94,79,104,62,104)
        $shape.AddBezier(62,104,44,104,33,93,33,77)
        $shape.AddLine(33,77,50,77)
        $shape.AddBezier(50,77,50,85,55,89,62,89)
        $shape.AddBezier(62,89,69,89,73,84,73,75)
        $shape.AddLine(73,75,73,42)
        $shape.AddLine(73,42,50,42)
        $shape.CloseFigure()
        $g.FillPath([Drawing.Brushes]::White,$shape)
        $bitmap.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
        return ,$stream.ToArray()
    } finally {
        $stream.Dispose()
        $shape.Dispose()
        $blue.Dispose()
        $g.Dispose()
        $bitmap.Dispose()
    }
}

$sizes = @(16,20,24,32,40,48,64,96,128,256)
$frames = foreach ($size in $sizes) { Get-JoetpadIconFrame $size }
$writer = [IO.BinaryWriter]::new([IO.File]::Create($Path))
try {
    $writer.Write([byte[]](0,0,1,0,$sizes.Count,0))
    $offset = 6 + 16 * $sizes.Count
    for ($i=0; $i -lt $sizes.Count; $i++) {
        $dimension = $sizes[$i] % 256
        $writer.Write([byte[]]($dimension,$dimension,0,0,1,0,32,0))
        $writer.Write([int]$frames[$i].Length)
        $writer.Write([int]$offset)
        $offset += $frames[$i].Length
    }
    foreach ($frame in $frames) { $writer.Write([byte[]]$frame) }
} finally { $writer.Dispose() }

# Render the pencil J from the same geometry as public/joetpad.svg.
param([string]$Path = "$PSScriptRoot\..\src\Joetpad.Desktop\joetpad.ico")
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

function Get-JoetpadIconFrame([int]$Size) {
    $bitmap = [Drawing.Bitmap]::new($Size,$Size)
    $g = [Drawing.Graphics]::FromImage($bitmap)
    $shape = [Drawing.Drawing2D.GraphicsPath]::new()
    $blue = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#0783ee'))
    $wood = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#ffc646'))
    $lead = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#414047'))
    $stream = [IO.MemoryStream]::new()
    try {
        $g.SmoothingMode = 'AntiAlias'
        $g.ScaleTransform($Size/128.0,$Size/128.0)
        $shape.AddLines([Drawing.PointF[]]@([Drawing.PointF]::new(53,9),[Drawing.PointF]::new(108,9),[Drawing.PointF]::new(108,24),[Drawing.PointF]::new(96,24),[Drawing.PointF]::new(96,82)))
        $shape.AddBezier(96,82,96,133,26,133,19,88)
        $shape.AddLines([Drawing.PointF[]]@([Drawing.PointF]::new(19,88),[Drawing.PointF]::new(24,85),[Drawing.PointF]::new(29,86),[Drawing.PointF]::new(33,83),[Drawing.PointF]::new(38,85)))
        $shape.AddBezier(38,85,44,109,74,103,74,81)
        $shape.AddLine(74,24,53,24)
        $shape.CloseFigure()
        $g.FillPath($blue,$shape)
        $g.FillPolygon($wood,[Drawing.PointF[]]@([Drawing.PointF]::new(19,88),[Drawing.PointF]::new(27.7,67),[Drawing.PointF]::new(38,85),[Drawing.PointF]::new(33,84),[Drawing.PointF]::new(29,87),[Drawing.PointF]::new(24,86)))
        $g.FillPolygon($lead,[Drawing.PointF[]]@([Drawing.PointF]::new(24.4,75),[Drawing.PointF]::new(27.7,67),[Drawing.PointF]::new(31.6,74),[Drawing.PointF]::new(29,75.5)))
        $bitmap.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
        return ,$stream.ToArray()
    } finally {
        $stream.Dispose()
        $shape.Dispose()
        $blue.Dispose()
        $wood.Dispose()
        $lead.Dispose()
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

param([string]$Desktop = [Environment]::GetFolderPath('Desktop'))
$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath "$PSScriptRoot\..").Path
$target = Join-Path $Desktop 'Joetpad'
$link = Join-Path $Desktop 'Joetpad.lnk'
if (Test-Path -LiteralPath $link) { throw "A shortcut already exists at $link." }
if (($source -ne $target) -and (Test-Path -LiteralPath $target)) {
    throw "The folder $target already exists. Open that folder and build it in place."
}
if (!(Test-Path -LiteralPath "$source\App\Joetpad.exe")) {
    & "$source\Build.ps1"
}
if (!(Test-Path -LiteralPath "$source\App\resources\app\api\wwwroot\index.html")) {
    throw 'Joetpad is missing the compiled editor. Run Build.ps1 first.'
}
if ($source -ne $target) {
    # Copy a self-contained checkout and the runtime, omitting dependency and build caches.
    $files = @('src','tools','tests','Build.ps1','Install.cmd','README.md','Joetpad.sln',
        'Directory.Build.props','.gitignore','.editorconfig','.gitattributes')
    $gitDirectory = Test-Path -LiteralPath "$source\.git" -PathType Container
    if ($gitDirectory -and (Get-Command git.exe -ErrorAction SilentlyContinue)) {
        $files = git.exe -C $source ls-files
        if ($LASTEXITCODE) { throw 'Could not list the project files.' }
    }
    New-Item -ItemType Directory -Path $target | Out-Null
    foreach ($name in $files) {
        $file = Join-Path $source $name
        $path = Join-Path $target $name
        [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($path)) | Out-Null
        Copy-Item -LiteralPath $file -Destination $path -Recurse -Force
    }
    if ($gitDirectory) { Copy-Item -LiteralPath "$source\.git" -Destination $target -Force -Recurse }
    Copy-Item -LiteralPath "$source\App" -Destination $target -Recurse
}
$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
$shortcut.TargetPath = "$target\App\Joetpad.exe"
$shortcut.WorkingDirectory = "$target\App"
$shortcut.IconLocation = "$target\src\Joetpad.Desktop\joetpad.ico,0"
$shortcut.Description = 'Joetpad Markdown editor'
$shortcut.Save()
Write-Host "Installed $target\Joetpad.sln and $link."

$ErrorActionPreference = 'Stop'
Push-Location "$PSScriptRoot\.."
try {
    $version = if ($env:GITHUB_RUN_NUMBER) { "1.0.$env:GITHUB_RUN_NUMBER" } else { '1.0.0' }
    $compiler = Get-Command ISCC.exe -ErrorAction SilentlyContinue
    $iscc = if ($compiler) { $compiler.Source } else {
        Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Inno Setup 6\ISCC.exe'
    }
    if (!(Test-Path -LiteralPath $iscc)) { throw 'Install Inno Setup 6 to build the Windows installer.' }
    dotnet publish src/Joetpad.Api -c Release -r win-x64 --self-contained true -o artifacts/win-x64
    if ($LASTEXITCODE) { throw 'Self-contained API publish failed.' }
    & ./tools/Package.ps1 -Api "$PWD\artifacts\win-x64" -Destination "$PWD\artifacts\Windows"
    git archive --format=zip --output=artifacts/source.zip HEAD
    if ($LASTEXITCODE) { throw 'Could not export the solution.' }
    Expand-Archive -LiteralPath artifacts\source.zip -DestinationPath artifacts\source -Force
    & $iscc "/DAppVersion=$version" 'tools\Joetpad.iss'
    if ($LASTEXITCODE) { throw 'Setup compilation failed.' }
    $exe = 'artifacts\Joetpad-Setup.exe'
    $hash = (Get-FileHash $exe -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  Joetpad-Setup.exe" | Set-Content "$exe.sha256" -Encoding ascii
} finally { Pop-Location }

$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    Push-Location 'src\Joetpad.UI'
    try {
        npm.cmd install
        if ($LASTEXITCODE) { throw 'Angular dependency restore failed.' }
        npm.cmd run build
        if ($LASTEXITCODE) { throw 'Angular build failed.' }
    } finally { Pop-Location }
    Push-Location 'src\Joetpad.Desktop'
    try {
        npm.cmd install
        if ($LASTEXITCODE) { throw 'Electron dependency restore failed.' }
        if (!(Test-Path 'node_modules\electron\dist\electron.exe')) {
            & ".\node_modules\.bin\install-electron.cmd"
            if ($LASTEXITCODE) { throw 'Electron runtime unavailable.' }
        }
    } finally { Pop-Location }
    dotnet publish src/Joetpad.Api -c Release -o artifacts/api
    if ($LASTEXITCODE) { throw 'Publishing the API failed.' }
    & "$PSScriptRoot\tools\New-Icon.ps1"
    & "$PSScriptRoot\tools\Package.ps1"
} finally { Pop-Location }

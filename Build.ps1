$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    npm.cmd --prefix src/Joetpad.UI install
    if ($LASTEXITCODE) { throw 'Angular dependency restore failed.' }
    npm.cmd --prefix src/Joetpad.UI run build
    if ($LASTEXITCODE) { throw 'Angular build failed.' }
    npm.cmd --prefix src/Joetpad.Desktop install
    if ($LASTEXITCODE) { throw 'Electron dependency restore failed.' }
    & ".\src\Joetpad.Desktop\node_modules\.bin\install-electron.cmd"
    if ($LASTEXITCODE) { throw 'Electron runtime unavailable.' }
    dotnet publish src/Joetpad.Api -c Release -o artifacts/api
    if ($LASTEXITCODE) { throw 'Publishing the API failed.' }
    & "$PSScriptRoot\tools\New-Icon.ps1"
    & "$PSScriptRoot\tools\Package.ps1"
} finally { Pop-Location }

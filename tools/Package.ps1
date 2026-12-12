param(
    [string]$Runtime = "$PSScriptRoot\..\src\Joetpad.Desktop\node_modules\electron\dist",
    [string]$Api = "$PSScriptRoot\..\artifacts\api",
    [string]$Destination = "$PSScriptRoot\..\App"
)
$ErrorActionPreference = 'Stop'
$ui = "$PSScriptRoot\..\src\Joetpad.UI\dist\joetpad\browser"
$desktop = "$PSScriptRoot\..\src\Joetpad.Desktop"
if (!(Test-Path "$Runtime\electron.exe") -or !(Test-Path "$Api\Joetpad.Api.exe") -or !(Test-Path "$ui\index.html")) {
    throw 'Build the UI and publish the API before packaging. Check the Electron installation.'
}
$app = "$Destination\resources\app"
New-Item "$app\api\wwwroot" -ItemType Directory -Force | Out-Null
Get-ChildItem $Runtime | Where-Object Name -NotIn 'resources','electron.exe' | Copy-Item -Destination $Destination -Recurse -Force
Copy-Item "$Runtime\electron.exe" "$Destination\Joetpad.exe" -Force
New-Item "$app\coods" -ItemType Directory -Force | Out-Null
Copy-Item "$desktop\coods\*" "$app\coods" -Recurse -Force
Copy-Item "$desktop\*.cjs","$desktop\package.json","$desktop\joetpad.ico" $app -Exclude '*.test.cjs' -Force
Copy-Item "$PSScriptRoot\..\src\Joetpad.UI\src\app\editor\languages.json" $app -Force
Copy-Item "$Api\*" "$app\api" -Recurse -Force -Exclude '*.pdb'
Copy-Item "$ui\*" "$app\api\wwwroot" -Recurse -Force
Write-Host "Ready at $Destination\Joetpad.exe"

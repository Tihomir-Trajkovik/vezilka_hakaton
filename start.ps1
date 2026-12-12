$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$runtimeDirectory = Join-Path $PSScriptRoot 'node-v24.12.0-win-x64'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    if (-not (Test-Path -LiteralPath (Join-Path $runtimeDirectory 'node.exe'))) {
        throw 'Install Node.js 24 or newer, then run npm install, npm run build, and npm start.'
    }
    $env:Path = $runtimeDirectory + ';' + $env:Path
}
if (-not (Test-Path -LiteralPath 'node_modules')) {
    & npm.cmd install
    if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
}
if (-not (Test-Path -LiteralPath 'dist/index.html')) {
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
}
& npm.cmd start

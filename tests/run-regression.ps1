param(
  [ValidateRange(0, 65535)][int]$Port = 0,
  [switch]$StaticOnly
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  $bundled = Join-Path $env:USERPROFILE '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe'
  if (-not (Test-Path -LiteralPath $bundled -PathType Leaf)) { throw 'Node.js 运行环境未找到。' }
  $nodePath = $bundled
} else {
  $nodePath = $node.Source
}
$regressionArgs = @('--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', (Join-Path $PSScriptRoot 'regression.mjs'))
if ($Port) { $regressionArgs += "--port=$Port" }
if ($StaticOnly) { $regressionArgs += '--static' }
& $nodePath @regressionArgs
exit $LASTEXITCODE

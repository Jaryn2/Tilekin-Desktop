# Run only on a disposable GitHub-hosted Windows runner.
$ErrorActionPreference = 'Stop'
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or !$IsWindows) {
  throw 'Requires a disposable GitHub-hosted Windows runner.'
}
$setup = @(Get-ChildItem setup -Filter '*-setup.exe')
if ($setup.Count -ne 1) { throw 'Expected one installer.' }
Get-FileHash $setup[0].FullName | Format-List
$dir = Join-Path $env:RUNNER_TEMP 'Tilekin Test'
if (Test-Path $dir) { throw 'Install location already exists.' }
$install = Start-Process $setup[0].FullName -ArgumentList "/S /D=$dir" -Wait -PassThru
if ($install.ExitCode -ne 0) { throw "Install failed ($($install.ExitCode))" }
$exe = Join-Path $dir 'tilekin-studio.exe'
if (!(Test-Path $exe)) { Get-ChildItem $dir; throw 'Application missing.' }
Write-Host "Installed $exe"
try {
  $app = Start-Process $exe -PassThru
  try {
    for ($i = 0; $i -lt 60; $i++) {
      Start-Sleep -Seconds 1
      $app.Refresh()
      if ($app.HasExited) { throw "Startup failed ($($app.ExitCode))" }
      if ($app.MainWindowHandle -and $app.MainWindowTitle -like '*Tilekin*' -and $app.Responding) { break }
    }
    if ($i -eq 60) { throw 'No responsive Tilekin window.' }
    Write-Host "Opened $($app.MainWindowTitle)"
    Start-Sleep -Seconds 5
    $app.Refresh()
    if ($app.HasExited -or !$app.Responding) { throw 'Window stopped responding.' }
  } finally {
    if (!$app.HasExited) {
      $null = $app.CloseMainWindow()
      if (!$app.WaitForExit(5000)) { $app.Kill() }
    }
  }
  if (!(Test-Path (Join-Path $dir 'tilekin-weave.exe'))) { throw 'Advanced renderer missing.' }
  foreach ($probe in 'samples', 'roundtrip', 'settings', 'adapter_pixels') {
    python -X utf8 "tests/$probe.py" "$exe"
    if ($LASTEXITCODE) { throw "Installed application failed $probe." }
  }
  python -X utf8 tests/files.py "$exe"
  if ($LASTEXITCODE) { throw 'File tests failed.' }
  python -X utf8 tests/protocol.py "$exe"
  if ($LASTEXITCODE) { throw 'Protocol tests failed.' }
} finally {
  $remove = Start-Process (Join-Path $dir 'uninstall.exe') -ArgumentList '/S' -Wait -PassThru
  if ($remove.ExitCode -ne 0 -or (Test-Path $exe)) { throw 'Uninstall failed.' }
  Write-Host 'Uninstalled Tilekin Studio.'
}

$projectRoot = Split-Path -Parent $PSScriptRoot
$outputDirectory = Join-Path ([System.IO.Path]::GetTempPath()) "tabflow-build-$PID"
$sourceJsonJar = Join-Path $PSScriptRoot "lib\json-20250517.jar"

if (-not (Test-Path -LiteralPath $sourceJsonJar)) {
  throw "Missing JSON-java dependency: $sourceJsonJar"
}

New-Item -ItemType Directory -Path $outputDirectory | Out-Null
# Compile against a local build copy. This avoids intermittent file-lock errors
# from javac when the project is stored in a synchronised OneDrive folder.
$jsonJar = Join-Path $outputDirectory "json-20250517.jar"
Copy-Item -LiteralPath $sourceJsonJar -Destination $jsonJar -Force
$sourceFiles = Get-ChildItem -Recurse -File (Join-Path $PSScriptRoot "src\main\java") -Filter *.java | ForEach-Object { $_.FullName }
$compilerErrorPath = Join-Path $outputDirectory "javac.err"
javac --add-modules jdk.httpserver -cp $jsonJar -d $outputDirectory $sourceFiles 2> $compilerErrorPath
$serverClass = Join-Path $outputDirectory "com\tabflow\api\TabFlowServer.class"
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $serverClass)) {
  Get-Content -LiteralPath $compilerErrorPath -ErrorAction SilentlyContinue
  exit 1
}
Remove-Item -LiteralPath $compilerErrorPath -Force -ErrorAction SilentlyContinue

Set-Location $projectRoot
java --add-modules jdk.httpserver -cp "$outputDirectory;$jsonJar" com.tabflow.api.TabFlowServer

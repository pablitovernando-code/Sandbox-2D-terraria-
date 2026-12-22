param(
  [Parameter(Mandatory = $true)]
  [ValidatePattern('^v[0-9]+\.[0-9]+\.[0-9]+([.-][A-Za-z0-9.-]+)?$')]
  [string]$ReleaseVersion
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $projectRoot "dist"
$releaseDir = Join-Path $projectRoot "release"
$package = Join-Path $releaseDir "Bloque-Vivo"
$zipPath = Join-Path $releaseDir "Bloque-Vivo-$ReleaseVersion-Windows.zip"
$portablePath = Join-Path $releaseDir "Bloque-Vivo-$ReleaseVersion-Portable.html"

if (-not (Test-Path -LiteralPath (Join-Path $dist "index.html") -PathType Leaf)) {
  throw "No existe dist/index.html. Compila el proyecto antes de empaquetar."
}
if (-not (Test-Path -LiteralPath (Join-Path $dist "Bloque-Vivo-Portable.html") -PathType Leaf)) {
  throw "No existe dist/Bloque-Vivo-Portable.html. Genera el HTML portátil antes de empaquetar."
}

New-Item -ItemType Directory -Force -Path $releaseDir | Out-Null
if (Test-Path -LiteralPath $package) {
  Remove-Item -LiteralPath $package -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $package | Out-Null
Copy-Item -Path (Join-Path $dist "*") -Destination $package -Recurse -Force

@'
BLOQUE VIVO

PUEDES JUGAR DE DOS FORMAS

OPCIÓN 1 — HTML PORTÁTIL
1. Abre Bloque-Vivo-Portable.html con Edge, Chrome u otro navegador moderno.
2. No necesitas instalar Node.js, npm ni Python.
3. No necesitas ejecutar un servidor ni dar permisos de administrador.

OPCIÓN 2 — LANZADOR DE WINDOWS
1. Haz doble clic en Play-Bloque-Vivo.bat.
2. Se abrirá la versión web mediante un servidor local.
3. Esta opción es la recomendada para conservar el guardado automático.

Para cerrar la opción del lanzador, cierra la ventana de PowerShell.
Descarga siempre los archivos desde la sección Releases del repositorio oficial.
'@ | Set-Content -Encoding utf8 (Join-Path $package "LEEME.txt")

@'
@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-BloqueVivo.ps1"
'@ | Set-Content -Encoding ascii (Join-Path $package "Play-Bloque-Vivo.bat")

@'
$ErrorActionPreference = "Stop"
$root = [IO.Path]::GetFullPath($PSScriptRoot)
$rootPrefix = $root.TrimEnd([char[]]@([IO.Path]::DirectorySeparatorChar, [IO.Path]::AltDirectorySeparatorChar)) + [IO.Path]::DirectorySeparatorChar
$listener = $null
$port = 4173

for ($candidatePort = 4173; $candidatePort -le 4193; $candidatePort++) {
  $candidateListener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $candidatePort)
  try {
    $candidateListener.Start()
    $listener = $candidateListener
    $port = $candidatePort
    break
  } catch {
    $candidateListener.Stop()
  }
}

if ($null -eq $listener) {
  throw "No se ha encontrado un puerto libre entre 4173 y 4193."
}

function Send-HttpResponse {
  param(
    [System.Net.Sockets.NetworkStream]$Stream,
    [int]$StatusCode,
    [string]$StatusText,
    [string]$ContentType,
    [byte[]]$Body
  )
  $crlf = [string][char]13 + [char]10
  $headerLines = @(
    "HTTP/1.1 $StatusCode $StatusText"
    "Content-Type: $ContentType"
    "Content-Length: $($Body.Length)"
    "Connection: close"
    "X-Content-Type-Options: nosniff"
    ""
    ""
  )
  $headerBytes = [Text.Encoding]::ASCII.GetBytes(($headerLines -join $crlf))
  $Stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($Body.Length -gt 0) {
    $Stream.Write($Body, 0, $Body.Length)
  }
  $Stream.Flush()
}

try {
  $url = "http://127.0.0.1:$port/"
  Write-Host "Bloque Vivo se abrirá en $url"
  Write-Host "Cierra esta ventana para detener el juego."
  Start-Process $url

  while ($true) {
    $client = $listener.AcceptTcpClient()
    $stream = $null
    $reader = $null
    try {
      $stream = $client.GetStream()
      $reader = [IO.StreamReader]::new($stream, [Text.Encoding]::ASCII, $false, 1024, $true)
      $requestLine = $reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($requestLine)) { continue }

      while ($true) {
        $headerLine = $reader.ReadLine()
        if ($null -eq $headerLine -or $headerLine.Length -eq 0) { break }
      }

      $parts = $requestLine -split ' ', 3
      if ($parts.Length -lt 2 -or $parts[0] -ne "GET") {
        $body = [Text.Encoding]::UTF8.GetBytes("Método no permitido.")
        Send-HttpResponse $stream 405 "Method Not Allowed" "text/plain; charset=utf-8" $body
        continue
      }

      try {
        $requestUri = [Uri]::new("http://127.0.0.1" + $parts[1])
        $relative = [Uri]::UnescapeDataString($requestUri.AbsolutePath.TrimStart("/"))
      } catch {
        $body = [Text.Encoding]::UTF8.GetBytes("Solicitud no válida.")
        Send-HttpResponse $stream 400 "Bad Request" "text/plain; charset=utf-8" $body
        continue
      }

      if ([string]::IsNullOrWhiteSpace($relative)) { $relative = "index.html" }
      $candidate = [IO.Path]::GetFullPath((Join-Path $root $relative))

      if (-not $candidate.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $candidate -PathType Leaf)) {
        $body = [Text.Encoding]::UTF8.GetBytes("Archivo no encontrado.")
        Send-HttpResponse $stream 404 "Not Found" "text/plain; charset=utf-8" $body
        continue
      }

      $extension = [IO.Path]::GetExtension($candidate).ToLowerInvariant()
      $mime = switch ($extension) {
        ".html" { "text/html; charset=utf-8" }
        ".js" { "text/javascript; charset=utf-8" }
        ".css" { "text/css; charset=utf-8" }
        ".json" { "application/json; charset=utf-8" }
        ".svg" { "image/svg+xml" }
        ".png" { "image/png" }
        ".jpg" { "image/jpeg" }
        ".jpeg" { "image/jpeg" }
        ".webp" { "image/webp" }
        ".ico" { "image/x-icon" }
        ".woff" { "font/woff" }
        ".woff2" { "font/woff2" }
        default { "application/octet-stream" }
      }

      $body = [IO.File]::ReadAllBytes($candidate)
      Send-HttpResponse $stream 200 "OK" $mime $body
    } catch {
      # El navegador puede cerrar una solicitud mientras se carga otra.
    } finally {
      if ($null -ne $reader) { $reader.Dispose() }
      if ($null -ne $stream) { $stream.Dispose() }
      $client.Close()
    }
  }
} finally {
  $listener.Stop()
}
'@ | Set-Content -Encoding utf8 (Join-Path $package "Start-BloqueVivo.ps1")

# Parse the generated launcher with the same PowerShell runtime used by Windows users.
$launcherPath = Join-Path $package "Start-BloqueVivo.ps1"
$launcherTokens = $null
$launcherParseErrors = $null
[void][System.Management.Automation.Language.Parser]::ParseFile(
  $launcherPath,
  [ref]$launcherTokens,
  [ref]$launcherParseErrors
)
if ($launcherParseErrors.Count -gt 0) {
  $parseDetails = ($launcherParseErrors | ForEach-Object { $_.Message }) -join "; "
  throw "El launcher PowerShell generado contiene errores de sintaxis: $parseDetails"
}

Copy-Item (Join-Path $dist "Bloque-Vivo-Portable.html") $portablePath -Force
if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath -Force }
Compress-Archive -Path (Join-Path $package "*") -DestinationPath $zipPath -Force

# Inspect the archive before it can become a public release asset.
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [System.IO.Compression.ZipFile]::OpenRead((Resolve-Path $zipPath))
try {
  $entries = @($archive.Entries | ForEach-Object FullName)
  $requiredEntries = @(
    "index.html",
    "Bloque-Vivo-Portable.html",
    "LEEME.txt",
    "Play-Bloque-Vivo.bat",
    "Start-BloqueVivo.ps1"
  )
  foreach ($entry in $requiredEntries) {
    if ($entries -notcontains $entry) {
      throw "Falta un archivo obligatorio en el ZIP: $entry"
    }
  }

  $indexEntry = $archive.GetEntry("index.html")
  $indexReader = [IO.StreamReader]::new($indexEntry.Open())
  try { $indexText = $indexReader.ReadToEnd() } finally { $indexReader.Dispose() }
  $assetReferences = [regex]::Matches($indexText, '(?:src|href)="([^"]+assets/[^"]+)"')
  if ($assetReferences.Count -lt 2) {
    throw "No se han encontrado las referencias JS/CSS esperadas en index.html."
  }
  foreach ($match in $assetReferences) {
    $assetPath = $match.Groups[1].Value -replace '^\./', ''
    if ($entries -notcontains $assetPath) {
      throw "El ZIP no contiene un recurso de index.html: $assetPath"
    }
  }

  $portableEntry = $archive.GetEntry("Bloque-Vivo-Portable.html")
  $portableReader = [IO.StreamReader]::new($portableEntry.Open())
  try { $portableText = $portableReader.ReadToEnd() } finally { $portableReader.Dispose() }
  if ($portableText -match '<script\b[^>]*\bsrc\s*=') {
    throw "El HTML portátil todavía contiene scripts externos."
  }
  if ($portableText -match '<link\b[^>]*\bhref=["'']https?://') {
    throw "El HTML portátil todavía contiene enlaces externos."
  }
  if ($portableText -match '@import\s+(?:url\(\s*)?["'']?https?://|url\(\s*["'']?https?://') {
    throw "El CSS del HTML portátil todavía contiene recursos remotos."
  }
} finally {
  $archive.Dispose()
}

$zipHash = (Get-FileHash $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
$portableHash = (Get-FileHash $portablePath -Algorithm SHA256).Hash.ToLowerInvariant()
@(
  "$zipHash  $(Split-Path $zipPath -Leaf)"
  "$portableHash  $(Split-Path $portablePath -Leaf)"
) | Set-Content -Encoding ascii (Join-Path $releaseDir "SHA256SUMS.txt")

Write-Host "Paquete verificado: $zipPath"
Write-Host "HTML portátil separado: $portablePath"
Write-Host "Manifiesto SHA-256: $(Join-Path $releaseDir 'SHA256SUMS.txt')"

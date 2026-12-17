$root = $PSScriptRoot
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:8080/")

try {
  $listener.Start()
} catch {
  Write-Host "Nao foi possivel iniciar o servidor local na porta 8080."
  Write-Host $_.Exception.Message
  exit 1
}

$mimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css" = "text/css; charset=utf-8"
  ".js" = "text/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg" = "image/svg+xml"
  ".png" = "image/png"
  ".jpg" = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".ico" = "image/x-icon"
}

$url = "http://127.0.0.1:8080/"
$browser = $null
$browserPaths = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LocalAppData\Google\Chrome\Application\chrome.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)

foreach ($browserPath in $browserPaths) {
  if ($browserPath -and (Test-Path $browserPath)) {
    $browser = $browserPath
    break
  }
}

if ($browser) {
  Start-Process -FilePath $browser -ArgumentList "--new-window", $url
} else {
  Start-Process $url
}

while ($listener.IsListening) {
  $context = $listener.GetContext()
  $requestPath = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath)
  if ($requestPath -eq "/") { $requestPath = "/index.html" }

  $relativePath = $requestPath.TrimStart("/").Replace("/", "\")
  $filePath = [System.IO.Path]::GetFullPath((Join-Path $root $relativePath))
  $rootPrefix = [System.IO.Path]::GetFullPath($root).TrimEnd("\") + "\"

  if (-not $filePath.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $filePath -PathType Leaf)) {
    $context.Response.StatusCode = 404
    $context.Response.Close()
    continue
  }

  $extension = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
  if ($mimeTypes.ContainsKey($extension)) {
    $context.Response.ContentType = $mimeTypes[$extension]
  } else {
    $context.Response.ContentType = "application/octet-stream"
  }
  $context.Response.Headers["Cache-Control"] = "no-cache"
  $bytes = [System.IO.File]::ReadAllBytes($filePath)
  $context.Response.ContentLength64 = $bytes.Length
  $context.Response.StatusCode = 200
  $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  $context.Response.Close()
}

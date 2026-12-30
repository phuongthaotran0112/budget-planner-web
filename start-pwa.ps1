#Requires -Version 5.1
param(
    [int]$Port = 4173
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
    Write-Host "Quy Gia Dinh PWA: $prefix"
    Write-Host "Nhan Ctrl+C de dung server."

    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $relative = [Uri]::UnescapeDataString($context.Request.Url.LocalPath.TrimStart("/"))
        if ([string]::IsNullOrWhiteSpace($relative)) {
            $relative = "index.html"
        }

        $fullPath = [IO.Path]::GetFullPath((Join-Path $root $relative))
        if (
            -not $fullPath.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -or
            -not [IO.File]::Exists($fullPath)
        ) {
            $context.Response.StatusCode = 404
            $body = [Text.Encoding]::UTF8.GetBytes("Not found")
        }
        else {
            $body = [IO.File]::ReadAllBytes($fullPath)
            $context.Response.ContentType = switch ([IO.Path]::GetExtension($fullPath)) {
                ".html" { "text/html; charset=utf-8" }
                ".css" { "text/css; charset=utf-8" }
                ".js" { "text/javascript; charset=utf-8" }
                ".json" { "application/json; charset=utf-8" }
                ".webmanifest" { "application/manifest+json; charset=utf-8" }
                ".svg" { "image/svg+xml" }
                default { "application/octet-stream" }
            }
        }

        $context.Response.ContentLength64 = $body.Length
        $context.Response.Headers["Cache-Control"] = "no-store"
        $context.Response.OutputStream.Write($body, 0, $body.Length)
        $context.Response.Close()
    }
}
finally {
    if ($listener.IsListening) {
        $listener.Stop()
    }
    $listener.Close()
}

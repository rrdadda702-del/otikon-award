# DuckDNS Dynamic DNS updater for otikon2026.duckdns.org (Windows PowerShell)
# Usage:
#   $env:DUCKDNS_TOKEN = "your-duckdns-token-here"
#   .\deploy\duckdns-update.ps1

$token = $env:DUCKDNS_TOKEN
if (-not $token) {
  Write-Error "Set DUCKDNS_TOKEN environment variable first."
  exit 1
}

$url = "https://www.duckdns.org/update?domains=otikon2026&token=$token&ip="
$response = Invoke-RestMethod -Uri $url -Method Get
Write-Output "DuckDNS update result: $response"

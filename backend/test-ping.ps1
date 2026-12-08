# PowerShell script to test /ping endpoint
Write-Host "Testing /ping endpoint..."
try {
    $result = Invoke-RestMethod -Uri "http://localhost:8080/ping" -TimeoutSec 3 -ErrorAction Stop
    Write-Host "SUCCESS: /ping returned '$result'"
} catch {
    Write-Host "ERROR: /ping not responding"
    Write-Host $_.Exception.Message
}

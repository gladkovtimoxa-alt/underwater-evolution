# PowerShell script to test dev server startup
cd C:\Users\ass\Desktop\Game\frontend

Write-Host "Starting Vite dev server..."
Start-Sleep -Seconds 2

try {
    $result = Invoke-RestMethod -Uri "http://localhost:5173" -TimeoutSec 3 -ErrorAction Stop
    Write-Host "SUCCESS: Server is running on port 5173"
} catch {
    Write-Host "ERROR: Server not responding on port 5173"
    Write-Host $_.Exception.Message
}

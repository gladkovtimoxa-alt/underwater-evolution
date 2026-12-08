$env:PATH = [System.Environment]::GetEnvironmentVariable('PATH','Machine') + ';' + [System.Environment]::GetEnvironmentVariable('PATH','User')
cd "C:\Users\ass\Desktop\Game\backend"

# Start server in background job
$serverJob = Start-Job -ScriptBlock {
  node server.js
} -Name "ton-server"

Start-Sleep -Seconds 2

try {
  $response = Invoke-RestMethod -Uri "http://localhost:8080/ping" -Method GET -TimeoutSec 5
  Write-Host "Response from /ping: $response"
} catch {
  Write-Error "Failed to connect: $_"
}

Stop-Job $serverJob
Remove-Job $serverJob

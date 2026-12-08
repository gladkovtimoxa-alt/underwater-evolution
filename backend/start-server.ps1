$env:PATH = [System.Environment]::GetEnvironmentVariable('PATH','Machine') + ';' + [System.Environment]::GetEnvironmentVariable('PATH','User')
cd "C:\Users\ass\Desktop\Game\backend"
Start-Process node -ArgumentList "server.js" -NoNewWindow -Wait

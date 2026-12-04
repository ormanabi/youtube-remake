@echo off
cd /d "%~dp0"
echo Starting YouTube Online Server + Cloudflare HTTPS Tunnel...
node scripts/online-server.mjs
pause

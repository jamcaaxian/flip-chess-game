$ErrorActionPreference = 'Continue'
Write-Host '=== 1. static root ==='
curl.exe -s -o NUL -w "%{http_code}" http://127.0.0.1:8787/
Write-Host ''
Write-Host '=== 2. admin no auth ==='
curl.exe -s -w " [%{http_code}]" http://127.0.0.1:8787/api/admin/stats
Write-Host ''
Write-Host '=== 3. admin with auth ==='
curl.exe -s -w " [%{http_code}]" -H "Authorization: Bearer change-me-admin-token" http://127.0.0.1:8787/api/admin/stats
Write-Host ''
Write-Host '=== 4. telemetry ==='
curl.exe -s -w " [%{http_code}]" -X POST -H "Content-Type: application/json" -d '{\"events\":[{\"id\":\"e1\",\"sessionId\":\"s1\",\"eventType\":\"page_view\",\"data\":{\"page\":\"home\"},\"ts\":\"2026-08-07T00:00:00Z\"}]}' http://127.0.0.1:8787/api/telemetry
Write-Host ''
Write-Host '=== 5. games ==='
curl.exe -s -w " [%{http_code}]" -X POST -H "Content-Type: application/json" -d '{\"game\":{\"id\":\"g_test1\",\"mode\":\"local\",\"status\":\"finished\",\"winner\":\"black\",\"moveCount\":0,\"difficulty\":null,\"roomId\":null,\"startedAt\":\"2026-08-07T00:00:00Z\",\"endedAt\":\"2026-08-07T00:01:00Z\"},\"moves\":[]}' http://127.0.0.1:8787/api/games
Write-Host ''
Write-Host '=== 6. llm/move (no config) ==='
curl.exe -s -w " [%{http_code}]" -X POST -H "Content-Type: application/json" -d '{\"gameId\":\"g1\",\"seq\":1,\"difficulty\":\"normal\",\"player\":\"black\",\"board\":[],\"history\":[]}' http://127.0.0.1:8787/api/llm/move
Write-Host ''
Write-Host '=== 7. admin games list ==='
curl.exe -s -w " [%{http_code}]" -H "Authorization: Bearer change-me-admin-token" "http://127.0.0.1:8787/api/admin/games?limit=5"
Write-Host ''
Write-Host '=== 8. admin telemetry ==='
curl.exe -s -w " [%{http_code}]" -H "Authorization: Bearer change-me-admin-token" "http://127.0.0.1:8787/api/admin/telemetry?limit=5"
Write-Host ''
Write-Host '=== 9. admin ai-config ==='
curl.exe -s -w " [%{http_code}]" -H "Authorization: Bearer change-me-admin-token" "http://127.0.0.1:8787/api/admin/ai-config"
Write-Host ''
Write-Host '=== 10. export ==='
curl.exe -s -o NUL -w "%{http_code}" -H "Authorization: Bearer change-me-admin-token" "http://127.0.0.1:8787/api/admin/export?type=games"
Write-Host ''

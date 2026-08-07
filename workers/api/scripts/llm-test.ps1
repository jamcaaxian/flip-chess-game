# LLM proxy chain test: config -> move request -> validation -> log -> idempotency
$base = 'http://127.0.0.1:8787'
$token = 'Bearer change-me-admin-token'

Write-Host '=== 1. create AI config (baseURL -> mock provider) ==='
$cfgBody = '{"id":"mock","baseURL":"http://127.0.0.1:9999","model":"mock-model","apiKeyRef":"LLM_MOCK_KEY","enabled":true,"prompts":{"easy":"","normal":"","hard":""},"maxRetries":0,"timeoutMs":5000,"isDefault":true}'
curl.exe -s -w " [%{http_code}]" -X POST -H "Content-Type: application/json" -H "Authorization: $token" -d $cfgBody "$base/api/admin/ai-config"
Write-Host ''

Write-Host '=== 2. read config (KV cache) ==='
curl.exe -s -w " [%{http_code}]" -H "Authorization: $token" "$base/api/admin/ai-config"
Write-Host ''

Write-Host '=== 3. request LLM move (initial position, black first) ==='
$board = '[[3,0,0,2,-1,-1,-1],[4,0,0,0,1,-1,-1],[3,0,0,0,0,2,-1],[4,0,0,0,0,0,1],[-1,3,0,0,0,0,2],[-1,-1,4,0,0,0,1],[-1,-1,-1,3,0,0,2]]'
$moveBody = '{"gameId":"g_llmtest","seq":1,"difficulty":"normal","player":"black","board":' + $board + ',"history":[]}'
curl.exe -s -w " [%{http_code}]" -X POST -H "Content-Type: application/json" -d $moveBody "$base/api/llm/move"
Write-Host ''

Write-Host '=== 4. LLM call logs ==='
curl.exe -s -w " [%{http_code}]" -H "Authorization: $token" "$base/api/admin/llm-logs?limit=5"
Write-Host ''

Write-Host '=== 5. idempotent replay (same gameId+seq should hit cache) ==='
curl.exe -s -w " [%{http_code}]" -X POST -H "Content-Type: application/json" -d $moveBody "$base/api/llm/move"
Write-Host ''

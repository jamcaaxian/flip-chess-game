/**
 * Mock ChatCompletion provider：固定返回黑方 (1,4)→(1,3) 合法走子
 * 用于验证 LLM 代理完整链路（配置解析/调用/JSON 解析/合法性校验/日志/幂等）
 */
import http from 'node:http';

const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    let parsed = {};
    try {
      parsed = JSON.parse(body);
    } catch {
      /* noop */
    }
    if (req.url === '/chat/completions' && req.method === 'POST') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [{ message: { content: '{"from":[1,4],"to":[1,3]}' } }],
          usage: { prompt_tokens: 42, completion_tokens: 7 },
        }),
      );
      return;
    }
    res.writeHead(404);
    res.end('{}');
  });
});

server.listen(9999, '127.0.0.1', () => {
  console.log('mock provider on http://127.0.0.1:9999');
});

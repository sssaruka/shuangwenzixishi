// 404 占位服务 —— Task 4 补全静态服务与 API 路由
import http from 'node:http';

const server = http.createServer((req, res) => {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('not ready yet');
});
server.listen(process.env.PORT || 8080, () => {
  console.log(`[scaffold] listening on ${process.env.PORT || 8080}`);
});

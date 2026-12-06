// 构建 CloudBase HTTP 云函数包：esbuild 打包 ESM 单文件 + 静态资源 + 启动脚本 + 配置
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'functions', 'web');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'public'), { recursive: true });

// 1) 打包 HTTP 云函数（ESM，平台跑 node index.js 监听 9000）
await build({
  entryPoints: [path.join(ROOT, 'server', 'server.js')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node18',
  outfile: path.join(OUT, 'index.js'),
  legalComments: 'none',
});

// 1b) scf_bootstrap（必须 LF 行尾 + bash）
fs.writeFileSync(path.join(OUT, 'scf_bootstrap'), '#!/bin/bash\nexport PORT=9000\nexec node /var/user/index.js\n', 'utf8');

// 2) 静态资源
fs.cpSync(path.join(ROOT, 'public'), path.join(OUT, 'public'), { recursive: true });

// 3) package.json（ESM）
fs.writeFileSync(path.join(OUT, 'package.json'), JSON.stringify({
  name: 'web',
  version: '1.0.0',
  type: 'module',
  main: 'index.js',
}, null, 2));

// 4) config.json：环境变量从 .env 注入（functions/app 已 gitignore，绝不入库）
const env = {};
try {
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf-8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2];
  }
} catch { /* 无 .env */ }

fs.writeFileSync(path.join(OUT, 'config.json'), JSON.stringify({
  type: 'HTTP',
  memorySize: 1024,
  timeout: 60,
  runtime: 'Nodejs24.11',
  installDependency: false,
  public: true,
  gatewayPath: '/',
  envVariables: env,
}, null, 2));

// 5) cloudbaserc.json（根目录；含密钥，已 gitignore）—— HTTP 函数，自动配置网关路由
fs.writeFileSync(path.join(ROOT, 'cloudbaserc.json'), JSON.stringify({
  envId: 'private-goldfish-d0emuyw4b259b17',
  region: 'ap-shanghai',
  version: '2.0',
  functionRoot: './functions',
  functions: [{
    name: 'web',
    type: 'HTTP',
    handler: 'index.main',
    timeout: 60,
    memorySize: 1024,
    runtime: 'Nodejs24.11',
    installDependency: false,
    public: true,
    gatewayPath: '/',
    envVariables: env,
  }],
}, null, 2));

const size = fs.statSync(path.join(OUT, 'index.js')).size;
console.log(`✓ HTTP 云函数包构建完成 functions/web/ (bundle ${size}B + public/ + scf_bootstrap)`);
console.log(`  env 注入: ${Object.keys(env).join(', ') || '（无，检查 .env）'}`);

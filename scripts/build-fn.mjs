// 构建 CloudBase 云函数包：esbuild 打包 CJS 单文件 + 拷贝静态资源 + 生成本地配置
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'functions', 'app');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'public'), { recursive: true });

// 1) 打包
await build({
  entryPoints: [path.join(ROOT, 'functions-src', 'index.js')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  outfile: path.join(OUT, 'index.js'),
  legalComments: 'none',
});

// 2) 静态资源
fs.cpSync(path.join(ROOT, 'public'), path.join(OUT, 'public'), { recursive: true });

// 3) package.json（CJS）
fs.writeFileSync(path.join(OUT, 'package.json'), JSON.stringify({
  name: 'app',
  version: '1.0.0',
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
  memorySize: 1024,
  timeout: 60,
  runtime: 'Nodejs24.11',
  installDependency: false,
  envVariables: Object.entries(env).map(([key, value]) => ({ key, value })),
}, null, 2));

// 5) cloudbaserc.json（根目录；含密钥，已 gitignore）
fs.writeFileSync(path.join(ROOT, 'cloudbaserc.json'), JSON.stringify({
  envId: 'private-goldfish-d0emuyw4b259b17',
  region: 'ap-shanghai',
  version: '2.0',
  functionRoot: './functions',
  functions: [{
    name: 'app',
    timeout: 60,
    memorySize: 1024,
    runtime: 'Nodejs24.11',
    installDependency: false,
    envVariables: env,
  }],
}, null, 2));

const size = fs.statSync(path.join(OUT, 'index.js')).size;
console.log(`✓ 云函数包构建完成 functions/app/ (bundle ${size}B + public/)`);
console.log(`  env 注入: ${Object.keys(env).join(', ') || '（无，检查 .env）'}`);

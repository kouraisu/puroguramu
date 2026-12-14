import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import esbuild from 'esbuild';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const docsDir = path.join(root, 'docs');

// 1. Run Vite build so Tailwind v4 CSS is compiled cleanly
execSync('npx vite build', { stdio: 'inherit', cwd: root });

const assetsDir = path.join(distDir, 'assets');
const cssFiles = fs.existsSync(assetsDir)
  ? fs.readdirSync(assetsDir).filter(f => f.endsWith('.css'))
  : [];

const cssContent = cssFiles
  .map(f => fs.readFileSync(path.join(assetsDir, f), 'utf8'))
  .join('\n');

// 2. Bundle React app into a single IIFE script so it works both on GitHub Pages
//    and when opened directly as a local HTML file (file://)
const jsResult = await esbuild.build({
  entryPoints: [path.join(root, 'src/main.tsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  jsx: 'automatic',
  platform: 'browser',
  target: ['es2020'],
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  plugins: [
    {
      name: 'ignore-css',
      setup(build) {
        build.onLoad({ filter: /\.css$/ }, () => ({ contents: '', loader: 'js' }));
      },
    },
  ],
  write: false,
});

const jsCode = jsResult.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');

const html = `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>情報Ⅰ プログラムトレース学習</title>
    <meta
      name="description"
      content="共通テスト「情報Ⅰ」のプログラム表記に対応した、ブロック組み立て＆ステップ実行学習ツール"
    />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Noto+Sans+JP:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
      rel="stylesheet"
    />
    <style>${cssContent}</style>
  </head>
  <body class="bg-slate-50 text-slate-900 antialiased">
    <div id="root"></div>
    <script>${jsCode}</script>
  </body>
</html>
`;

fs.mkdirSync(docsDir, { recursive: true });
fs.writeFileSync(path.join(docsDir, 'index.html'), html, 'utf8');
console.log('Standalone HTML generated at docs/index.html');

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crx3 from 'crx3';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.resolve(rootDir, 'dist');
const keyPath = path.resolve(rootDir, 'key.pem');

// パッケージに含めるディレクトリ・ファイル
const INCLUDED_ENTRIES = [
  'manifest.json',
  'adapters',
  'background',
  'common',
  'content',
  'icons',
  'popup'
];

async function build() {
  console.log('🚀 Starting Chrome Extension packaging...\n');

  // 1. dist ディレクトリの準備
  if (fs.existsSync(distDir)) {
    fs.rmSync(distDir, { recursive: true, force: true });
  }
  fs.mkdirSync(distDir, { recursive: true });

  const tempDir = path.resolve(distDir, 'unpacked');
  fs.mkdirSync(tempDir, { recursive: true });

  // 2. 必要なファイルのみをコピー
  console.log('📦 Collecting extension files...');
  for (const entry of INCLUDED_ENTRIES) {
    const src = path.resolve(rootDir, entry);
    const dest = path.resolve(tempDir, entry);
    if (!fs.existsSync(src)) {
      console.warn(`⚠️ Warning: Entry "${entry}" not found.`);
      continue;
    }

    const stat = fs.statSync(src);
    if (stat.isDirectory()) {
      fs.cpSync(src, dest, { recursive: true });
    } else {
      fs.copyFileSync(src, dest);
    }
    console.log(`  ✓ ${entry}`);
  }

  // 3. crx3 によるパッケージング
  console.log('\n🔐 Packaging and signing into CRX3 format...');
  const crxPath = path.resolve(distDir, 'mypagefill.crx');
  const zipPath = path.resolve(distDir, 'mypagefill.zip');

  const crxOptions = {
    keyPath: keyPath,
    crxPath: crxPath,
    zipPath: zipPath
  };

  try {
    const result = await crx3([tempDir], crxOptions);

    console.log('\n✨ Package completed successfully!');
    console.log('----------------------------------------------------');
    console.log(`📁 CRX File : ${crxPath}`);
    console.log(`📁 ZIP File : ${zipPath}`);
    if (result && result.appId) {
      console.log(`🆔 Extension ID: ${result.appId}`);
    }
    console.log('----------------------------------------------------');
    console.log('\n💡 Chromeへのインストール方法:');
    console.log('1. Chromeで chrome://extensions を開く');
    console.log('2. 右上の「デベロッパーモード」をONにする');
    console.log('3. 生成された mypagefill.crx をブラウザ画面上にドラッグ＆ドロップ');
  } catch (err) {
    console.error('❌ Packaging failed:', err);
    process.exit(1);
  }
}

build();

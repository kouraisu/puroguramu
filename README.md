# 情報Ⅰ プログラムトレース学習

大学入学共通テスト「情報Ⅰ」のプログラム表記（代入 `=`、比較 `==`、条件分岐、繰り返し、配列）に対応した、視覚的なプログラム学習ツールです。

## GitHub Pages で公開する方法

このリポジトリは、次の **2通りの方法** のどちらでもそのまま GitHub Pages で公開できます。

### 方法1：単体HTML（`docs/index.html`）を使う（一番簡単）

1. このリポジトリを GitHub にアップロード（push）します。
2. GitHub のリポジトリ画面で **Settings → Pages** を開きます。
3. **Build and deployment → Source** で **Deploy from a branch** を選び、Branch を **`main` / `/docs`** に設定して保存します。
4. 数分待つと公開URLが表示されます（`docs/index.html` は1ファイルで完結しているため、ローカルで直接開いても動作します）。

### 方法2：GitHub Actions で自動ビルドして公開する

1. GitHub のリポジトリ画面で **Settings → Pages** を開きます。
2. **Build and deployment → Source** で **GitHub Actions** を選択します。
3. `main` ブランチへ push すると `.github/workflows/deploy.yml` により自動でビルド・公開されます。

## ローカルでの開発・単体HTMLの再生成

```bash
npm install
npm run dev              # 開発サーバー起動 (http://localhost:3000)
npm test                 # 実行エンジンの単体テスト
npm run build            # dist/ へビルド
npm run build:standalone # docs/index.html（単体HTML）を再生成
```

# Notebook タブのカーネル状態表示（PoC）

JupyterLab 4.7.0 と Plugin Playground 1.0.0 用のフロントエンドプラグインです。メイン作業領域の Notebook タブで、No Kernel または Dead のときはファイル名をイタリックに、Busy のときは太字にします。

起動中は 🚀、再起動中（自動再起動を含む）は 🔄、入力待ちの間は ⌨️ と太字、接続断と再接続の間は 🔌 で示します。絵文字は CSS でファイル名の前に表示します。ファイル名とタブ名は変わりません。絵文字の見え方は環境により異なり、長い名前の末尾が見切れる場合があります。

最初の接続中 📡、終了処理中 ⏹️、不定 ❓ の表示は初期設定でオフのため、Playground では表示されません。状態別の設定とプレビューは[配布版](../README.md#customize-tab-labels)で利用できます。Playground で読み込む場合は従来の初期表示を使います。

## 読み込み

1. [検証記録の環境と実行方法](VERIFICATION.md#環境と実行方法)に従い、専用サーバーのルート内に `poc/` を複製します。開発者コンソールから停止する場合は、専用サーバーの起動時に `--expose-app-in-browser` を指定します。
2. 先に Phase 0 の観測版を停止します。両方のプラグインは同じクラスを使用するため、同時に有効にしないでください。
3. `poc/index.js` をテキストエディターで開きます。同じディレクトリに `tabs.js` と `watch.js` が必要です。`phase0/` と `test/` は実行には不要です。
4. エディターを選択し、Plugin Playground の Load as Extension（`plugin-playground:load-as-extension`）を実行します。既に開いている Notebook と、これから開く Notebook の両方に適用されます。

使い捨ての Notebook を Open With → Notebook (no kernel) で開き、別のタブを選択してもイタリックが続くことを確認します。カーネルを起動して Idle になると通常表示に戻ります。数秒かかるセルを実行し、別のタブに移動しても Busy の間だけ太字になることを確認します。起動直後にも一時的に Busy になることがあります。太字の間は長いファイル名の末尾が見切れやすくなります。

JupyterLab 4.7.0 では、自動起動できずカーネルの選択が必要になった時点でイタリックになります。No Kernel を選ぶか Esc で閉じると、そのまま維持します。これは 4.7.0 の非公開の初期化結果を利用します。他の版や結果を取得できない場合は公開 API だけで判定し、初期化中のままなら通常表示を保ちます。

## 停止と再ロード

専用ブラウザーの開発者コンソールで、次のコマンドを実行します。停止すると監視を解除し、独自のクラスとスタイルを取り除きます。Notebook やカーネルはそのままです。

```js
await window.jupyterapp.deactivatePlugin('jupyterlab-kernel-tab-status:plugin')
```

再ロードするには変更を保存し、再び `poc/index.js` を選択して Load as Extension を実行します。有効な状態で再実行する場合も同じ手順です。Phase 0 の観測版を停止する場合の ID は `jupyterlab-kernel-tab-status:phase0` です。

## 模擬試験

リポジトリルートで実行します。Node.js 24.22.3 の標準機能のみを使います。

```sh
node --test poc/test/*.test.mjs
```

状態判定とクラス更新は `tabs.js`、監視とスタイルの着脱は `watch.js` を直接テストします。配布版の起動・停止と設定値の変更は、JupyterLab のトークンと React を模擬して `extension.js` と `settings.js` を読み込んで確認します。実機での確認結果は[検証記録](VERIFICATION.md)に分けて記載しています。

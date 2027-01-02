# Notebook タブ装飾の検証記録

## 2027-01-02　再接続中の 🔌 表示（v0.3.0）

サーバーが止まると JupyterLab は「接続中」を示し続けるため、一度つながったカーネルの再接続中は Disconnected の装飾を使うようにした。次の節と同じ環境で、変更後の wheel を使って再試験した。次の節のうち、再接続中を 📡 とした結果(E03、E05、E06、2ビューでの再接続)は変更前のもので、この節の結果が現在の動作を示す。

**模擬試験**　38件が合格した(追加は U11〜U13 の3件)。再接続を扱う U09 の期待値は新しい仕様に合わせた。複製に5種類の欠陥を入れると、すべて試験が失敗した。

**実カーネル**　対象のタブは非アクティブにした。

| 条件 | 結果 |
| --- | --- |
| サーバーの正常停止(初期設定) | 停止要求の18.0秒後に終了コード 1006 で接続が閉じ、同時に 🔌。サーバーの再起動から約6秒後に斜体 |
| サーバーの強制終了(初期設定) | 12ミリ秒後に終了コード 1006 で閉じ、同時に 🔌。再起動まで約25秒続き、再起動から約7秒後に斜体 |
| サーバーの一時停止(初期設定、約25秒) | 接続が残り、Idle のまま通常表示。再開後に同じカーネルでセルを実行できた |
| 起動、セル実行、再起動、カーネル変更、外部停止、停止 | 初期設定と3行オンの両方で合格。最初の接続とユーザーによる再起動では 🔌 は出なかった |
| 自動再起動1回と、上限到達(変更後の Notebook を含む) | 再接続のたびに 🔌 が13〜32ミリ秒描画された。上限到達後は斜体 |
| 2ビューでの入力待ち、外部割り込み、終了コード 1000 での切断と再接続(3行オン) | 両ビューで合格。再接続中は 🔌 のままで、接続完了後に ❓、Idle で通常表示 |
| Playground での読み込み、停止、再ロード | 合格。停止後に残るスタイルとクラスは0 |

**配布物**　リポジトリの複製でビルドし、検査2件が合格した。

**未検証**　短いネットワーク断での 🔌 の長さ、JupyterHub やプロキシ経由。サーバー停止中のページ再読み込みと、再接続中の有効化では、接続済みだったことが分からない。後者は模擬試験だけで確認した。

```text
dc0af7ed7b3786778b933aa5dfd23acf8d0829fb6bf72d4560570d5cafed29c4  poc/watch.js
```

`poc/tabs.js`、`poc/settings.js`、`schema/plugin.json` は次の節から変更していない。

## 2027-01-02　接続中・終了処理中・不定の表示（v0.3.0）

JupyterLab 4.7.0、jupyter_server 2.21.3、jupyterlab_server 2.29.0、Python 3.11.18、ipykernel 7.4.0、Chrome 159 headless で確認した。v0.2.1、新しい wheel、Playground 1.0.0 をそれぞれ別の仮想環境に置き、試験ごとに専用のサーバーと使い捨て Notebook を使った。検証用ビルドの版番号は 0.2.1 のまま。

**模擬試験**　`node --test poc/test/*.test.mjs` で35件が合格した(既存29件の期待値は変更なし、追加6件)。複製に8種類の欠陥を入れると7種類で試験が失敗した。残る1種類は、初期化中の未確定状態に未定義の行名を返すもので、装飾が付かず表示は変わらない。

**実カーネル**　状態の通知ごとに、JupyterLab の状態から別に作った期待値とクラスを照合した。特記がなければ対象のタブは非アクティブで、3行をオンにした。

| ID | 結果 |
| --- | --- |
| E01 起動 | 🚀 → 📡 → ❓ → 通常表示。すべて描画された |
| E02 停止 | ⏹️ → 斜体。どちらも描画された |
| E03 サーバー停止 | 正常停止と強制終了では終了コード 1006 で 📡、復旧後は斜体。一時停止では Idle のままで通常表示。復旧後もセルを実行できた |
| E04 接続完了 | `connectionStatusChanged` だけで 📡 から ❓ に変わり、Busy、Idle の通知で ❓ が外れた |
| E05 自動再起動1回 | 📡 → ❓ → 🚀。JupyterLab が Starting を示す間は 🚀 が残り、セルの実行後に通常表示になった |
| E06 自動再起動の上限 | 各回で 📡 と ❓ が出て、上限到達後は斜体。別のカーネルに変更した Notebook ではセッション消失後も `initializing` だったが、斜体を保った |
| E07 再起動・変更・変更後の外部停止・再度の起動 | 🔄 と 🚀、途中の 📡 と ❓ を確認。外部停止後は斜体、次の起動要求で 🚀 |
| E08 3行をオフ | E01、E02、E07 と異常終了で、使われた装飾の種類が v0.2.1 と同じ。各操作後の表示も一致 |
| E09 Playground | 読み込み前は同じ ID のプラグインなし。読み込み・再ロード・有効なままの再読み込みでスタイルは1つ、停止後はスタイルもクラスも0。接続中と終了処理中は通常表示 |

- 2ビューで、入力要求 ⌨️、外部割り込み後の通常表示、次の実行の太字、終了コード 1000 での 🔌、再接続時の 📡 → ❓ → Idle を確認した。再接続は拡張の外から `reconnect()` を呼んだ。
- E09 の初回は1件が不一致だった。記録側がプラグインより先にシグナルへ接続し、更新前のクラスを読んでいた。プラグインより後に接続した記録を加えて再試験し、合格した。

**設定**　v0.2.1 の画面で、全体をオフにした設定、オンに戻した設定、No Kernel と Busy の行を変えた設定を保存した。

- 新しい版で読むと、3つとも既存の全チェックボックスとタブの表示が一致し、追加した3行はオフだった。オンに戻しただけの設定でも Restore to Defaults が表示されるが、タブは変わらない。
- 新しい版で保存した設定を v0.2.1 で読むと、サーバーが警告を出して空の設定を返し、初期表示になった。ファイルは変わらない。退避した設定を戻す方法と、追加した3項目だけを除く方法のどちらでも元の選択に戻った。
- 10行の順序、プレビュー、Restore to Defaults、Light と Dark を確認した。幅1080 px では表が収まり、800 px では表が横にスクロールした。

**配布物**　`python -m build` と `python -m unittest discover -s tests -v` をリポジトリの複製で実行し、2件が合格した。実機試験の後に変えたのは README と画像だけで、拡張の処理本体のファイルは同一だった。

**未検証**　自動再起動中(`autorestarting`)の描画。通知とクラスは確認したが、描画前に次の状態へ移った。90秒を超えるサーバー停止、JupyterHub やプロキシ経由、Chrome 以外のブラウザー、他の OS での絵文字の見え方も未検証。

```text
ef6ac89ea0c771fbe1f7f6772cea42d15480cb24ecb7754f4633e33ad5b148b0  poc/tabs.js
9a72e6606efefc5271b176bf85adf408cdcdfa128d2586dfef8e574341f110b0  poc/watch.js
767f15f39ee35e108e6d4c3e36068ced794190627c3075de72744c8c2b0f7184  poc/settings.js
2dcec33c6b8852f76246cd15ed04eb08d1753b2c2db29f164667190a52b12c42  schema/plugin.json
```

## 2027-01-02　入力要求が Busy より先に届く場合（v0.2.1）

JupyterLab 4.7.0、Python 3.11.18、ipykernel 7.4.0、Chrome 159 headless の専用環境で確認した。Playwright で検証用の接続のうち、対象の実行要求に対応する Busy 通知だけをブラウザーで一時保留した。実カーネルで通知順を制御した試験であり、自然発生の頻度は測定していない。

- Idle のまま入力要求が届いた時点では通常表示、Busy 通知を渡すと ⌨️ と太字、応答後の Idle では通常表示になった。
- 通常順の Busy → 入力要求、外部割り込み後の通常実行、新しい入力要求でも期待した装飾を確認した。
- Node.js 24 の模擬試験では、入力要求と Busy の間に再評価とビュー追加を挟むと、修正前には太字だけになった。修正後は両ビューで ⌨️ が表示された。監視開始時に既に Idle で残っている入力待ちと、無効中の起動・入力要求も試験し、全29件が合格した。
- 複製上で無効化時のセッション消失記録と入力待ち記録の破棄をそれぞれ単独で省くと、どちらも新しい試験で失敗した。

## 2027-01-02　カーネル変更後の外部停止、外部割り込み、設定取得の失敗（v0.2.1）

JupyterLab 4.7.0、jupyterlab_server 2.29.0、Python 3.11.18、ipykernel 7.4.0、Chrome 159 headless で、v0.2.0 と修正後の wheel を比較した。専用の JupyterLab で同じ Python 環境に別名のカーネル仕様を用意した。REST API の操作は使い捨て Notebook のセッションとカーネル ID を照合してから実行した。

| 条件 | 実機で確認した結果 |
| --- | --- |
| Python 3 から別名のカーネルに変更し、外部から停止した後に再度起動 | 停止後も JupyterLab は `initializing`、`hasNoKernel` は偽。修正前は 🚀 が残った。修正後は斜体になり、次の起動要求で 🚀、Idle で通常表示になった |
| 同じ文書の2ビューで停止後にカーネル一覧を先に更新し、セッション一覧の取得を一時保留 | 修正後は両ビューで Dead の間とセッション消失後のどちらも斜体。保留を解除し、次の起動と Idle も両ビューで確認した。自動再起動の上限到達は再現していない |
| 入力待ちを外部から割り込み、Idle の後に同じ接続で通常のコードを実行 | `hasPendingInput` が真のまま残った。修正前は次の実行にも ⌨️ が出た。修正後は太字のみで、新しい入力要求で ⌨️ が再表示された |
| ブラウザーでこの拡張の設定を先読み対象から外し、個別の設定取得に HTTP 503 を返す | 修正前は起動失敗。修正後は警告と初期設定での斜体を確認。拡張を停止すると解除され、再有効化すると復元された |
| 未知のプロパティを含む設定ファイル | 修正前からサーバーが検証時に警告を出し、空の設定を返した。上の HTTP 503 試験とは別の経路 |

Node.js 24 の `npm test` では模擬試験26件が合格した。監視の再登録、起動失敗、停止時に設定オブジェクトを解放することは模擬試験で確認した。ブラウザーのヒープ使用量は測定していない。

## 2027-01-01　Settings Editor と状態別の装飾（v0.2.0）

Python 3.11.18、JupyterLab 4.7.0、ipykernel 7.4.0、Chrome 159 headless の専用環境で、`python -m build` で作成した wheel を検証した。使い捨ての Notebook を用い、Playwright でフォームを操作し、プレビューとタブラベルの文字列・CSS の計算値・独自クラスを確認した。

| 試験 | 結果 |
| --- | --- |
| No Kernel / Dead | 初期値は斜体。🚫・太字・下線・取り消し線を追加し、プレビューと背面のタブで確認。行をオフにすると通常表示、オンに戻すと装飾が復元 |
| 全体スイッチと設定保存 | オフの間に開いた Notebook にも再有効化で反映。再読み込みした別のワークスペースでも設定を維持。例示用ファイル名は保存されない。標準の Restore to Defaults で元に戻り、手動で初期値に戻した場合も変更済み表示が消えた |
| 実カーネル | Idle を 💤、Busy を ⏳・太字・下線に変更。入力待ちは ⌨️ と太字、絵文字を外すと太字のみ、行を無効にすると通常表示。入力後に Busy、続いて Idle に戻った |
| 起動・終了・再接続 | 起動と手動再起動のクラス、拡張の停止と再有効化、対象 WebSocket の切断時の 🔌、再接続後の実行、外部からのカーネル停止、タブの閉鎖と再オープンを確認 |

`npm test` の模擬試験21件、`python -m unittest discover -s tests -v` の梱包試験2件が合格した。設定スキーマの初期値と Playground の表示の一致、複数ビューでの変更と監視解除は模擬試験を含む。異常終了・自動再起動は今回の実機試験では再実行していない。

## 2026-12-31　絵文字による状態表示（v0.1.3）

JupyterLab 4.7.0、Python 3.11.15、ipykernel 7.4.0、Chrome 159 headless の専用環境に `python -m build` で作成した wheel をインストールした。使い捨て Notebook で実カーネルを起動し、Playwright でタブのクラス、ラベルの文字列、CSS の計算値と画面を確認した。以前の試験表で起動中・再起動中・接続断を通常表示としているのは変更前の仕様である。

| 試験 | 結果 |
| --- | --- |
| カーネルなしで開いて Python 3 を起動 | イタリック → 🚀 → Idle で通常。起動中に拡張を停止して再有効化しても 🚀 が復元された。起動前の選択待ちと No Kernel 選択後には 🚀 は出なかった |
| 非アクティブなタブのカーネルを再起動 | 🔄 が表示され、再起動後は解除。起動と手動再起動の撮影時だけ、該当する POST リクエストを一時保留した |
| 専用カーネルの異常終了から自動復旧 | restarting と autorestarting で再起動用クラスを確認。connecting で解除。復旧後に 6 × 7 = 42 を確認。自動再起動中の描画フレームは未確認 |
| 対象カーネルの WebSocket だけを閉じて再接続 | 接続断で 🔌、同じカーネル ID に再接続すると解除。別クライアントから停止するとイタリックになった |
| Python で待機 → `input()` → 待機の順に実行 | 太字 → ⌨️ と太字 → 太字 → 通常。別タブを選択中も追随。入力待ちで拡張を再有効化し、Light と Dark で確認。入力待ちに割り込んだ場合も Idle で解除 |
| 表示の安定性 | 各状態でタブは 216 × 26 px、閉じるボタンの左端はタブ左端から 191 px。ファイル名とタブ名は同じ。別の Notebook の閉鎖・再オープンと T01b の再試験も合格 |

`npm test` の模擬試験17件、`python -m unittest discover -s tests -v` の梱包試験2件が合格した。新しい入力通知の購読を同じ文書の複数ビュー、カーネル交換、破棄時に正しく解除することは模擬試験で確認した。全 OS の絵文字フォント、他の拡張による同じ疑似要素の装飾、以前の全試験経路は未検証。

## 2026-12-31　Busy の太字表示（v0.1.2）

Busy の間だけ Notebook タブのラベルに `font-weight: bold` を適用する。以前の試験表の「Busy は通常表示」は変更前の仕様である。接続断などで古い Busy が残っても太字を維持しないよう、公開の `kernelDisplayStatus` を判定に使用する。

JupyterLab 4.7.0、Python 3.11.15、ipykernel 7.4.0、Chrome 159 headless の専用環境に `python -m build` で作った wheel を入れ、Playwright で使い捨て Notebook の実カーネルとタブラベルを確認した。

1. Python カーネルで `import time; time.sleep(0.7)` を実行した。Light のアクティブ・非アクティブ両方と Dark の非アクティブタブで、Idle → Busy → Idle に従って計算済みの太さは 400 → 700 → 400 になった。隣の No Kernel タブはイタリックを維持した。
2. Busy の間に拡張を停止すると通常表示に戻り、再有効化で太字に戻った。再起動後の再実行でも太字になり、カーネル停止後は太字が解除されイタリックになった。下記 T01b の実機試験も再実施して合格した。
3. `analysis_report_01.ipynb` のタブは 216 × 26 px で閉じるボタンの位置も変わらなかった。表示枠 164 px に対して文字幅は約 162 px から約 183 px に増え、太字では末尾が見切れた。

`npm test` の模擬試験16件と `python -m unittest discover -s tests -v` の梱包試験2件が合格した。Busy からの接続断、Dead、セッション消失、同じ文書の複数ビューは今回の模擬試験で確認した。以前の実機試験の全経路は再実施していない。

## 2026-12-31　T01b の再検証（パッケージ化後）

**JupyterLab 4.7.0 で合格。** 下記の Phase 2 当時の制約をこの版で改善した。自動起動の試行が終わって選択が必要になると、[SessionContext.initialize](https://github.com/jupyterlab/jupyterlab/blob/v4.7.0/packages/apputils/src/sessioncontext.tsx#L843-L859) は `ready` が未解決のまま、内部の `_initPromise.promise` を true で解決する。4.7.0 だけでこの結果を読み取り、最新の状態を再評価する。拡張から初期化を呼ばず、ダイアログやボタンも監視しない。

Python 3.11.15、JupyterLab 4.7.0、ipykernel 7.4.0、Chrome 159 headless の専用環境で、`python -m build` で生成した wheel をインストールした。Plugin Playground は未導入。Playwright で実際のタブラベルのクラスと計算済みの `font-style`、セッションの起動要求を確認した。

| 再現手順 | 結果 |
| --- | --- |
| 存在しない名前と言語の kernelspec を指定した使い捨て Notebook を開く。別々の試行で No Kernel ボタン、一覧の No Kernel → Select、Esc を試す | いずれも表示中から閉じた後までイタリック。`initializing`、`isReady=false`、`hasNoKernel=true` は変化しない |
| 同じ条件の2冊を同時に開く。別の試行で存在しないカーネルを固定する | 2冊ともイタリック。固定時の Kernel Unavailable でもイタリック |
| 選択画面で Python 3 を選ぶ。別の試行で No Kernel を選んでから Python 3 を起動する | 起動時に通常表示に戻り、停止でイタリックに戻る。後者のカーネルで 6 × 7 = 42 |
| Python 3 を自動起動する。別の試行でチェックポイント取得を保留して文書を閉じる | 自動起動中は独自クラスの付与なし。閉じた文書の起動要求は0件 |
| No Kernel 選択後に拡張を停止・再有効化する | 停止で通常表示に戻り、再有効化でイタリック。非アクティブなタブにも反映 |

`npm test` の模擬試験13件と `python -m unittest discover -s tests -v` の梱包試験2件が合格。4.7.0 以外で内部情報を参照しないこと、情報の欠落・型不一致・取得例外・拒否・想定外の値で従来の公開 API による判定を続けることは模擬試験で確認した。他の JupyterLab 版での実機試験と下記の全経路の再試験は実施していない。

## 2026-12-31　Phase 2 の実機試験と受け入れ

**標準構成での PoC の受け入れ判定は維持する。** 実機23項目のうち、21項目は合格、T01b は既知の制約、T05b は失敗時のみ合格で成功時は未検証。T05b を2経路に分けた計24経路の内訳は、合格22、既知の制約1、未検証1、不合格0。Phase 2 当時の模擬試験 S01〜S03 は8件すべて合格した。実機試験には Phase 1 と同じ PoC 本体を使用した。

- **既知の制約（T01b）**　自動起動できず表示された選択ダイアログで No Kernel を選んでも、初期化完了を安全に確認できない間は通常表示を保つ。Open With → Notebook (no kernel) はイタリックになる。
- **未検証の経路（T05b）**　Jupyter Server 2.21.3 の [変更処理](https://github.com/jupyter-server/jupyter_server/blob/v2.21.3/jupyter_server/services/sessions/handlers.py#L132-L175) は、カーネル変更前にセッションを照会する。旧カーネルが管理対象から消えていると、[セッション管理処理](https://github.com/jupyter-server/jupyter_server/blob/v2.21.3/jupyter_server/services/sessions/sessionmanager.py#L479-L505) が該当セッションを削除し、照会は 404 になる。今回の標準構成では Dead からの変更成功に到達しにくいため、失敗後の追随と稼働中からの変更成功（T17）を根拠に受け入れを維持した。Dead 中にも変更可能な環境が得られたら、新しいカーネルへの接続後に通常表示へ戻ることを確認する。
- **他拡張との併用**　タブにクラスを追加する試験用プラグイン1件で確認した。

### レビュー後の変更と再検証（2026-12-31）

文書の準備完了（`panel.context.ready`）だけを契機にした再評価を削除した。設定変更後のマイクロタスク、セッション初期化完了（`sessionContext.ready`）、状態変更の通知による再評価は維持した。`node --test poc/test/*.test.mjs` は、文書の準備完了だけでは状態を読み直さないことを確認する試験を加え、9件すべて合格した。下記の実機試験の時刻、回数、チェックサムは変更前の記録である。

### 測定方法

Phase 1 の専用環境と同じ構成を使用した。Ubuntu 20.04.6 LTS、Python 3.11.15、Node.js 24.22.3、JupyterLab 4.7.0、Plugin Playground 1.0.0、Jupyter Server 2.21.3、jupyter_client 8.10.0、ipykernel 7.4.0、Playwright Core 1.66.1、Google Chrome 159.0.8154.58（headless、en-US）。JupyterLab Light から Dark に変更して Light に戻した。

1. [Phase 1 の起動手順](#実機での動作確認)でランタイムだけを新しい専用ディレクトリに変更した。複製を試行前後に照合し、両ワークスペースの SHA-256 は下記 Phase 1 と全ファイル一致。リポジトリルートで `node --test poc/test/*.test.mjs` も実行した。
2. ブラウザーでは [PoC の読み込み手順](README.md)を使用。Chrome DevTools Protocol の条件付きブレークポイントで、Playground が変換した watch.js の登録、更新、クラス書き戻し直前、解除、停止を記録した。試験側からシグナルと ready の完了を観測し、描画フレームでラベルの計算済みスタイルを照合した。時刻は各ページの `performance.now()` をミリ秒に丸めたもの。B は再試験用の別ページで、時刻の起点が異なる。計測による遅延を含む。
3. 監視1パネルにつきシグナル7接続。登録120回、解除104回の記録で増減が一致し、停止8回はすべて監視0。最初のページの最終記録は再ロード後の16パネルで、後述の試験中断でページごと終了した。別ページでは停止中の起動・停止で旧登録からの更新がないことも確認した。再評価705回と解除104回、計809回のクラス処理を照合し、判定違い、重複、他クラスの欠落はなかった。
4. T03、T09a/b、T19b はブラウザーを表示したまま操作後10秒以上観測した。表中の時刻は API 通知と描画の観測を分けた。T09b は REST 要求から Dead まで約8.8秒、Dead から最初のイタリック描画まで約4 ms だった。

| ID | 操作・前提 | 期待結果 | API の遷移と時刻 | 実際の判定・クラス・描画 | 判定・理由 |
| --- | --- | --- | --- | --- | --- |
| T01a | ロード後に Open With → Notebook (no kernel) で開く | ファイル名だけがイタリック | B 42039 メニュー選択、42133 登録、42213 ready | 42148 にラベルがイタリック。起動なし | 合格 |
| T01b | 自動起動できない Notebook を開き、起動時のダイアログで No Kernel を選ぶ試行と、新しいカーネルを選ぶ試行を行う | 初期化完了を確認できればダイアログ表示中からイタリック。No Kernel なら維持し、新規起動を選ぶと通常表示。安全に確認できない場合は冒頭の既知の制約を適用 | 113328 に選択待ち。No Kernel 選択後も initializing、isReady=false、ready 未解決。別の試行で 128042 に Python 3 の起動開始 | どちらも通常表示を維持。Python 3 は 128334 に Idle | 既知の制約（初期化完了を安全に判別できない） |
| T02a | No Kernel から新しいカーネルを起動 | 起動開始時に通常表示になり、起動後も維持 | 90505 kernelChanged で hasNoKernel=false、90546 sessionChanged | 90505 に解除、90518 通常、90801 Idle でも通常 | 合格 |
| T02b | No Kernel から実行中の別の検証用カーネルに ID で接続 | 接続完了まではイタリックを許容。選んだカーネルに接続した時点で通常表示 | 104329 kernelChanged でまだ No Kernel、104352 sessionChanged で指定 ID に接続 | 接続までイタリック、104352 に解除、104368 通常 | 合格 |
| T02c | No Kernel から初回起動が必ず失敗する検証用 kernelspec を選ぶ | 起動中は通常表示。失敗して No Kernel に戻ったら再びイタリック | 106041 起動開始、106058 に失敗して No Kernel。Error Starting Kernel を確認 | 106050 通常、106070 イタリック | 合格 |
| T03 | 稼働中のカーネルを Notebook から通常停止 | 終了処理中は通常表示。Dead または No Kernel の確定でイタリック | 92579 shutdown、92586 terminating、92701 unknown ＋ No Kernel | 終了中は通常。92701 に付与、92704 イタリック。10秒以上継続観測 | 合格 |
| T05a | 下記の専用試行で Dead を確認し、再起動を操作 | `restarting` 中は通常表示。再起動失敗後も Dead ならイタリックに戻り、セッション消失後も現状態に従う | 147062 dead、147313 restarting、147315 disconnected ＋ dead、151109 セッション消失 | 再起動中の約2 ms はクラス解除、失敗時に再付与。途中の描画フレームなし。消失後もイタリック | 合格 |
| T05b | Dead 中のカーネル変更が失敗した場合 | 現時点の状態に追随 | 147793 dead、148044 starting、148053 セッション消失。Session not found | 148050 通常、148072 に No Kernel でイタリック | 失敗時は合格 |
| T05b | Dead 中のカーネル変更が成功した場合 | 新しいカーネルに接続後は通常表示 | 変更成功を観測できず | — | 成功時は未検証。標準構成での制約と再試験条件は冒頭を参照 |
| T07 | Idle、Busy、Starting、通常の再起動、Disconnected、Unknown で No Kernel に該当しない場合 | 独自クラスなし | 91302 Busy、91658 再起動、92068 Idle、104884 Starting、181044 切断・実状態 unknown | いずれも独自クラスなし、通常表示 | 合格 |
| T08 | 異なる状態の複数の Notebook を開いてからロード。ワークスペース復元時の追加順も確認する | 各タブの初期状態を反映 | 復元時に 913、939 の順で2冊追加、951 復元完了。片方を停止し 53555 に両方登録 | 53559 に No Kernel のみイタリック。Idle は通常 | 合格 |
| T09a | 非アクティブな Notebook のカーネルを同じクライアントの Running パネルから停止 | 再選択せずイタリック。Dead から No Kernel に直接移る場合も途切れない | 173928 Running の停止操作、174101 dead、179100 sessionChanged で No Kernel | 非アクティブのまま 174114 と 179115 にイタリック。途中の解除なし | 合格 |
| T09b | 同じ条件で別クライアントまたは REST API から停止 | 一覧更新後に再選択せずイタリック。Dead から No Kernel に直接移る間も維持 | 153070 REST 停止要求、161848 dead、162532 sessionChanged で No Kernel | 非アクティブのまま 161852 と 162549 にイタリック。途中の解除なし | 合格 |
| T10 | タブバーを分割・移動し、New View for Notebook で2ビューを作成。状態変更後に片方を閉じて再度状態変更 | 両方に反映され、閉鎖後も残るビューだけが引き続き追随 | 191189 分割先の2ビュー目を登録。196100〜196101 に両方 No Kernel、201557 片方を解除 | 196119 に両方イタリック。残るビューは 201847 の起動中から通常。移動操作は T12 | 合格 |
| T11 | 閉鎖、再オープン、停止、再ロードを繰り返す | 監視数と接続数が登録パネル数に対応し、古いクラスや重複スタイルがない | 265730 と 268887 に再登録、266364 と 269504 に閉鎖。停止・再ロードを各2周 | 監視数は16→17→16。各停止後0、再ロード後16。シートも0→1枚 | 合格 |
| T12 | 未保存・アクティブ表示、閉じるボタン、ドラッグ、他拡張との併用 | 既存の表示と操作を維持 | 216223 からタブをドラッグして順序を交換。217699 起動、218646 停止後、224779 閉じるボタンで解除 | アクティブ・未保存・試験用別プラグインのクラスを維持。保存で未保存表示のみ解除、閉鎖成功 | 合格 |
| T13 | Light / Dark を切り替える | 配色を変えず両テーマで識別可能 | 249085 Dark、251246 前後 Light。各テーマで有効、停止、再ロードを比較 | No Kernel のみイタリック。色、背景、サイズ、太さ、透明度は各テーマ内で一致 | 合格 |
| T14 | Markdown、テキスト、コンソールなどのタブを開く | 対象外のタブに変化なし | T13 と同じ時点で Markdown Preview、テキストエディター、コードコンソールを照合 | いずれも通常表示で独自クラスなし。停止前後も同じ | 合格 |
| T15 | サーバーとカーネルを稼働させたまま、検証用クライアントの通信だけを切断・復旧する | 切断前・切断中・再接続後でカーネル ID は同一。単なる切断ではイタリックにならず、復旧後も現在の状態を反映 | 181044 disconnected、181299 reconnect、181306 connected、181332 Idle | 181048 実状態 unknown で通常。別クライアントで ID 一致、復旧後の計算結果は 42 | 合格 |
| T16 | 自動起動する Notebook を開き、セッション不在から起動完了まで追跡 | 初期化中の誤判定・一時的なクラス付与が時刻付き記録にもない | 103448 initializing でセッションなし、103573 接続開始、103575 ready、103834 Idle | 初期化から Idle まで独自クラスなし。全描画記録も通常 | 合格 |
| T17 | 稼働中のカーネルを別のカーネルに変更 | 旧カーネルの通知で表示が戻らない | 104872 変更操作、104884 starting、105018 接続中、105184 新 ID で Idle | 変更対象は通常を維持。旧カーネルを共有していた別タブだけが 105034 にイタリック | 合格 |
| T18 | 初期化中に閉鎖、または停止後に再ロード | 遅れて完了した処理が装飾を復活させない。停止時は監視数0、再ロード後は重複なし | B 21859 初期化中、22678 登録解除、22682 破棄、22705 応答再開。B 55866 停止、57554 再登録 | 閉鎖後の起動要求0、クラス復活なし。停止中の更新0、再ロード後1登録のみ | 合格 |
| T19a | 自動再起動を有効にした検証用カーネルを1回だけ強制終了 | 自動再起動から復帰まで通常表示。自動再起動が起きなければ条件を記録して再試験 | 61181 異常終了、62809 restarting、62811 autorestarting、84551 Idle | 全期間通常。再接続後 unknown が続いたためセル再実行で 42 と Idle を確認 | 合格 |
| T19b | 初回の起動・接続・セル実行後に強制終了し、2回目以降は起動直後に終了させて自動再起動の上限に達する | Dead の間はイタリック。直接 No Kernel に移った後も同じクラスを維持 | 61204 異常終了、5回再起動失敗。T04 は 78598 dead、T06 は 81909 sessionChanged で No Kernel | T04 は 78602 に disconnected ＋ dead でイタリック。T06 は 81920 もイタリック。途中の解除なし | 合格 |

### 操作・通信条件と再試験の記録

- T01a はファイルブラウザーの右クリックメニュー、T01b は存在しない名前と言語の kernelspec を持つ2冊を使った。通常の起動・変更・停止・再起動には `sessionContext` の `changeKernel({name})`、`changeKernel({id})`、`shutdown()`、`restartKernel()` を使用。T02c は存在しない実行ファイルを指定した。T09a は Running の対象名と ID を照合して Shut Down、T09b は別クライアントで対象を照合し `DELETE /api/kernels/{id}` を実行した。
- T10 は `docmanager:clone` の分割表示で SessionContext の共有を照合した。T12 はポインター操作で隣のタブと順序を交換し、別プラグインのクラスを起動・停止後にも確認した。試験用プラグインは解除した。
- T15 は対象 ID の稼働中 WebSocket が1本だけであることを確認し、ブラウザー側で閉じてから `session.kernel.reconnect()` で復旧した。サーバーとカーネルは維持した。
- T19a/b と T05a/b は Phase 0 と同じ専用起動スクリプトを使用した。各試行で別の使い捨てカーネルを照合し、セルで 42 を確認後に1回だけ異常終了させた。T19a は初回と再起動の計2回、残る3個はそれぞれ初回と再試行の計6回の起動を記録した。T19b の通信は変更していない。T05a/b のみブラウザーの `GET /api/sessions` を一時遮断し、実状態 dead の確認直後に各操作を実行して遮断を解除した。確認設定は変更していない。
- T18 の初回は保存確認の処理中に通信保留の解除が競合し、試験ブラウザーが終了した。次の試行も閉鎖前に保留を解除したため採点から除外した。B の新しい使い捨て文書でチェックポイント取得を保留し、保存確認で破棄を選び、パネルと文書コンテキストの破棄後に応答を再開した。通信制御を解除し、起動要求がないことを確認した。
- 終了時に対象を照合して検証用のセッションを片付け、カーネル・セッションともに0件で専用サーバーを停止した。異常終了試験用の目印3個だけを削除した。

## 2026-12-31　Phase 1 の最小 PoC

[実行手順](README.md)の入口は `poc/index.js`。観測用の `poc/phase0/index.js` は読み込まない。

### 模擬試験

Ubuntu 20.04.6 LTS、Node.js 24.22.3 で `node --test poc/test/*.test.mjs` を実行し、8件合格、失敗・スキップとも0件。状態判定、クラス更新、監視は PoC と同じモジュールを使用した。シグナル、パネル、セッション、スタイルシートは試験用の代用品である。

| ID | 試験 | 判定 |
| --- | --- | --- |
| S01 | 初期化と選択待ち、起動・終了・再起動の優先順位、接続断、Dead、セッション消失、復帰 | 合格 |
| S02 | 既存クラスと他拡張による変更の維持、独自クラスの重複防止、Dead から No Kernel への移行で書き戻しなし | 合格 |
| S03 | 固定設定の有無と反映順、初期化の先行呼び出しなし、Promise の完了・拒否、重複登録、複数ビュー、古い通知、破棄・停止・再登録・起動失敗時の解除 | 合格 |

4条件の一致は試験側で観測した。Phase 1 当時は設定変更後のマイクロタスクと文書準備完了時にも現在の状態を読み直した。初期化完了の根拠には `sessionContext.ready` の正常解決だけを用いる。

### 実機での動作確認

Phase 0 と同じ専用環境・ブラウザー、JupyterLab Light を使用した。下記の環境作成は省略し、専用の空のランタイムディレクトリを用意した。試行前後とも複製とリポジトリの差分はなかった。

```sh
. "$work/env.sh"
export JUPYTER_PREFER_ENV_PATH=1
export JUPYTER_RUNTIME_DIR="$work/phase1-runtime"
mkdir -p "$JUPYTER_RUNTIME_DIR"
run=$(mktemp -d "$work/notebooks/run-XXXXXXXX")
cp -R poc "$run/poc"
diff -r poc "$run/poc"
(cd "$run/poc" && find . -type f ! -name VERIFICATION.md -print0 | LC_ALL=C sort -z | xargs -0 sha256sum) > "$run/SHA256SUMS"
jupyter lab --no-browser --expose-app-in-browser --ServerApp.root_dir="$work/notebooks" \
  --ServerApp.port=8897 --ServerApp.port_retries=0 --ServerApp.ip=127.0.0.1
```

1. 新規ワークスペースで使い捨て Notebook を2冊開いた。未ロード時は No Kernel と Idle の両方が通常表示。PoC を Playground からロードすると前者だけがイタリックになった。追加で開いた No Kernel の3冊目もイタリックになった。
2. 3冊目を選択したまま1冊目の `sessionContext.changeKernel({name: 'python3'})` で起動した。Idle で独自クラスが外れ、通常表示に戻った。`sessionContext.shutdown()` で停止し、10秒以上経過後に非アクティブなままイタリックを確認した。
3. 有効なまま再ロード、停止、再ロード、再停止の順で確認した。独自スタイルシートは順に1、0、1、0枚。停止時は3冊とも独自クラスがなく通常表示。2冊目の `6 * 7` はロード前と最終停止後の両方で 42 だった。最後にカーネルとセッションが0件であることを確認してサーバーを停止した。

Phase 1 ではロードと基本動作を確認した。PoC 本体の受け入れ判定は冒頭の Phase 2 に記載した。

試行したファイルの SHA-256（未使用の観測版は除外）。

```text
147bf719b68de7c84ccaa19feda2dd29bae1939f40f20bef348c3c67036e4fe5  poc/README.md
0fcad769354432945766a22ed2517bffc83625d54ab8c6239038f587cccf8c97  poc/index.js
e14ddc46a1be5c39012d33da49123e25ecd096dfbf951b1223b6bd89dc5634cd  poc/tabs.js
65c63b206646ae2f1dc24bd9d833102c3bcdaa75df79fdf7a3cbb5740bfdcad0  poc/test/tabs.test.mjs
a85e7e6b44d312031096b778970cc55032747772034dffc05ddd293244de1fe5  poc/test/watch.test.mjs
61d99a9773f2df96328ec5f9daa77852f1274d7d8c766fef47d99907460c9db6  poc/watch.js
```

## 2026-12-31　Phase 0 の実機検証

専用環境で観測用プラグインのロード・停止と状態判定を確認した。以下の ID は試験条件の参照用で、末尾の Phase 1・2 の合否は実装後に判定する。

### 環境と実行方法

Ubuntu 20.04.6 LTS、Python 3.11.15、Node.js 24.22.3、JupyterLab 4.7.0、Plugin Playground 1.0.0（enabled OK）、jupyter_server 2.21.3、jupyterlab_server 2.29.0、jupyter_client 8.10.0、ipykernel 7.4.0。Playwright Core 1.66.1 から専用プロファイルの Google Chrome 159.0.8154.58（headless、en-US）を操作した。テーマは JupyterLab Light と Dark。

空の専用ディレクトリを `work` に設定し、設定・データ・ランタイム・ワークスペース・IPython の保存先をその配下に分離する。以下はリポジトリルートからの再現手順。ブラウザー操作用の依存は検証環境だけに導入した。

```sh
set -e
python3 -m venv "${work:?}/venv"
. "$work/venv/bin/activate"
export JUPYTER_CONFIG_DIR="$work/config" JUPYTER_DATA_DIR="$work/data"
export JUPYTER_RUNTIME_DIR="$work/runtime" IPYTHONDIR="$work/ipython"
export JUPYTERLAB_SETTINGS_DIR="$work/settings" JUPYTERLAB_WORKSPACES_DIR="$work/workspaces"
export JUPYTER_PREFER_ENV_PATH=1
python -m pip install 'jupyterlab==4.7.0' 'jupyterlab-plugin-playground==1.0.0' ipykernel
python -m pip check
python -m pip freeze > "$work/freeze.txt"
jupyter labextension list
jupyter kernelspec list
npm install --prefix "$work/browser" --no-audit --no-fund --ignore-scripts playwright-core@1.66.1
mkdir -p "$work/notebooks"
run=$(mktemp -d "$work/notebooks/run-XXXXXXXX")
cp -R poc "$run/poc"
diff -r poc "$run/poc"
(cd "$run/poc" && sha256sum ./phase0/*) > "$run/SHA256SUMS"
jupyter lab --no-browser --expose-app-in-browser --ServerApp.root_dir="$work/notebooks" \
  --ServerApp.port=8897 --ServerApp.port_retries=0 --ServerApp.ip=127.0.0.1
```

認証を有効にした専用サーバーだけでアプリをブラウザーに公開した。複製ごとに下記のロード手順を使い、試行後に `diff -r -x .ipynb_checkpoints poc "$run/poc"` で照合した。観測時刻は同一ページの `performance.now()` をミリ秒に丸めた値。シグナル時のクラスと、描画フレームのラベルの `getComputedStyle(...).fontStyle` を区別した。

### 初版での観測

| 条件 | 操作と結果 |
| --- | --- |
| T01a、T01b、T16 | 無効・有効それぞれで各経路を `kernel_lock` の有無で比較した。各6冊のうち自動起動はどちらも python3 の2件だけ。選択要求も一致し、初期化の先行呼び出しは行わなかった。 |
| T01a | `docmanager:open` で Notebook (no kernel) と同じ `kernelPreference`（shouldStart、shouldReuse ともに false）を指定。固定の有無を問わず `hasNoKernel=true`、`isReady=true`、`unknown` でイタリック。 |
| T01b（既知の制約） | 存在しない名前・言語の kernelspec を指定。固定なしでは選択中も No Kernel 選択後も `hasNoKernel=true`、`isReady=false`、`initializing`。Esc でも `sessionContext.ready` の解決を観測できず、通常表示を維持した。別の試行で Python 3 を選ぶと通常表示のまま Idle に達し、`6 * 7` は 42。固定ありでは Kernel Unavailable と表示された。 |
| T16、T18 | 自動起動は初期化中から Idle まで独自クラスなし。別途チェックポイント取得を保留し、パネルと文書の破棄後に解除した。固定あり・なし、プラグイン無効・有効とも起動要求や登録の復活なし。 |
| T02a、T03 | 非アクティブなパネルで `sessionContext.changeKernel({name: 'python3'})` を実行。96519 の kernelChanged で `hasNoKernel=false` になり通常表示、96556 の sessionChanged で connecting、96853 に idle。`shutdown()` 後は 97105 の terminating 中は通常、97225 の unknown と No Kernel でイタリック。 |
| T02b、T02c | `changeKernel({id})` は 105864 の kernelChanged でまだイタリック、105884 の sessionChanged で指定先に接続し通常表示。実行ファイルが存在しない専用 kernelspec では 106159 の初期化中は通常、106178 の sessionChanged で No Kernel に戻りイタリック。 |
| T19a | 使い捨てカーネル2個で個別にセル実行を確認し、各1回だけ異常終了させた。自動再起動中は通常表示を維持し、復帰後も計算結果は 42。接続ファイルのベース名は個体間で異なり、再起動前後で一致した。 |
| T19b | 初回だけ起動する専用カーネルでセル実行後に異常終了させた。自動再起動5回が失敗し、161788 に実状態 dead、161789 に disconnected、165113 に sessionChanged で No Kernel。3,325 ms の間と消失後も独自クラスを維持した。 |
| T05a、T05b | T19b とは別の2個で、ブラウザーのセッション一覧 GET だけを一時遮断。実状態 dead で再起動すると restarting 中は通常、約2 ms 後に再びイタリック。別の個体で python3 への変更を試すと starting 中は通常、サーバー側のセッション消失で Session not found となりイタリックに戻った。変更成功時は未確認。 |
| T15 | 4秒間のブラウザーのオフライン指定で既存の通信は切れなかった。復元後、Chrome DevTools Protocol で対象のカーネルに一致する WebSocket 1本だけを閉じた。disconnected、実状態 unknown で通常表示。20秒待っても自動復旧せず `session.kernel.reconnect()` で復旧。別クライアントで前・中・後の ID が一致し、再実行結果は 42。 |
| T08、T09b、T10 | 既存・新規パネルを追跡。`docmanager:clone` で分割した2ビューは同じ SessionContext を共有し、停止時に両方がイタリックになった。片方を閉じても残るビューは起動に追随。非アクティブな別の検証対象を REST で停止すると、309672 の Dead と 309686 の No Kernel の両フレームでイタリック。 |

T01a と T16 の新規パネルでは登録時に `locked` が未設定。固定ありでは最初の `kernelPreferenceChanged` で true かつ4条件一致、次に `document.ready`、続いてマイクロタスクでも一致した。固定なしでは最初の通知で false、最初のマイクロタスクでも4条件がそろわず、次の通知とマイクロタスクで一致した。後付けした既存タブでは登録時点で一致する例もあった。新規文書で設定変更通知が一切ない条件は模擬試験で補った。

T19b の起動スクリプトは接続ファイルのベース名に対応する空ファイルを専用ディレクトリに排他的に作成し、作成できた初回だけ ipykernel を起動する。再試行時は終了コード1を返す。接続ファイルの内容は記録しない。T19b では通信を遮断せず、T05 のみ `GET /api/sessions` の一時遮断で Server Connection Error が表示された。遮断は解除し、確認ダイアログの設定は変更しなかった。

### スタイル管理の変更と再試験

初版の相対 CSS import はプラグイン単体の停止後も style 要素が残った。修正版は `style.js` の1規則を `CSSStyleSheet.replaceSync` で設定し、`document.adoptedStyleSheets` に追加する。停止時は自分が追加したオブジェクトだけを取り除く。状態判定の `probe.js` は共通。

- 18パネル、パネル単位の接続126件で2回再ロードしても独自スタイルは1件。アプリの `deactivatePlugin('jupyterlab-kernel-tab-status:phase0')` で監視・接続・独自クラス・スタイルはすべて0。再有効化も確認した。
- Light / Dark とも No Kernel はイタリック、稼働中は通常表示。既存の状態クラスを維持し、エディターのタブには適用されなかった。新規の初期化経路、ID 指定の接続と単なる切断・復旧を再確認した。
- 非アクティブな T19b で 407483 に dead、409441 に sessionChanged。407500 の disconnected ＋ dead から 409448 の No Kernel まで、描画記録に通常表示への戻りはなかった。
- 模擬試験も修正版で再実行し、比較72件、閉鎖12件、状態遷移1件の計85件が終了コード0で完了した。

強制終了時のサーバーログには `struct.error`、WebSocketClosedError、Nudge 関連の警告、ブラウザーには React コンポーネントのバージョン警告が出た。原因は未特定。ロード、再起動後の実行、停止を確認した。終了時に検証用カーネルとセッションが0件であることを確認し、専用サーバーを停止した。T05b の変更成功、ワークスペース復元時の追加順、Running パネルでの停止、ドラッグや他拡張との併用は後続試験で確認する。

修正版の SHA-256 は以下のとおり。初版は後掲の2026-12-30の記録と一致した。

```text
fcd899cb6589d459593a420731bb3d2859e4337b930813b5ba9828aae067b403  poc/phase0/index.js
43add314224e210baf74b12a51c285bde6c74ce2d042f80337cc24cf8b9e53ab  poc/phase0/probe.js
50413d1dc2a7c343f74de9dd4248e486c403d8973cf6c07e339a2b4075aa68f7  poc/phase0/style.js
```

## 2026-12-30　Phase 0 の事前確認（再試行）

**再確認結果**　Git 初期化済み。`pypi.org` と `files.pythonhosted.org` の `socket.getaddrinfo` は EAI_AGAIN、PyPI の HTTPS 照会は名前解決失敗、ループバック接続用のソケット作成は EPERM。検証用ディレクトリへの一時ファイル作成は EROFS。サーバーと Playground の試験は未実施。

### 初期化の比較（オフライン模擬）

JupyterLab 4.7.0 配布物の JavaScript を Node.js 24.22.3 と jsdom 20.0.3 で実行した。`Context`、`SessionContext`、`NotebookPanel`、`NotebookTracker`、`TabBarSvg` は配布物の実装を使用した。モデル、文書・セッションのサービス、ダイアログ応答、カーネルは代替物を用いた。CSS は仮想 DOM に試験側で読み込んだ。Playground のローダー、実際のブラウザー、テーマ、実カーネルは未検証。

1. No Kernel で開く、自動起動できず選択が必要、自動起動する、の3経路を用意した。固定あり・なしの2通りと、通常登録・既存タブへの後付け・設定値一致済み・チェックポイント応答遅延の4通りを組み合わせた。
2. 各条件で、無効、観測のみ、4条件成立後に `initialize()` を呼ぶ比較版を実行した。文書を閉じずに待った24条件では、3方式で起動要求の有無・要求先・選択要求が一致した。
3. 別途、チェックポイントの応答を保留し、タブと文書コンテキストを破棄してから応答を返した。固定の有無と設定値の事前一致の有無を組み合わせ、次の結果を得た。

| チェックポイント応答前に閉じた場合 | 無効 | 観測のみ | 先行呼び出し |
| --- | --- | --- | --- |
| 固定なし・設定未反映 | 0 | 0 | 0 |
| 固定なし・設定一致済み | 0 | 0 | 1 |
| 固定あり・設定未反映 | 0 | 0 | 1 |
| 固定あり・設定一致済み | 0 | 0 | 1 |

数値は模擬セッションの起動要求数。先行呼び出しでは閉鎖前に起動を要求し、本体の処理は閉鎖後に初期化を見送った。**プラグインからの先行呼び出しは採用しない。** 観測版は `sessionContext.ready` を待つ。Open With 相当は8件ともイタリック、自動起動は8件とも通常表示。選択待ち相当は8件とも `initializing` が続き通常表示となった。T01b の実機判定は保留する。

追加の模擬試験で、単なる接続断、Dead、再起動失敗、セッション消失、通常停止、名前・ID による起動と接続、起動失敗、2ビューへの反映、片方の閉鎖、停止・再登録を確認した。停止後は観測対象とパネルごとの登録数が0になり、既存クラスが残った。実機試験や Phase 1 の S01〜S03 の合格には数えない。

## 観測用プラグインの実機確認手順（修正版）

1. 専用環境に `poc/` を複製し、`diff -r` で照合する。まずプラグイン無効で使い捨て Notebook の T01a、T01b、T16 を記録する。
2. Playground で `poc/phase0/index.js` を開き、`plugin-playground:load-as-extension` を実行する。同じ場所に `probe.js` と `style.js` を置く。開発者コンソールで `[tab-status:phase0]` を絞り込む。実作業の Notebook は使わない。
3. 同じ条件で新しい検証用 Notebook を開く。起動要求、選択ダイアログ、`locked`、`matches`、`session.ready` の順序とラベルの実表示を照合する。`matches` は4条件の成立を示す観測値で、初期化を呼ぶ契機にはしない。
4. 既存タブ、新規タブ、2ビューを比較する。再ロード時に旧登録の `stopped` で `panels` と `connections` がともに0であることを確認する。停止のみと再ロードの両方で独自クラスと CSS の残留・重複を調べる。

## 2026-12-30　初版の実行記録

```sh
node --check poc/phase0/index.js
node --check poc/phase0/probe.js
sha256sum poc/phase0/*
```

オフライン試験ではローカルの試験用スクリプトを `node private/phase0/check.cjs` で実行した。このスクリプトは公開リポジトリに含まれない。配布物を参照する `LAB_STATIC` と一時的な jsdom の `NODE_PATH` を指定した。比較72件、閉鎖12件、状態遷移の一連の試験1件が終了コード0で完了した。比較版の余分な要求を検出する条件も含む。

```text
1def05e28eb57874951f115e57f3f811f0127849cb779f56f101cb1dec7f804d  poc/phase0/index.js
617b23dbe2d4cfc2ae0377f42cc466dcdddd00bfd1f8210fe9c2715590be3886  poc/phase0/probe.css
43add314224e210baf74b12a51c285bde6c74ce2d042f80337cc24cf8b9e53ab  poc/phase0/probe.js
```

## 2026-12-30　Phase 0 の事前確認（初回）

**初回確認時点**　公開 API と描画処理をソースで確認した。専用環境の構築は未完了。プラグインのロード、模擬試験、実機試験は未実施であり、受け入れ判定は保留。

### 対象と実行環境

| 項目 | 対象または確認結果 |
| --- | --- |
| OS | Ubuntu 20.04.6 LTS |
| Python / Node.js | 3.11.15 / 24.22.3 |
| JupyterLab / Plugin Playground | 4.7.0 / 1.0.0 を指定。両方を導入した検証環境は未作成 |
| Lumino | JupyterLab 4.7.0 の配布物の `staging/yarn.lock` と、ローカルの `@lumino/widgets` 2.11.0 ソースを照合 |
| ブラウザー、テーマ、Jupyter Server、jupyter_client、カーネル、試験コードのチェックサム | 未取得 |

### 導入の試行

`python3 --version`、`node --version` で実行環境を確認した。標準の保存先が読み取り専用のため、この試行だけ一時ディレクトリを HOME として、専用環境の作成手順を実行した。以下は主要なコマンド。

```sh
python3 -m venv "$work/venv"
"$work/venv/bin/python" -m pip install 'jupyterlab==4.7.0' 'jupyterlab-plugin-playground==1.0.0' ipykernel
python3 -m pip index versions -vv --retries 0 --timeout 5 jupyterlab-plugin-playground
python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0))'
```

- 仮想環境の作成に成功した。pip は配布物を取得できず終了コード1で停止した。PyPI への照会では名前解決の失敗を確認した。指定バージョンの有無や互換性はこの結果からは判断できない。
- 完了ファイルは作成されず、この一時環境は試行後に破棄した。既存環境には変更を加えていない。
- ローカル通信用のソケット作成も `Operation not permitted` となった。再試行には配布物を入手でき、検証用サーバーとブラウザー間のローカル通信が可能な環境を使う。

### ソースで確認した内容と実機での確認事項

| 対象 | ソース上の根拠 | 実機で確認すること |
| --- | --- | --- |
| 初期化 | [NotebookPanel](https://github.com/jupyterlab/jupyterlab/blob/v4.7.0/packages/notebook/src/panel.ts#L317-L339) がカーネル固定設定を反映する。[Context](https://github.com/jupyterlab/jupyterlab/blob/v4.7.0/packages/docregistry/src/context.ts#L592-L624) は名前・言語を反映して初期化を呼び、必要に応じて選択ダイアログを開く。[SessionContext](https://github.com/jupyterlab/jupyterlab/blob/v4.7.0/packages/apputils/src/sessioncontext.tsx#L843-L859) は初期化処理を共有する | 最初に T01a、T01b、T16 を固定あり・なしで比較する。有効化の前後で起動先・起動数・ダイアログが変わらないか、4条件の成立と通知後のマイクロタスクの順序を調べる |
| 状態判定 | [kernelDisplayStatus](https://github.com/jupyterlab/jupyterlab/blob/v4.7.0/packages/apputils/src/sessioncontext.tsx#L628-L663) には接続状態が反映される。`session?.kernel?.status` と `hasNoKernel` も照合する | 接続断のみでイタリックにならないこと、Dead から No Kernel に直接遷移する際に装飾が途切れないこと |
| Notebook 追跡 | [NotebookTracker](https://github.com/jupyterlab/jupyterlab/blob/v4.7.0/packages/notebook/src/tracker.ts) は [WidgetTracker](https://github.com/jupyterlab/jupyterlab/blob/v4.7.0/packages/apputils/src/widgettracker.ts) の `widgetAdded` と `forEach` を利用できる | 既存・新規パネルの登録、同じ Notebook の複数ビュー、片方を閉じた後の更新 |
| タブ描画 | Lumino 2.11.0 の `title.ts` 225〜230行と `tabbar.ts` 450、1463、2032〜2035行で、クラス変更の通知、再描画要求、タブのクラスへの追加を確認した。[JupyterLab のレンダラー](https://github.com/jupyterlab/jupyterlab/blob/v4.7.0/packages/ui-components/src/icon/widgets/tabbarsvg.ts#L52-L62) はラベルに `lm-TabBar-tabLabel` を使う。[シェル](https://github.com/jupyterlab/jupyterlab/blob/v4.7.0/packages/application/src/shell.ts#L1960-L1992) もタイトルのクラスを更新する | メイン領域のラベルだけに適用され、他のクラス、テーマ、アクティブ・未保存表示が保たれること |
| CSS の管理 | Playground 1.0.0 の [相対 import](https://github.com/jupyterlab/plugin-playground/blob/v1.0.0/src/resolver.ts#L540-L595) と[再ロード時のスタイル整理](https://github.com/jupyterlab/plugin-playground/blob/v1.0.0/src/index.ts#L2641-L2663) を確認した。[停止処理](https://github.com/jupyterlab/plugin-playground/blob/v1.0.0/src/index.ts#L2878-L2894) だけで CSS が消えるかは未確認 | 停止のみの場合と再ロードを分け、独自クラス、スタイル、接続の残留や重複を確認する |

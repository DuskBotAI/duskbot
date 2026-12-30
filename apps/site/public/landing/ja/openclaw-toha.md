---
title: "OpenClawとは？できること、料金とインストール方法"
description: "OpenClawで自分のPCに作業を任せる方法を紹介します。AIの利用料、Mac・Windows・Linuxへのインストール手順、LINEへの対応状況、権限の設定と削除方法まで解説します。"
url: https://dusk.bot/ja/openclaw-toha
---

# OpenClawとは？できることと安全な始め方

OpenClawは、自分のPCで動かし、普段のチャットから作業を頼めるAIアシスタントです。⁠ [1]本体は無料で、使うAIによっては料金がかかります。⁠ [2]⁠ [3]まずはデスクトップアプリでAIにログインし、外部のチャットアプリをつなぐ前に短い質問を送ってみましょう。⁠ [4]

執筆 [dusk bot](https://dusk.bot/about) · 更新日 2026年12月29日 · 出典の確認日 2026年12月29日

## OpenClawでできること

**毎週繰り返す作業は、実行する曜日と結果の届け先まで指定できます。**

たとえば、会議のメモをチャットに添付して、担当者と期限を表にまとめてもらいます。毎週の作業なら、メモの保存先へのアクセスを読み取り専用で許可し、金曜に未完了の項目をSlackに届けるよう設定しておくと便利です。⁠ [1]⁠ [5]

OpenClaw（オープンクロー）は、MITライセンスで公開されているオープンソースのソフトです。⁠ [6]⁠ [2]PCやサーバーで動く「Gateway」が、チャットアプリとAIをつなぎ、会話やツールを管理します。AIに専用のブラウザを用意することもできます。⁠ [2]⁠ [1]

たまに文章を直したり、質問に答えてもらったりするだけなら、OpenClawを入れる必要はありません。まずは[ChatGPTの無料版](https://dusk.bot/ja/chatgpt-muryo)や[Claudeの無料版](https://dusk.bot/ja/claude-muryo)で十分か試してみましょう。⁠ [7]⁠ [8]

## 本体は無料。AIの利用料はいくら？

**すでにAIの有料プランを契約しているなら、先にそのアカウントでログインできるか確認しましょう。**

OpenClaw自体に有料プランはありません。⁠ [2]日本語版の公式トップにはAPIキーが必要とありますが、英語版の入門ガイドでは、対応サービスへのログインや、Claude Code、Codex CLIのログイン情報の再利用も案内しています。⁠ [1]⁠ [9]

たとえば、自宅のPCで動かせばサーバー代はかからないので、有料契約がChatGPT Plusだけなら、[ChatGPTのプラン料金](https://dusk.bot/ja/chatgpt-ryokin)と合わせて月額3,000円です（2026年12月時点）。⁠ [10]⁠ [11]

APIキーで有料のモデルを使う場合は、利用量に応じた料金が別途かかります。⁠ [3]外部のAIサービスを契約せずに始めたい場合は、OllamaやLM Studioを使って自分のPCでモデルを動かす方法もあります。⁠ [9]⁠ [12]

## Mac・Windows・Linuxへのインストール

**公式の配布ページでPCに合うアプリを選べば、ターミナルを開かずに始められます。**

デスクトップ版の対応環境と配布形式は次のとおりです。⁠ [4]

| OS | 対応環境 | ダウンロード |
| --- | --- | --- |
| Mac | macOS 26.2以降 | Universal、Apple silicon、Intel |
| Windows | Windows 10（20H2以降）、Windows 11 | x64、ARM64 |
| Linux | x64 | AppImage、.deb |

Windowsでは「スタート」から「OpenClaw Companion」を開きます。「Install a local native gateway」に「Recommended」と表示されたら、その項目を選びます。WSLは不要です。選べないPCではWSL版を使えます。⁠ [13]

コマンドで入れる場合は、公式インストーラーが必要に応じてNode.jsも導入します。Mac、Linux、WSL2ではターミナルで次のコマンドを実行します。⁠ [1]Macでは初回に、Homebrewを入れるため管理者パスワードを求められることがあります。⁠ [4]

```
curl -fsSL https://openclaw.ai/install.sh | bash
```

WindowsのPowerShellではこちらを使います。⁠ [1]

```
iwr -useb https://openclaw.ai/install.ps1 | iex
```

## 初期設定から最初のチャットまで

**まずはPC上でAIから返事が届くところまで進めます。**

1. アプリを初めて開くと、初期設定が始まります。コマンドでのインストール後に設定を再開するには、`openclaw onboard`を実行します。⁠ [4]
2. 「クイックスタート」を選び、検出されたAIの接続先を確認します。別のサービスを使う場合は、提供元を選んでログインするか、APIキーを入力します。⁠ [1]⁠ [9]
3. 定期的に作業を任せるなら、バックグラウンドでの実行を許可します。ここで許可すれば、Gatewayを別途サービスとして登録する手間が省けます。⁠ [9]
4. ダッシュボードのチャットで短い質問を送ります。ブラウザで開き直すときは`openclaw dashboard`を実行します。⁠ [9]

## チャットをつなぐ前に確認したい権限

**誰が指示を送れるかと、AIがPC上で何を操作できるかを分けて確認します。**

通常のメインセッションでは、実行環境を隔離しない限り、ツールはPC上で直接動きます。権限によってはファイルの編集やコマンドの実行もできます。メモの要約だけなら、まずは読み取り専用にしましょう。⁠ [2]⁠ [5]

設定や認証情報は手元に保存されますが、入力した内容は設定したAIの提供元やチャットサービスにも送られます。⁠ [2]また、毎日の更新確認が標準で有効になっていて、バージョンや環境の情報が送られます。止めるには`update.checkOnStart: false`を設定します。⁠ [2]

多くのチャットサービスでは、初めてDMを送った相手にペアリングコードが届きます。ただし、ClickClackなど一部のワークスペース型チャンネルでは、メンバー全員が信頼されます。送信者を確認し、許可する場合だけ`openclaw pairing approve <channel> <code>`を実行します。`<channel>`と`<code>`は、実際のチャンネル名とコードに置き換えてください。⁠ [5]⁠ [2]

1つのGatewayを共有するのは、自分だけか、互いに信頼できる人同士に限りましょう。利用者同士を隔離する必要がある場合は、Gatewayと認証情報を分けてください。設定変更後は次のコマンドで安全性を点検します。⁠ [5]

```
openclaw security audit
```

## OpenClawをアンインストールする方法

**標準の選択のまま削除すると、設定や作業ファイルが残ります。**

残したいファイルを別の場所に移し、次のコマンドで削除対象を確認します。この段階では削除されません。⁠ [14]

```
openclaw uninstall --dry-run --all
```

公式ガイドでは、`openclaw uninstall`では消えない更新用のフォルダーを片付けるため、削除前に`openclaw doctor --fix`を実行するよう案内しています。⁠ [14]

サービス管理を使わずにGatewayを動かしている場合は、先に停止してから`openclaw uninstall`を実行します。最初に選択されているのはGatewayサービスだけです。設定などの保存データ、ワークスペース、アプリも消す場合は、それぞれ追加で選びます。標準のインストーラーで入れたコマンドが残っていれば、最後に`npm rm -g openclaw`で削除します。Macでは、Gatewayのログ（`~/Library/Logs/openclaw/gateway.log`）は削除されないため、不要なら自分で削除します。⁠ [14]

## よくある質問

### OpenClawはLINEで使えますか？

2026年12月29日時点で、日本語版の公式トップにある「チャンネルを接続」には、Discord、Telegram、WhatsApp、Slack、Signal、iMessage、Google Chat、Microsoft Teams、Feishu、Lark、Matrix、Mattermostが掲載されています。LINEの記載はなく、この一覧だけでは対応の有無を判断できません。⁠ [1]

### スマホだけでOpenClawを始められますか？

iPhone版とAndroid版は、起動済みのGatewayに接続して使うアプリです。先にPCかサーバーでGatewayを動かしておく必要があります。⁠ [4]

### ダッシュボードが開くのに返事が来ないときは？

再送する前にチャット履歴を確認してください。返事がなければ`openclaw models status`を実行し、チャットに表示されたAI提供元のエラーも確認します。Gatewayが起動途中なら、`openclaw gateway status --deep`で状態を調べられます。⁠ [9]

## 出典

1. [OpenClaw公式ドキュメント日本語版](https://docs.openclaw.ai/ja-JP)、確認日 2026年12月29日
2. [OpenClaw公式GitHubの機能説明とライセンス（英語）](https://github.com/openclaw/openclaw)、確認日 2026年12月29日
3. [OpenClawのAPI利用量と費用（英語）](https://docs.openclaw.ai/reference/api-usage-costs)、確認日 2026年12月29日
4. [OpenClaw公式ダウンロードとインストール手順（英語）](https://openclaw.ai/install)、確認日 2026年12月29日
5. [OpenClawのセキュリティとアクセス制御（英語）](https://docs.openclaw.ai/gateway/security)、確認日 2026年12月29日
6. [日本語版Wikipedia「OpenClaw」](https://ja.wikipedia.org/wiki/OpenClaw)、確認日 2026年12月29日
7. [ChatGPTの無料版と有料プランの比較（英語）](https://chatgpt.com/pricing/)、確認日 2026年12月29日
8. [Claudeの無料版と有料プランの比較（英語）](https://claude.com/pricing)、確認日 2026年12月29日
9. [OpenClaw公式の初期設定ガイド（英語）](https://docs.openclaw.ai/start/getting-started)、確認日 2026年12月29日
10. [ChatGPTの料金ページ（日本向け）](https://chatgpt.com/ja-JP/pricing/)、確認日 2026年12月29日
11. [OpenClawのAI提供元とサーバー費用に関する公式FAQ（英語）](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting)、確認日 2026年12月29日
12. [OpenClawが対応するAIサービスとローカルモデル（英語）](https://docs.openclaw.ai/concepts/model-providers)、確認日 2026年12月29日
13. [Windows Hubの導入方法と動作環境（英語）](https://docs.openclaw.ai/platforms/windows)、確認日 2026年12月29日
14. [OpenClaw公式アンインストール手順（英語）](https://docs.openclaw.ai/install/uninstall)、確認日 2026年12月29日

表示している料金は、出典のページから毎日自動で読み取っています。出典の料金が変わると、このページの表示も変わります。本文はAIが書き、別の2つのAIが日本語と事実関係を確認しました。間違いを見つけたら、hello@dusk.botまでお知らせください。

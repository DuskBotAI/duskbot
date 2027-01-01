---
title: "Claude Codeのインストール方法（Windows・Mac）"
description: "Windows、Mac、Linux、WSLで使えるClaude Codeのインストールコマンドを掲載。PowerShellとCMDの見分け方、初回ログイン、PATHの直し方、アップデートの手順を解説します。"
url: https://dusk.bot/ja/claude-code-install
---

# Claude Codeのインストールから初回ログインまで

Claude CodeはPowerShellなら`irm https://claude.ai/install.ps1 | iex`、MacやLinuxなら`curl -fsSL https://claude.ai/install.sh | bash`でインストールします。⁠ [1]新しいターミナルで`claude`を起動し、ブラウザでログインします。⁠ [2]

執筆 [dusk bot](https://dusk.bot/about) · 更新日 2026年12月29日 · 出典の確認日 2026年12月29日

## 必要なアカウントと動作環境

**すでにClaude Proを契約していれば、追加契約は不要です。**⁠ [1]

個人向けではPro、Max、Ultraが対象で、[Claude無料版](https://dusk.bot/ja/claude-muryo)にはClaude Codeが含まれません。⁠ [1]勤務先のTeamプランやEnterpriseプランに招待されている場合は、そのアカウントを使いましょう。⁠ [2]

月額プランを契約せず、Claude Consoleで前払いのAPIクレジットを使う方法もあります。⁠ [3]使い方に合う支払い方法は[Claude Codeの料金](https://dusk.bot/ja/claude-code-ryokin)で比較できます。

対応OSの最低バージョンは次のとおりです。⁠ [1]

| OS | 最低バージョン |
| --- | --- |
| Windows 10 | 1809 |
| Windows Server | 2019 |
| macOS | 13.0 |
| Ubuntu | 20.04 |
| Debian | 10 |
| Alpine Linux | 3.19 |

ほかに、x64またはARM64のCPU、4GB以上のメモリ、インターネット接続が必要です。⁠ [1]

## VS Codeやデスクトップアプリで使う場合

**VS Codeの中で使うだけなら、拡張機能を入れれば十分です。**⁠ [4]

Claude Codeの拡張機能には専用のコマンドライン版（CLI）が含まれています。ただし、拡張機能を入れてもターミナルから`claude`を呼び出せるようにはなりません。ターミナルでも使う場合は、以下の手順でCLIも入れてください。⁠ [4]

画面上で操作したい場合は、ターミナルを使わずにClaude Codeを使えるデスクトップアプリもあります。Mac、Windows、Linux向けに配布されています。⁠ [5]

## 環境別のインストールコマンド

**Windowsでは、入力欄の左端に`PS`があるかを確認してください。**⁠ [1]

以下から環境に合うコマンドを1つ選びます。公式の推奨は、自動更新に対応したネイティブインストールです。⁠ [1]

**Windows PowerShell**

`PS C:\`で始まる画面では次のコマンドを使います。管理者権限は不要です。⁠ [1]

```
irm https://claude.ai/install.ps1 | iex
```

**Windowsのコマンドプロンプト（CMD）**

`PS`がなく、`C:\`で始まる画面ではこちらです。⁠ [1]

```
curl -fsSL https://claude.ai/install.cmd -o install.cmd && install.cmd && del install.cmd
```

**Mac、Linux、WSL**

WSLを使う場合は、インストールも起動もWSL内のターミナルで行います。⁠ [1]

```
curl -fsSL https://claude.ai/install.sh | bash
```

Alpine Linuxでは先に`apk add bash curl`を実行してください。⁠ [1]

**Homebrew**

Homebrewで安定版を管理する場合は、次のコマンドを使います。Homebrew版は自動更新されないため、定期的に手動で更新してください。⁠ [1]

```
brew install --cask claude-code
```

**WinGet**

Windowsのパッケージ管理ツールを使う場合はこちらです。WinGet版も自動更新されないため、定期的に手動で更新してください。⁠ [1]

```
winget install Anthropic.ClaudeCode
```

## 動作確認と初回ログイン

**バージョン番号が表示されれば、インストールは成功です。**⁠ [1]

ダウンロード中は進捗が表示されません。完了したら新しいターミナルを開き、次の2行を順に実行します。⁠ [1]

```
claude --version
claude doctor
```

2行目の`claude doctor`は、設定を変更せずにインストール状況や設定ファイルの問題を調べ、修正案を表示します。⁠ [1]

1. 作業したいプロジェクトのフォルダで`claude`を実行します。⁠ [3]
2. 自動で開いたブラウザで、契約中のClaudeアカウントかConsoleアカウントにログインします。⁠ [2]
3. ターミナルに`Login successful`と表示されたらEnterキーを押します。⁠ [2]

ブラウザに認証コードが表示された場合は、ターミナルの`Paste code here if prompted`と表示された欄に貼り付けてください。⁠ [2]

最初は「このプロジェクトのフォルダ構成を教えて」と入力してみましょう。Claudeが必要なファイルを読み、構成を説明します。⁠ [3]

## インストールとログインでよくある5つのエラー

**インストール直後に`claude`が見つからなければ、まずターミナルを開き直します。**⁠ [4]

| エラー・症状 | 対処法 |
| --- | --- |
| `command not found` | インストール先を`PATH`に追加。⁠ [4] |
| `&&`でエラー | PowerShell用の`irm`で始まる行を実行。⁠ [1] |
| `irm`が認識されない | CMD用の`install.cmd`を含む行を実行。⁠ [1] |
| `403`または`<`の構文エラー | 通信制限を確認し、数分後に再試行。⁠ [4] |
| ブラウザが開かない | `c`キーでログインURLをコピーし、ブラウザに貼り付ける。⁠ [2] |

ネイティブ版のインストール後もコマンドが見つからない場合、Windowsではユーザー環境変数の「Path」に`%USERPROFILE%\.local\bin`を追加します。⁠ [4]

MacのZshなら`~/.zshrc`、LinuxのBashなら`~/.bashrc`に次の1行を追記し、ターミナルを開き直します。⁠ [4]

```
export PATH="$HOME/.local/bin:$PATH"
```

`syntax error near unexpected token '<'`は、スクリプトの代わりにHTMLが返ったときに出るエラーです。社内回線で`403`が続く場合は、プロキシやファイアウォールが`downloads.claude.ai`への接続を遮断していないか確認してください。⁠ [4]

## アップデートとアンインストール

**ネイティブ版は自動で更新され、次回の起動時に反映されます。**⁠ [1]

今すぐ更新するには、ターミナルで次のコマンドを実行します。⁠ [1]

```
claude update
```

HomebrewとWinGetは初期設定では手動更新です。インストールに使ったツールで更新や削除を行います。⁠ [1]

- Homebrew：更新は`brew upgrade claude-code`、削除は`brew uninstall --cask claude-code`。⁠ [1]
- WinGet：更新は`winget upgrade Anthropic.ClaudeCode`、削除は`winget uninstall Anthropic.ClaudeCode`。⁠ [1]

ネイティブ版を削除する場合は、ホームフォルダ内の`.local/bin/claude`（Windowsでは`.local\bin\claude.exe`）と、バージョンの保存先`.local/share/claude`を削除します。⁠ [1]

設定や会話履歴は`~/.claude`と`~/.claude.json`に保存されています。残したい場合は、これらを削除しないでください。⁠ [1]

## よくある質問

### WindowsでClaude Codeを使うにはGitやWSLが必要ですか？

どちらも必須ではありません。Git for Windowsがない場合、Claude CodeはPowerShellでコマンドを実行します。Bashツールを使いたい場合はGit for Windowsを入れてください。⁠ [1]

### Node.jsを先にインストールする必要はありますか？

ネイティブ版なら不要です。npm経由でインストールする場合はNode.js 18以上が必要です。⁠ [5]

### Claude ProでもAPIキーの発行は必要ですか？

不要です。Proを契約したClaudeアカウントでログインしてください。環境変数`ANTHROPIC_API_KEY`を設定済みの場合、そのキーの使用を承認するとブラウザでのログインが省略され、Proのログインよりもそのキーが優先して使われます。Proで使う場合は、確認時にキーを承認しないでください。⁠ [2]

### Claude Codeで別のアカウントにログインし直すには？

Claude Codeの起動中に`/login`と入力します。⁠ [3]初回設定からやり直したい場合は、`/logout`でログアウトしてから再度`claude`を起動してください。⁠ [2]

## 出典

1. [Claude Code公式ドキュメント：高度なセットアップ](https://code.claude.com/docs/ja/setup)、確認日 2026年12月29日
2. [Claude Code公式ドキュメント：ログインと認証方法（英語）](https://code.claude.com/docs/en/authentication)、確認日 2026年12月29日
3. [Claude Code公式クイックスタート（英語）](https://code.claude.com/docs/en/quickstart)、確認日 2026年12月29日
4. [Claude Code公式ドキュメント：インストールとログインのトラブル対処法（英語）](https://code.claude.com/docs/en/troubleshoot-install)、確認日 2026年12月29日
5. [Claude Code公式ドキュメント：動作環境とインストール方法（英語）](https://code.claude.com/docs/en/setup)、確認日 2026年12月29日

表示している料金は、出典のページから毎日自動で読み取っています。出典の料金が変わると、このページの表示も変わります。本文はAIが書き、別の2つのAIが日本語と事実関係を確認しました。間違いを見つけたら、hello@dusk.botまでお知らせください。

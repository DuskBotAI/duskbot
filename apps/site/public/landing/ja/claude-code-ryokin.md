---
title: "Claude Codeの料金とProの制限｜日本円で比較"
description: "Claude Codeの料金をPro、Max、Ultraで比較。Webの税込額を1ドル160円で換算し、日本のApp Storeの価格と並べました。Proの使用上限や、APIで別料金が発生しないようにする設定も解説します。"
url: https://dusk.bot/ja/claude-code-ryokin
---

# Claude Codeの料金は日本円でいくら？

Claude Codeを使える最安の個人プランはProです。無料版には含まれません。⁠ [1]2026年12月29日時点の月額は、日本のApp Storeで3,000円、Webで税込22ドルです。⁠ [2]⁠ [1]⁠ [3]Proを契約済みなら、APIキーは不要です。同じClaudeアカウントでログインしてください。⁠ [4]

執筆 [dusk bot](https://dusk.bot/about) · 更新日 2026年12月29日 · 出典の確認日 2026年12月29日

## WebとApp Storeの月額料金

**1ドル160円なら、月払いはProがApp Store、MaxとUltraがWebで割安です。**

Webの表示は米ドル建てです。税抜きの月額はProが20ドル、Maxが100ドル、Ultraが200ドルです。⁠ [1]日本では2026年4月1日から、Anthropicが消費税10%を加算しています。⁠ [3]

| プラン | Web税込 | 円換算例 | App Store |
| --- | --- | --- | --- |
| Pro | 22ドル | 3,520円 | 3,000円 |
| Max | 110ドル | 17,600円 | 20,000円 |
| Ultra | 220ドル | 35,200円 | 40,000円 |

表の価格は2026年12月29日時点のものです。円換算例はWebの税込額に160を掛けた金額です。日本のApp Storeは「アプリ内購入」欄の表示額をそのまま載せました。税の内訳は記載されていません。⁠ [2]Proには年払いもあり、Webは税込220ドル（1ドル160円で35,200円）、App Storeは35,000円です。MaxとUltraは月払いのみです。⁠ [1]⁠ [2]

欧州中央銀行（ECB）の2026年12月28日の参考レートから計算すると、1ドル約162.6円です。⁠ [5]実際の円換算はカード会社のレートで行われます。たとえばJCBは、換算日の基準レートに1.6%を加えたレートで換算します。⁠ [6]

## Claude Codeは無料で使える？

**エラーの原因をチャットで聞くだけなら、Proは不要です。**

[Claude無料版](https://dusk.bot/ja/claude-muryo)でもコードの実行やファイル作成ができます。⁠ [1]ターミナルやVS CodeでClaude Codeに修正を任せるなら、Proから始めましょう。⁠ [4]

[Claude Codeのインストール](https://dusk.bot/ja/claude-code-install)後にターミナルで`claude`を実行し、契約したアカウントでログインします。⁠ [7]Claude Consoleの従量課金から切り替える場合は、Claude Codeで`/login`を実行してください。⁠ [4]

## Proの制限とMax・Ultraに切り替える目安

**Proの5時間枠と週間枠は、チャットとClaude Codeで共通です。**

最初のメッセージを朝9時に送ると、5時間枠は14時にリセットされます。午前中にチャットで設計を詰めると、昼にターミナルで使える分も減ります。週間枠はアカウントごとに決まった曜日と時刻にリセットされます。⁠ [8]

「設定」→「使用量」を開くと、「現在のセッション」の残り時間と週間枠のリセット日時がわかります。⁠ [8]何回指示できるかは、モデルや会話の長さ、ファイルの大きさで変わります。⁠ [1]

- **Pro**：小さな修正が中心で、上限に達しても次のリセットまで待てる人向けです。⁠ [4]
- **Max**：大規模な改修で頻繁に上限に達する人向けです。5時間枠も週間枠もProの5倍です。⁠ [1]
- **Ultra**：Maxでも長時間の作業が途中で止まる人向けです。認証済みアカウントでは5時間制限がなく、週間枠はProの10倍です。⁠ [1]

## 月額プランとAPI料金の違い

**APIキーで認証すると、Proの残量があっても別料金です。**

Claude Console経由では標準のAPI料金がかかります。⁠ [4]金額はモデルとトークンの使用量で変わります。⁠ [9]

公式ヘルプでは、環境変数`ANTHROPIC_API_KEY`に設定したキーが優先されると説明しています。⁠ [4]認証ガイドによると、対話モードでは初回にキーを使うか聞かれ、選択が保存されます。`claude -p`では確認なしでキーが使われます。⁠ [7]

月額プランの範囲で使いたい場合は、BashやZshで次のように現在のシェルからキーの設定を外して起動します。⁠ [7]外れるのは今開いているシェルだけです。シェルの設定ファイルにキーを書いている場合、新しいターミナルでは再びキーが使われ、API料金がかかります。

```
unset ANTHROPIC_API_KEY
claude
```

起動後に`/status`で、どの認証方法が有効になっているか確認してください。⁠ [7]

## 追加課金を防ぐ設定

**使用量クレジットとAPIクレジットは別々に管理します。**

1. Claudeの「設定」→「使用量」で使用量クレジットをオフにします。オンだと上限に達してもクレジットを使って作業が続きます。⁠ [8]⁠ [4]
2. APIクレジットで続ける案内が出たら断り、リセットを待ちます。⁠ [4]
3. APIも使う人は、Claude Consoleの請求設定で自動リロードを確認します。残高が減ったときの自動購入を避けるならオフにします。⁠ [4]

## よくある質問

### iPhoneで契約したProはパソコンでも使えますか？

はい。パソコンのClaude Codeに同じClaudeアカウントでログインします。⁠ [4]iPhoneで購入した分の領収書はApp Storeで管理します。⁠ [10]

### 「Estimated cost」は追加の請求額ですか？

いいえ。Pro、Max、Ultraで`/usage`に表示される「Estimated cost」は、トークン数から計算した参考額です。⁠ [9]

### MaxやUltraの月間APIクレジットでClaude Codeを延長できますか？

できません。付属のAPIクレジットはClaude Platformでの開発用です。Claude Codeの利用や、上限に達した後の使用量クレジットには充てられません。⁠ [1]⁠ [4]

## 出典

1. [Anthropic：Claudeの料金プランと機能比較](https://claude.com/ja/pricing)、確認日 2026年12月29日
2. [日本のApp Store：Claudeのアプリ内購入価格](https://apps.apple.com/jp/app/claude-by-anthropic/id6473753684)、確認日 2026年12月29日
3. [Anthropic：日本の顧客向け消費税に関するお知らせ](https://support.claude.com/ja/articles/14051822)、確認日 2026年12月29日
4. [Anthropic：Pro、Max、UltraプランでのClaude Codeの利用と請求](https://support.claude.com/ja/articles/11145838)、確認日 2026年12月29日
5. [欧州中央銀行：2026年12月28日のユーロ外国為替参考レート（英語）](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html)、確認日 2026年12月29日
6. [JCB：海外でのカード利用と日本円への換算レート](https://www.jcb.co.jp/benefits/travel/service/attention-abroad.html)、確認日 2026年12月29日
7. [Claude Code公式ドキュメント：認証方法とAPIキーの優先順位](https://code.claude.com/docs/ja/authentication)、確認日 2026年12月29日
8. [Anthropic：使用量の上限とリセットの仕組み](https://support.claude.com/ja/articles/11647753)、確認日 2026年12月29日
9. [Claude Code公式ドキュメント：コスト管理と使用量の確認方法](https://code.claude.com/docs/ja/costs)、確認日 2026年12月29日
10. [Anthropic：有料プランの請求とアプリ内購入に関するよくある質問](https://support.claude.com/ja/articles/8325618)、確認日 2026年12月29日

表示している料金は、出典のページから毎日自動で読み取っています。出典の料金が変わると、このページの表示も変わります。本文はAIが書き、別の2つのAIが日本語と事実関係を確認しました。間違いを見つけたら、hello@dusk.botまでお知らせください。

---
title: "Unusual activity detected in ChatGPT? What to do"
description: "Tell a ChatGPT device error from an account security alert. Follow the fixes in order, sign out everywhere and find out how long restrictions last."
url: https://dusk.bot/guides/chatgpt-unusual-activity
---

# why does chatgpt say “unusual activity detected”?

**if chatgpt detects unusual activity from your device, turn off your vpn or proxy and try another trusted network.** [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/chatgpt-unusual-activity#how-made)

if a suspicious activity alert warns that someone may be using your account, change your password, log out of all devices and turn on multi-factor authentication. review any openai api keys you use. [5]

## is chatgpt flagging my connection or my account?

**look for what chatgpt says about your device or account.** the word “suspicious” alone can mislead you. openai lists “we detect suspicious activity” as a traffic error too. [1]

| what you see | what it means | where to start |
| --- | --- | --- |
| “unusual activity has been detected from your device. try again later” [1] [3] | chatgpt has stopped the request because the traffic looks unusual or automated | your connection, browser or app |
| a suspicious activity alert about your account [2] [5] | an unexpected sign-in, a settings change or more simultaneous logins than usual may have triggered it. some features may be limited | your password and signed-in devices |

## how do i fix unusual activity detected from my device?

**start with your connection and change one thing at a time.** a vpn or proxy can send your requests through an internet address that openai has flagged. [1]

1. temporarily turn off your personal vpn, proxy or private relay. [2] on a work device or managed network, ask your it team before changing those settings. [4]
2. compare wi-fi with mobile data on the same device. if only one connection fails, tell whoever manages that network. [3]
3. wait before trying again. don’t keep pressing retry. openai gives no fixed waiting time for this device error.
4. restart your browser or device. open a private browser window and sign in with your usual account. [1] [4]
5. turn off browser extensions that automate requests or change what loads in chatgpt. stop any automation tools running alongside it. [1] [2]

if the error disappears in a private window, try clearing your usual browser’s cookies and cache. [2] if chatgpt still won’t load, work through the [other chatgpt connection errors](https://dusk.bot/guides/chatgpt-not-working).

see also: [why chatgpt is slow](https://dusk.bot/guides/why-is-chatgpt-so-slow)

## what should i do about a suspicious activity alert on my account?

**change your password first. turning on multi-factor authentication leaves existing sessions open.** [5]

1. on the web, go to **Settings** → **Security and login** → **Password**. select **Change** or the hidden password and choose a strong password you use nowhere else. [6] [5]
2. open **Settings** → **Security and login** → **Active sessions**. under **Log out of all sessions**, select **Log out all** and confirm **Log out of all devices**. [7]
3. sign back in. open **Settings** → **Security and login** → **Multi-factor authentication (MFA)**. choose a method and finish setup. [8] the options depend on your device, country, plan and how you created your account. [8]
4. if you use the openai api, look at your keys and recent usage. if you suspect someone got into your account, delete your api keys. [5] replace the keys in any apps that use them. [9]

can’t sign in? open a private window, select **Log in**, enter your email and choose **Continue** → **Forgot password?**. follow the email instructions. [6]

if you signed up through google, microsoft or apple and never added an openai password, sign in with **Continue with Google**, **Continue with Microsoft** or **Continue with Apple**. [6] change your password with that provider if you think it may have been exposed. [6]

## what if the warning only appears in the chatgpt iphone app?

**open chatgpt in safari on the same iphone and sign in to the same account.** that gives you a useful comparison before you change anything else. [3]

if safari works, sign out of the app and back in. openai also recommends reinstalling the official app, disconnecting a personal vpn temporarily and updating both chatgpt and ios. [3]

still seeing the error? follow the link to apple’s app attest test in [openai’s iphone instructions](https://help.openai.com/en/articles/9247338-network-recommendations-for-chatgpt-errors-on-web-and-apps). [3]

- if safari shows an error, repeat the test on wi-fi and mobile data. note which connection fails. [3]
- if safari shows **OK** and the app still fails, use safari for now. openai asks paying subscribers to send support the exact error and the safari result. [3]

## how long does a chatgpt suspicious activity alert last?

**openai gives no fixed end time for a security restriction.** it can temporarily limit access to models or features after unusual sign-in activity. [10]

openai doesn’t say which models or features every alert affects. [2] secure your account, then see whether access returns. [10]

logging out of all sessions signs out your current session too. [7] other devices can take **up to 30 minutes** to be signed out. [5] that tells you when other logins should end, not when a model will return.

if a disabled model shows a usage limit or reset time, read that notice. [10] on plus, pro and business plans with shared usage, open **Settings** → **Usage** to see your [chatgpt and codex allowance](https://dusk.bot/ai-plans/chatgpt-limits) and reset times. [11]

if you still see the security banner, clear your browser’s cookies and cache. sign back in on one trusted device and network. [2]

see also: [chatgpt without login](https://dusk.bot/guides/chatgpt-without-login)

## how can i tell if someone else used my chatgpt account?

**look at past sign-ins as well as the devices still signed in.** an alert alone doesn’t prove someone got into your account. [2]

on the web, open **Settings** → **Security and login** → **Security history**. look for sign-ins, password changes or changes to your verification methods that you didn’t make. [5]

compare the time and device with what you were doing. locations can be approximate. [5]

**Active sessions** leaves out sessions that already ended. it also leaves out third-party app sessions, connected apps, **Sign in with ChatGPT** sessions used only for other services and codex command-line sessions. [7] keep that in mind if you use [other apps with your chatgpt account](https://dusk.bot/guides/apps-that-use-your-ai-subscription).

if you find activity you didn’t authorise, use [openai’s reporting form](https://openai.com/form/appeal/). [13] choose **Report fraudulent activity involving my account**. [12] [5] describe what happened and when. leave out passwords, verification codes and full api keys. [5]

## what should i send openai if the warning keeps coming back?

**send the exact warning and the results of your comparisons.** open the chat bubble at the bottom right of openai’s help centre. [14]

use this message and replace the brackets. remove any lines that don’t apply.

```
i’m getting this message in chatgpt: [exact wording]

it first appeared on [date, time and time zone].
my account email and plan are [email and plan].
i sign in with [sign-in method].
i’m using [device, operating system and browser or app version].

what i was doing when it appeared: [action]
on wi-fi: [result]
on mobile data: [result]
in a private browser window or safari: [result]
steps i’ve already taken: [steps]
what still fails: [feature or action]

can you help me find out why the warning persists?
```

remove private details from any screenshot before attaching it. [14] if support suggests a fix that fails, reply in the same conversation with the result. [14]

don’t install anything a warning page offers. don’t pay anyone to clear the warning. open the help centre yourself.

keep your sign-in codes private. [5]

## questions

### should i wait an hour before trying chatgpt again?

openai recommends waiting up to one hour for a separate sign-in warning, “we have detected suspicious login behavior”. repeated failed logins can trigger temporary restrictions. [4] openai gives no one-hour rule for the unusual activity error from your device. [3]

### why can’t i find active sessions in chatgpt?

look under **Settings** → **Security** if you don’t see **Security and login**. accounts linked to an organisation’s single sign-on don’t have **Active sessions**, even if you used another method to sign in today. [7]

### will reinstalling chatgpt remove an account restriction?

no. reinstalling the iphone or android app can help with app problems. it leaves account restrictions, workspace permissions and usage limits in place. [15]

### can sharing my chatgpt account trigger a suspicious activity alert?

yes. openai says account sharing can trigger an alert. it also flags unexpected sign-in locations and more simultaneous sessions than usual. [2] stop sharing your login and change any password you shared. [5]

## sources

1. [openai help on unusual activity and chatgpt error messages](https://help.openai.com/en/articles/7996703-troubleshooting-chatgpt-error-messages), checked 29 december 2026
2. [openai help on suspicious activity alerts](https://help.openai.com/en/articles/10471992-why-am-i-receiving-a-suspicious-activity-alert), checked 29 december 2026
3. [openai on network errors and unusual activity on iphone](https://help.openai.com/en/articles/9247338-network-recommendations-for-chatgpt-errors-on-web-and-apps), checked 29 december 2026
4. [openai help on sign-in errors and suspicious login behaviour](https://help.openai.com/en/articles/7426629-why-cant-i-log-in-to-chatgpt), checked 29 december 2026
5. [openai on securing your account and reviewing security history](https://help.openai.com/en/articles/8304786-keeping-your-openai-account-secure), checked 29 december 2026
6. [openai on changing or resetting your chatgpt password](https://help.openai.com/en/articles/4936828-resetting-or-changing-your-chatgpt-password), checked 29 december 2026
7. [openai on managing active sessions and signing out everywhere](https://help.openai.com/en/articles/20001257-managing-active-sessions-in-chatgpt), checked 29 december 2026
8. [openai on setting up multi-factor authentication](https://help.openai.com/en/articles/7967234-managing-multi-factor-authentication-mfa), checked 29 december 2026
9. [openai on unrecognised account activity and exposed api keys](https://help.openai.com/en/articles/8485685-im-seeing-unrecognized-activity-on-my-openai-account), checked 29 december 2026
10. [openai on temporary restrictions on models and features](https://help.openai.com/en/articles/10258669-troubleshooting-model-feature-access), checked 29 december 2026
11. [openai on shared chatgpt and codex usage limits](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits), checked 29 december 2026
12. [openai on reporting fraud or suspicious activity](https://help.openai.com/en/articles/7242626-how-can-i-report-fraud-or-suspicious-activity), checked 29 december 2026
13. [openai form for reporting unauthorised activity](https://openai.com/form/appeal/), checked 29 december 2026
14. [openai on contacting support and what to include](https://help.openai.com/en/articles/6614161-how-can-i-contact-support), checked 29 december 2026
15. [openai on troubleshooting the chatgpt mobile app](https://help.openai.com/en/articles/7910461-troubleshooting-the-chatgpt-mobile-app), checked 29 december 2026

## read next

- [**is chatgpt safe to use?** turning off training keeps your chats.](https://dusk.bot/guides/is-chatgpt-safe)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**chatgpt plus vs pro: is it worth $80 more a month?** see which limit you hit before upgrading.](https://dusk.bot/ai-plans/chatgpt-plus-vs-pro)
- [**claude pro vs chatgpt plus: which should i buy?** what counts against your coding allowance.](https://dusk.bot/ai-plans/claude-pro-vs-chatgpt-plus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.

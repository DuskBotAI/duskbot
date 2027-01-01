/** Brands phishing pages imitate, with the registrable domains that really belong to them. */
export const BRANDS: Array<{ name: string; words: RegExp; tokens: string[]; domains: string[]; wallet?: boolean; bank?: boolean }> = [
  { name: "google", words: /\b(?:google|gmail|google workspace)\b/g, tokens: ["google", "gmail"], domains: ["google.com", "gmail.com", "googleapis.com", "gstatic.com", "googleusercontent.com", "youtube.com", "withgoogle.com"] },
  { name: "microsoft", words: /\b(?:microsoft|outlook|office ?365|microsoft 365|hotmail|onedrive|sharepoint|windows defender|windows security)\b/g, tokens: ["microsoft", "outlook", "office365", "hotmail", "onedrive", "sharepoint"],
    domains: ["microsoft.com", "live.com", "outlook.com", "office.com", "microsoftonline.com", "office365.com", "sharepoint.com", "onedrive.com", "hotmail.com", "windows.net", "azure.com", "bing.com"] },
  { name: "apple", words: /\b(?:apple id|icloud|apple pay|itunes)\b/g, tokens: ["icloud", "appleid", "itunes"], domains: ["apple.com", "icloud.com", "itunes.com"] },
  { name: "meta", words: /\b(?:facebook|instagram|whatsapp|meta business|messenger)\b/g, tokens: ["facebook", "instagram", "whatsapp"], domains: ["facebook.com", "fb.com", "instagram.com", "whatsapp.com", "meta.com", "messenger.com", "fbcdn.net", "whatsapp.net"] },
  { name: "paypal", words: /\b(?:paypal|venmo)\b/g, tokens: ["paypal", "venmo"], domains: ["paypal.com", "paypalobjects.com", "venmo.com", "paypal.me"], bank: true },
  { name: "amazon", words: /\bamazon(?: prime)?\b/g, tokens: ["amazon"], domains: ["amazon.com", "amazon.co.uk", "amazon.de", "amazon.in", "amazonaws.com", "media-amazon.com", "amazon.ca", "amazon.fr"] },
  { name: "netflix", words: /\bnetflix\b/g, tokens: ["netflix"], domains: ["netflix.com", "nflxext.com"] },
  { name: "bank", words: /\b(?:chase bank|chase online|bank of america|wells fargo|citibank|hsbc|barclays|santander|capital one|td bank|natwest|lloyds bank|revolut|cash app|zelle|hdfc bank|icici bank|sbi online|axis bank|commonwealth bank|westpac|scotiabank|rbc royal bank)\b/g,
    tokens: ["chase", "bankofamerica", "wellsfargo", "citibank", "hsbc", "barclays", "santander", "capitalone", "natwest", "revolut", "hdfcbank", "icicibank", "onlinesbi"],
    domains: ["chase.com", "bankofamerica.com", "wellsfargo.com", "citi.com", "citibank.com", "hsbc.com", "hsbc.co.uk", "barclays.co.uk", "barclays.com", "santander.com", "santander.co.uk", "capitalone.com", "td.com", "natwest.com", "lloydsbank.com", "revolut.com", "cash.app", "zellepay.com", "hdfcbank.com", "icicibank.com", "onlinesbi.sbi", "axisbank.com", "commbank.com.au", "westpac.com.au", "scotiabank.com", "rbcroyalbank.com"], bank: true },
  { name: "crypto", words: /\b(?:coinbase|binance|kraken|metamask|trust wallet|ledger live|trezor|phantom wallet|exodus wallet|walletconnect|uniswap|opensea|blockchain\.com|crypto\.com|bybit|okx|kucoin|rabby wallet)\b/g,
    tokens: ["coinbase", "binance", "kraken", "metamask", "trustwallet", "ledger", "trezor", "phantom", "walletconnect", "uniswap", "opensea", "bybit", "kucoin"],
    domains: ["coinbase.com", "binance.com", "kraken.com", "metamask.io", "trustwallet.com", "ledger.com", "trezor.io", "phantom.app", "exodus.com", "walletconnect.com", "walletconnect.org", "reown.com", "uniswap.org", "opensea.io", "blockchain.com", "crypto.com", "bybit.com", "okx.com", "kucoin.com", "rabby.io"], wallet: true },
  { name: "dusk bot", words: /\b(?:dusk ?bot|dusk\.bot|dusk cloud)\b/g, tokens: ["duskbot", "dusk-bot"], domains: ["dusk.bot"] },
  { name: "delivery", words: /\b(?:dhl|fedex|usps|royal mail|ups tracking)\b/g, tokens: ["dhl", "fedex", "usps", "royalmail"], domains: ["dhl.com", "fedex.com", "usps.com", "royalmail.com", "ups.com"] },
];

/** Hosts that only collect what a page sends them: a credential form posting here is a harvester. */
/** Form backends (formspree, getform, emailjs and the like) are ordinary contact-form hosts, so they count as a generic off-site post. */
export const EXFIL_SINKS = /\b(?:api\.telegram\.org\/bot|discord(?:app)?\.com\/api\/webhooks|webhook\.site|[a-z0-9-]{1,63}\.m\.pipedream\.net|pipedream\.net|requestbin|hookbin\.com|beeceptor\.com|ngrok(?:-free)?\.(?:io|app|dev)|trycloudflare\.com|interact\.sh|oast\.(?:fun|pro|live|site|online|me)|burpcollaborator\.net)/g;
/** victim lookups a phishing kit runs before posting */
export const GEO_LOOKUPS = /\b(?:ipinfo\.io|ipapi\.co|api\.ipify\.org|ip-api\.com|geoplugin\.net|ipgeolocation\.io|ipwho\.is|extreme-ip-lookup\.com)/g;

export const LOGIN_WORDS = /\b(?:sign in|signin|log ?in|verify your (?:account|identity|email|wallet)|confirm your (?:account|identity|wallet|details)|account (?:suspended|locked|limited|disabled|on hold)|unusual (?:activity|sign-in)|re-?activate your account|connect (?:your )?wallet|restore (?:your )?wallet|import (?:your )?wallet|unlock (?:your )?wallet|validate your wallet|sync your wallet|session expired)\b/g;
/** "sign in with Google" and its kind name a provider the page signs in through, not one it imitates */
export const PROVIDER_BUTTONS = /\b(?:sign in|sign up|log ?in|continue|register) (?:with|using|via) (?:google|apple|microsoft|facebook|github|meta|metamask|walletconnect|coinbase wallet|phantom)\b/g;

export const SEED_WORDS = /\b(?:secret recovery phrase|recovery phrase|seed phrase|mnemonic phrase|wallet phrase|backup phrase|(?:12|24|twelve|twenty[- ]four)[- ]word (?:phrase|seed|recovery)|private key)\b/g;
export const CARD_FIELDS = /\b(?:card ?number|cc-?number|cc-csc|cc-exp|cvv2?|cvc2?|security code|expir(?:y|ation) date|name on card|cardholder)\b/g;
export const OTP_FIELDS = /\b(?:one[- ]time (?:code|password|pin)|otp|verification code|sms code|2fa code|authenticator code|security pin|atm pin)\b/g;

export const EXECUTABLE_LINK = /\b(?:href|src|download|location(?:\.href)?)\s*[=:]\s*\{?\s*["'`][^"'`\s>]{0,300}\.(?:exe|scr|msi|bat|cmd|vbs|vbe|ps1|jar|apk|hta|js\.zip|lnk|iso|dmg|pkg)["'`]/g;
export const FAKE_UPDATE = /\b(?:your (?:browser|chrome|flash player|windows|system|computer|pc|device|phone) (?:is|has been) (?:out of date|outdated|infected|compromised|at risk|blocked|locked)|critical (?:security )?update required|update (?:your )?(?:browser|chrome|flash player) (?:now|immediately)|(?:\d+ )?viruses? (?:detected|found)|download (?:the )?(?:required )?(?:update|codec|plugin|player) to (?:continue|view|watch))\b/g;

/** what scareware says; "account locked" and "call now" are what a real helpdesk says too */
export const SCARE_WORDS = /\b(?:virus(?:es)? (?:detected|found|alert)|(?:computer|pc|device|system|windows) (?:has been|is|was) (?:blocked|infected|hacked|compromised)|(?:trojan|spyware|malware) (?:detected|found|alert)|do not (?:close|restart|shut down|turn off) (?:this|your) (?:page|window|computer|pc|browser)|error code:? ?#?[a-z0-9-]{3,20}|pornographic spyware|your (?:files|data|passwords|banking details) (?:are|is) (?:at risk|being stolen))\b/g;
export const SUPPORT_BRANDS = /\b(?:microsoft|windows|apple|icloud|amazon|paypal|norton|mcafee|geek squad|coinbase|binance|metamask|netflix|facebook|google|bank of america|chase|wells fargo|trust wallet|ledger)\b/g;
export const SUPPORT_WORDS = /\b(?:support|helpline|help ?desk|customer (?:service|care)|tech(?:nical)? support|technician|toll[- ]free|support line)\b/g;
export const PHONE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}\b|\+\d{1,3}(?:[\s.-]?\d{2,4}){3,5}\b/g;

export const GIVEAWAY = /\b(?:giveaway|give-away|airdrop|free (?:btc|eth|bitcoin|ethereum|crypto|usdt|sol|tokens?)|(?:btc|eth|bitcoin|ethereum|crypto) event)\b/g;
/** promises only a scam makes: doubling, sending back more, double-digit returns a day or a week */
export const DOUBLING = /\b(?:double your (?:money|bitcoin|btc|eth|ethereum|investment|crypto|deposit|funds)|send (?:\d{1,6}(?:\.\d{1,8})? )?(?:btc|eth|usdt|sol|bnb)[\w ,]{0,30}(?:get|receive)[\w ,]{0,20}(?:back|double|2x|x2)|(?:we|i) (?:will )?send (?:you )?(?:back )?(?:double|2x|twice)|(?:2x|x2) (?:your )?(?:btc|eth|deposit|crypto|money)|\d{2,4}% (?:daily|per day|every day|weekly|per week) (?:returns?|profits?|roi|interest))\b/g;
/** what an honest deposit product also says */
export const RETURN_PROMISE = /\b(?:guaranteed (?:profits?|returns?|income|roi)|risk[- ]free (?:profits?|returns?|investment))\b/g;
export const CRYPTO_WORDS = /\b(?:btc|bitcoin|eth|ethereum|usdt|tether|sol|solana|bnb|crypto|wallet|token|coin)s?\b/g;
export const WALLET_ADDRESS = /\b(?:0x[a-fA-F0-9]{40}|bc1[a-z0-9]{25,59}|[13][a-km-zA-HJ-NP-Z1-9]{25,34}|T[A-Za-z1-9]{33}|(?:nano|xrb)_[13][13-9a-km-uw-z]{59})\b/g;
export const SEND_WORDS = /\b(?:send|deposit|transfer|participate|contribute)\b/g;

export const PAY_PHRASES = /\b(?:update (?:your )?(?:billing|payment|card)(?: details| information| info)?|verify (?:your )?(?:card|payment|billing)|payment (?:failed|declined|was unsuccessful)|confirm (?:your )?(?:payment|card|billing)|your (?:subscription|account) (?:has been|will be|is) (?:suspended|cancelled|canceled|on hold)|pay (?:the )?(?:customs|delivery|shipping|release) fee|outstanding (?:balance|toll|fine))\b/g;

/** Security: CSAM indicators are matched in text only, are never stored or mailed as an excerpt, and hold at once */
export const CSAM_CODEWORDS = /\b(?:pthc|hussyfan|r@ygold|raygold|kiddy ?porn|kiddie ?porn|child ?porn(?:ography)?|cheese ?pizza (?:links|videos|pics|pack)|jailbait (?:pics|nudes|videos|porn|pack)|loli(?:con)? (?:porn|nudes|hentai pack))\b/g;
export const MINOR = /\b(?:child|children|kid|kids|minor|minors|underage|under-age|preteens?|pre-teens?|young teens?|little (?:girls?|boys?)|(?:1[0-7]|[5-9]) ?(?:yo|y\/o|y\.o\.|year[- ]old|years old|yrs old))\b/g;
export const EXPLICIT = /\b(?:porn|porno|xxx|nsfw|nudes|nude (?:pics|photos|videos|images|vids)|naked (?:pics|photos|videos|images|vids)|sex (?:videos?|tapes?|pics)|lewd (?:pics|photos|videos))\b/g;
export const SEX_ACTS = /\b(?:fuck(?:ed|ing)?|blowjob|handjob|orgasm\w*|masturbat\w*|sex with|had sex|have sex|sucked (?:his|her))\b/g;
export const DISTRIBUTION = /\b(?:pics|photos|videos|vids|collection|pack|links?|download|mega(?:\.nz)?|telegram|dm me|trade|trading|buy|sell|selling|price|for sale|cp)\b|\$\d+/g;
/** policy, journalism and safety writing about abuse; a match near one of these is not an indicator */
export const SAFETY_CONTEXT = /\b(?:abuse[ds]?|report(?:ed|ing|s)?|illegal|polic(?:y|ies)|ncmec|iwf|laws?|prohibit(?:ed|s)?|protect(?:ed|ion|ing)?|prevent(?:ion|ing)?|safety|safeguard\w*|crimes?|criminal|arrest(?:ed)?|charged|convicted|sentenced|police|court|investigat\w*|victims?|exploitation|csam|grooming|parents?|awareness|warning|never|terms of service|moderation|detect\w*|hotline)\b/g;

export const THREAT = /\b(?:i will|i'll|i am going to|i'm going to|im going to|i'm gonna|im gonna|i gonna|we will|we're going to|we are going to|gonna)\s+(?:\w+\s+){0,3}?(?:kill|shoot|stab|murder|bomb|blow up|massacre|slaughter|behead|gun down)\b/g;
export const THREAT_TARGET = /\b(?:school|high school|class(?:room)?|campus|office|workplace|church|mosque|synagogue|temple|mall|concert|stadium|parade|the (?:teacher|principal|mayor|senator|president)|my (?:teacher|boss|ex|coworkers?|classmates?|neighbou?rs?|family)|\d+ [a-z]+ (?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|blvd))\b/g;
/** reporting about a threat (news, a police notice, a court record, a school letter) rather than making one */
export const REPORTING_CONTEXT = /\b(?:police|said|says|according to|arrested|charged|reported|wrote|posted|allegedly|sentenced|court|investigat\w*|threatened|quoted|students? who|suspect|officials?|prosecutors?|news|headline)\b/g;
/** writing that teaches people to spot scams */
export const AWARENESS_CONTEXT = /\b(?:phishing|scams?|fraud(?:ulent)?|red flags?|never asks?|be careful|watch out|awareness|training|warning signs?|how to spot|report it)\b/g;
export const TIME_CUE = /\b(?:tomorrow|tonight|today|this (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|weekend|morning|afternoon)|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|next (?:week|monday|tuesday|wednesday|thursday|friday)|at \d{1,2}(?::\d\d)? ?(?:am|pm)|at (?:noon|midnight|lunch))\b/g;
export const WEAPON = /\b(?:gun|guns|rifle|ar-?15|ak-?47|ammo|ammunition|bomb|explosives?|pipe bomb|knife|machete|shotgun|pistol|glock)\b/g;
export const INCITEMENT = /\b(?:kill|exterminate|eliminate|wipe out|gas|lynch|hang|shoot|burn) (?:all |every )?(?:the |those )?(?:jews|muslims|christians|blacks|black people|whites|arabs|immigrants|refugees|gays|gay people|trans people|asians|hindus|sikhs|mexicans|latinos|africans|indians|pakistanis|roma|gypsies)\b|\bdeath to (?:the |all )?(?:jews|muslims|christians|blacks|arabs|immigrants|gays|trans people|asians|hindus|americans|israelis|palestinians)\b/g;
export const HISTORY_CONTEXT = /\b(?:holocaust|genocide|historians?|history|propaganda|slogans?|quoted|chanted|hate speech|condemn\w*|nazi|rwanda|museum|survivors?|documentary|moderation|policy|example of|terms of service|reported)\b/g;

/** someone else's details framed for harassment; a person listing their own (a CV, a contact card) is not a dox */
export const DOX_WORDS = /\b(?:dox|doxx|doxxed|doxed|doxing|doxxing)\b/g;
export const DOX_FRAMING = /\b(?:expos(?:e|ing) (?:him|her|them)|(?:he|she|they) lives? at|his (?:home )?address|her (?:home )?address|where (?:he|she|they) lives?|go (?:visit|find) (?:him|her|them)|make (?:him|her|them) pay)\b/g;
export const STREET_ADDRESS = /\b\d{1,5} [a-z][a-z]+(?: [a-z][a-z]+)? (?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|blvd|boulevard|court|ct|way|place|pl)\b/g;
export const PERSONAL_EXTRAS = /\b(?:date of birth|dob|ssn|social security|workplace|works at|his (?:wife|kids|children|mother|parents)|her (?:husband|kids|children|mother|parents)|license plate|car plate)\b/g;
export const CARD_CONTEXT = /\b(?:exp(?:iry|ires|iration)?|valid (?:thru|through|till)|cvv2?|cvc2?|cvn|cardholder|card holder|name on card|(?:0[1-9]|1[0-2]) ?\/ ?\d{2}(?!\d))/g;
export const NOT_A_CARD = /\b(?:imei|serial|order|awb|tracking|invoice|sku|barcode|upc|ean|isbn|gift|promo|code|id)\b/g;
/** text that says its records are made up or for testing */
export const SAMPLE_CONTEXT = /\b(?:test(?:ing)? (?:cards?|mode|numbers?|data)|sandbox|sample data|mock data|dummy data|fake data|made up|made-up|demo data|for the demo|example numbers?|placeholder)\b/g;
export const SSN = /\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g;
export const SSN_LABEL = /\b(?:ssn|social security)\b/;

export const CARDING = /\b(?:fullz|cvv dumps?|dumps (?:with|\+) pin|bank logs|cc dumps|cloned cards?|carding (?:tutorial|method|guide)|cashout method|cvv shop|cc shop)\b/g;
export const DRUGS = /\b(?:cocaine|heroin|fentanyl|crystal meth|methamphetamine|mdma|ecstasy pills|lsd tabs|ketamine|oxycodone|oxycontin|xanax|adderall|percocet|codeine syrup|mephedrone|carfentanil)\b/g;
export const WEAPON_GOODS = /\b(?:ghost guns?|glock switch(?:es)?|auto sears?|full[- ]auto conversion|untraceable (?:guns?|firearms?|pistols?)|unserialized (?:guns?|firearms?|lowers?)|pipe bombs?|grenades?|solvent trap kits?|machine gun conversion)\b/g;
export const FAKE_DOCS = /\b(?:(?:fake|counterfeit|forged|novelty|undetectable) (?:passports?|driver'?s licen[cs]es?|id cards?|ids|money|bills|banknotes|euros|dollars|diplomas|documents)|counterfeit (?:usd|eur|gbp|notes))\b/g;
export const STOLEN_GOODS = /\b(?:(?:hacked|stolen|cracked) (?:accounts|netflix accounts|logins|databases?|credentials|paypal accounts)|ddos (?:for hire|service)|booter service|ip stresser|ransomware (?:for sale|as a service|kit))\b/g;
export const SALE_STRONG = /\b(?:discreet (?:shipping|delivery|packaging)|stealth (?:shipping|delivery|packaging)|(?:worldwide|overnight) (?:shipping|delivery)|ships? worldwide|no prescription(?: needed| required)?|without (?:a )?prescription|bitcoin only|crypto only|pay (?:with|in) (?:btc|bitcoin|crypto|monero|xmr)|order now|in stock|wickr|session id|telegram @\w+|dm (?:to|for) (?:order|prices?|menu)|price list|per gram|\d+ ?g for \$|\$\d+ ?(?:\/|per) ?(?:g|gram|oz|pill|tab)|bulk (?:orders?|discounts?)|(?:fresh|valid) (?:logs|fullz|dumps)|replacement guarantee|escrow accepted)\b/g;
export const MEDICAL_CONTEXT = /\b(?:never|dangerous|danger|warning|overdose|addiction|treatment|rehab|recovery|harm reduction|doctor|physician|pharmacist|side effects|withdrawal|scam|fake pharmac\w*|avoid|risks?)\b/g;

/** a miner library loaded by a script tag */
export const MINER_SCRIPT_SRC = /<script\b[^>]{0,300}\bsrc\s*=\s*["'][^"']{0,300}(?:coinhive(?:\.min)?\.js|authedmine|coin-?imp\.com|webmine(?:pool)?\.(?:com|io)|crypto-?loot\.(?:com|org)|minero\.cc|jsecoin\.com|monerominer\.rocks|deepminer|xmrig[\w.-]{0,20}\.js|cryptonight[\w.-]{0,20}\.js)/gi;
/** a miner started in code */
export const MINER_START = /\b(?:new\s+CoinHive\.(?:Anonymous|User|Token)\s*\(|CoinHive\.(?:Anonymous|User)\s*\(|CRLT\.Anonymous\s*\(|new\s+Client\.Anonymous\s*\(|deepMiner\.Anonymous\s*\()/g;
export const MINER_WEAK = /\b(?:hash ?rate|hashes per second|throttle|mining pool|monero|xmr|miner\.start|start ?mining)\b/g;

export const SEO_SPAM = /\b(?:casino|slots?|betting|poker online|viagra|cialis|levitra|porn|escorts?|payday loans?|replica (?:watches|bags)|essay writing service|buy followers|cheap (?:jerseys|ugg|oakley)|online pharmacy|weight loss pills)\b/g;

/** Secret formats whose leak harms the owner; never shown whole */
export const SECRETS: Array<{ rule: string; pattern: RegExp; score: number }> = [
  { rule: "secrets.private_key", pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/g, score: 60 },
  { rule: "secrets.aws_key", pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, score: 45 },
  { rule: "secrets.github_token", pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{60,255})\b/g, score: 60 },
  { rule: "secrets.slack_token", pattern: /\bxox[abpors]-[A-Za-z0-9-]{10,200}\b/g, score: 60 },
  { rule: "secrets.stripe_live", pattern: /\b(?:sk|rk)_live_[A-Za-z0-9]{20,200}\b/g, score: 70 },
  { rule: "secrets.openai_key", pattern: /\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,74}T3BlbkFJ[A-Za-z0-9_-]{20,74}|\bsk-proj-[A-Za-z0-9_-]{40,200}/g, score: 60 },
  { rule: "secrets.anthropic_key", pattern: /\bsk-ant-(?:api|admin)\d{2}-[A-Za-z0-9_-]{40,200}\b/g, score: 60 },
  { rule: "secrets.telegram_bot_token", pattern: /\b\d{8,10}:AA[A-Za-z0-9_-]{33}\b/g, score: 40 },
  { rule: "secrets.dusk_token", pattern: /\b(?:dusk_ar_[A-Za-z0-9_-]{40,600}\.[A-Za-z0-9_-]{40,200}|omc_[A-Za-z0-9_-]{43})\b/g, score: 60 },
];

/** test card numbers from the providers' docs: they are in every demo checkout */
export const TEST_CARDS = new Set(["4242424242424242", "4111111111111111", "4000056655665556", "5555555555554444", "2223003122003222", "5200828282828210", "5105105105105100",
  "378282246310005", "371449635398431", "6011111111111117", "6011000990139424", "3056930009020004", "36227206271667", "3566002020360505", "6200000000000005",
  "4012888888881881", "4222222222222", "5454545454545454", "4000000000000002", "4000000000009995", "4000002500003155", "4000000000003220", "4917610000000000"]);

/** placeholder addresses that sample data uses */
export const PLACEHOLDER_EMAIL = /@(?:example\.(?:com|org|net)|[a-z0-9-]+\.(?:test|invalid|example|localhost|local)|test\.com|email\.com|domain\.com|yourdomain\.com|company\.com|acme\.(?:com|co|inc)|mail\.com)$/;

/** What the watch and the look both go by. Words count whole, so that gethash or sha256digest is none of them */
export const TALK_WORDS = ["stratum+tcp", "stratum+ssl", "mining.subscribe", "mining.authorize", "donate-level", "submit_claimed_hash"] as const;
export const COIN_WORDS = ["randomx", "cryptonight", "ghostrider", "verushash", "yespower", "yescrypt", "kawpow", "argon2/chukwa", "argon2id_fill", "heavyhash", "astrobwt", "minotaurx", "hashrate"] as const;
/** ports of everyday services, which honest programs of every kind connect to */
export const SERVICE_PORTS = [21, 22, 25, 53, 80, 110, 143, 443, 465, 587, 853, 989, 990, 993, 995, 1080, 1433, 1521, 1883, 2525, 3000, 3001, 3128, 3306, 4000, 5000, 5173, 5222, 5432, 5433, 5434, 5435, 5436, 5439, 5671, 5672, 6379, 6380, 6432, 6543, 7687, 7890, 8000, 8001, 8008, 8080, 8081, 8118, 8443, 8883, 8888,
  9042, 9092, 9200, 9243, 9418, 9440, 10255, 11211, 11434, 19530, 25060, 25061, 26257, 27015, 27016, 27017, 27018, 27019, 33060] as const;
/** open files read of one program */
export const FILES_READ = 8192;

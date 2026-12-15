use std::time::{SystemTime, UNIX_EPOCH};

use anyhow::{bail, ensure, Context, Result};
use hmac::{Hmac, Mac};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "UPPERCASE")]
pub enum Algorithm {
    #[default]
    Sha1,
    Sha256,
    Sha512,
}

impl Algorithm {
    fn name(self) -> &'static str {
        match self {
            Algorithm::Sha1 => "SHA1",
            Algorithm::Sha256 => "SHA256",
            Algorithm::Sha512 => "SHA512",
        }
    }
}

/// What a saved one-time-code secret produces, without the secret itself.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct TotpInfo {
    pub issuer: String,
    pub account: String,
    pub algorithm: Algorithm,
    pub digits: u32,
    pub period: u64,
}

/// An RFC 6238 time-based one-time-password secret.
#[derive(Clone, PartialEq, Eq)]
pub struct Totp {
    secret: Vec<u8>,
    pub algorithm: Algorithm,
    pub digits: u32,
    pub period: u64,
    pub issuer: String,
    pub account: String,
}

impl std::fmt::Debug for Totp {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Totp")
            .field("algorithm", &self.algorithm)
            .field("digits", &self.digits)
            .field("period", &self.period)
            .field("issuer", &self.issuer)
            .field("account", &self.account)
            .finish_non_exhaustive()
    }
}

const MIN_SECRET_BYTES: usize = 10;
const MAX_SECRET_BYTES: usize = 128;

impl Totp {
    pub fn new(secret: Vec<u8>, algorithm: Algorithm, digits: u32, period: u64) -> Result<Self> {
        ensure!((6..=8).contains(&digits), "A one-time code has 6 to 8 digits.");
        ensure!((1..=300).contains(&period), "The code period must be 1 to 300 seconds.");
        ensure!(
            (MIN_SECRET_BYTES..=MAX_SECRET_BYTES).contains(&secret.len()),
            "This one-time-code secret is too short or too long."
        );
        Ok(Self { secret, algorithm, digits, period, issuer: String::new(), account: String::new() })
    }

    /// Reads an `otpauth://totp/...` URI or a bare base32 secret (spaces and dashes ignored).
    pub fn parse(input: &str) -> Result<Self> {
        let input = input.trim();
        if input.len() >= 10 && input[..10].eq_ignore_ascii_case("otpauth://") {
            return Self::parse_uri(input);
        }
        Self::new(base32_decode(input)?, Algorithm::Sha1, 6, 30)
    }

    fn parse_uri(input: &str) -> Result<Self> {
        let uri = url::Url::parse(input).context("This otpauth link is not valid.")?;
        match uri.host_str().map(str::to_ascii_lowercase).as_deref() {
            Some("totp") => {}
            Some("hotp") => bail!("Counter-based (HOTP) codes are not supported; use a time-based (TOTP) code."),
            _ => bail!("This otpauth link is not a TOTP code."),
        }
        let label = percent_decode(uri.path().trim_start_matches('/')).context("This otpauth link has an invalid label.")?;
        let (label_issuer, account) = match label.split_once(':') {
            Some((issuer, account)) => (issuer.trim().to_owned(), account.trim().to_owned()),
            None => (String::new(), label.trim().to_owned()),
        };
        let (mut secret, mut algorithm, mut digits, mut period, mut issuer) = (None, Algorithm::Sha1, 6, 30, None);
        for (key, value) in uri.query_pairs() {
            match key.to_ascii_lowercase().as_str() {
                "secret" => secret = Some(base32_decode(&value)?),
                "algorithm" => {
                    algorithm = match value.to_ascii_uppercase().replace('-', "").as_str() {
                        "SHA1" => Algorithm::Sha1,
                        "SHA256" => Algorithm::Sha256,
                        "SHA512" => Algorithm::Sha512,
                        other => bail!("The code algorithm {other} is not supported."),
                    }
                }
                "digits" => digits = value.parse().context("The otpauth digits are not a number.")?,
                "period" => period = value.parse().context("The otpauth period is not a number.")?,
                "issuer" => issuer = Some(value.trim().to_owned()),
                _ => {}
            }
        }
        let mut totp = Self::new(secret.context("This otpauth link has no secret.")?, algorithm, digits, period)?;
        totp.issuer = issuer.filter(|issuer| !issuer.is_empty()).unwrap_or(label_issuer);
        totp.account = account;
        Ok(totp)
    }

    /// The canonical `otpauth://` form, which keeps every parameter.
    pub fn to_uri(&self) -> String {
        let label = match (self.issuer.is_empty(), self.account.is_empty()) {
            (true, _) => self.account.clone(),
            (false, true) => self.issuer.clone(),
            (false, false) => format!("{}:{}", self.issuer, self.account),
        };
        let mut query = url::form_urlencoded::Serializer::new(String::new());
        query.append_pair("secret", &base32_encode(&self.secret));
        if !self.issuer.is_empty() {
            query.append_pair("issuer", &self.issuer);
        }
        query
            .append_pair("algorithm", self.algorithm.name())
            .append_pair("digits", &self.digits.to_string())
            .append_pair("period", &self.period.to_string());
        format!("otpauth://totp/{}?{}", percent_encode(&label), query.finish())
    }

    pub fn info(&self) -> TotpInfo {
        TotpInfo {
            issuer: self.issuer.clone(),
            account: self.account.clone(),
            algorithm: self.algorithm,
            digits: self.digits,
            period: self.period,
        }
    }

    /// The code for the Unix time `seconds`.
    pub fn code_at(&self, seconds: u64) -> String {
        let counter = (seconds / self.period).to_be_bytes();
        let digest = match self.algorithm {
            Algorithm::Sha1 => mac::<Hmac<sha1::Sha1>>(&self.secret, &counter),
            Algorithm::Sha256 => mac::<Hmac<sha2::Sha256>>(&self.secret, &counter),
            Algorithm::Sha512 => mac::<Hmac<sha2::Sha512>>(&self.secret, &counter),
        };
        let offset = usize::from(digest[digest.len() - 1] & 0x0f);
        let binary = u32::from_be_bytes([digest[offset] & 0x7f, digest[offset + 1], digest[offset + 2], digest[offset + 3]]);
        let code = binary % 10u32.pow(self.digits);
        format!("{code:0width$}", width = self.digits as usize)
    }

    /// The current code and the whole seconds it stays valid.
    pub fn code_now(&self) -> (String, u64) {
        let now = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or_default();
        (self.code_at(now), self.period - now % self.period)
    }
}

fn mac<M: Mac + hmac::digest::KeyInit>(key: &[u8], message: &[u8]) -> Vec<u8> {
    let mut mac = <M as Mac>::new_from_slice(key).expect("HMAC accepts keys of any length");
    mac.update(message);
    mac.finalize().into_bytes().to_vec()
}

const BASE32: &[u8; 32] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/// RFC 4648 base32, case-insensitive, ignoring spaces, dashes and `=` padding.
pub fn base32_decode(text: &str) -> Result<Vec<u8>> {
    let mut bytes = Vec::with_capacity(text.len() * 5 / 8);
    let (mut buffer, mut bits) = (0u32, 0u32);
    for c in text.chars().filter(|c| !matches!(c, ' ' | '-' | '=' | '\t')) {
        let value = BASE32
            .iter()
            .position(|&b| char::from(b) == c.to_ascii_uppercase())
            .context("The secret is not valid base32 (letters A-Z and digits 2-7).")?;
        buffer = (buffer << 5) | value as u32;
        bits += 5;
        if bits >= 8 {
            bits -= 8;
            bytes.push((buffer >> bits) as u8);
            buffer &= (1 << bits) - 1;
        }
    }
    Ok(bytes)
}

pub fn base32_encode(bytes: &[u8]) -> String {
    let mut text = String::with_capacity(bytes.len().div_ceil(5) * 8);
    let (mut buffer, mut bits) = (0u32, 0u32);
    for &byte in bytes {
        buffer = (buffer << 8) | u32::from(byte);
        bits += 8;
        while bits >= 5 {
            bits -= 5;
            text.push(char::from(BASE32[((buffer >> bits) & 31) as usize]));
        }
        buffer &= (1 << bits) - 1;
    }
    if bits > 0 {
        text.push(char::from(BASE32[((buffer << (5 - bits)) & 31) as usize]));
    }
    text
}

fn percent_decode(text: &str) -> Option<String> {
    let bytes = text.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            let hex = text.get(i + 1..i + 3)?;
            out.push(u8::from_str_radix(hex, 16).ok()?);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

fn percent_encode(text: &str) -> String {
    text.bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' | b'@' | b':' => char::from(b).to_string(),
            _ => format!("%{b:02X}"),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const SEED20: &[u8] = b"12345678901234567890";
    const SEED32: &[u8] = b"12345678901234567890123456789012";
    const SEED64: &[u8] = b"1234567890123456789012345678901234567890123456789012345678901234";

    #[test]
    fn rfc_6238_test_vectors() {
        let vectors: [(u64, &str, &str, &str); 6] = [
            (59, "94287082", "46119246", "90693936"),
            (1111111109, "07081804", "68084774", "25091201"),
            (1111111111, "14050471", "67062674", "99943326"),
            (1234567890, "89005924", "91819424", "93441116"),
            (2000000000, "69279037", "90698825", "38618901"),
            (20000000000, "65353130", "77737706", "47863826"),
        ];
        let sha1 = Totp::new(SEED20.to_vec(), Algorithm::Sha1, 8, 30).unwrap();
        let sha256 = Totp::new(SEED32.to_vec(), Algorithm::Sha256, 8, 30).unwrap();
        let sha512 = Totp::new(SEED64.to_vec(), Algorithm::Sha512, 8, 30).unwrap();
        for (time, one, two, five) in vectors {
            assert_eq!(sha1.code_at(time), one, "SHA1 at {time}");
            assert_eq!(sha256.code_at(time), two, "SHA256 at {time}");
            assert_eq!(sha512.code_at(time), five, "SHA512 at {time}");
        }
        let six = Totp::new(SEED20.to_vec(), Algorithm::Sha1, 6, 30).unwrap();
        assert_eq!(six.code_at(59), "287082");
    }

    #[test]
    fn base32_round_trips_and_tolerates_formatting() {
        assert_eq!(base32_encode(b"foobar"), "MZXW6YTBOI");
        assert_eq!(base32_decode("mzxw 6ytb-oi======").unwrap(), b"foobar");
        assert_eq!(base32_decode(&base32_encode(SEED20)).unwrap(), SEED20);
        assert_eq!(base32_encode(SEED20), "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
        assert!(base32_decode("ABC1").is_err());
    }

    #[test]
    fn otpauth_uris_carry_issuer_algorithm_digits_and_period() {
        let totp = Totp::parse(
            "otpauth://totp/ACME%20Co:john.doe@email.com?secret=HXDMVJECJJWSRB3HWIZR4IFUGFTMXBOZ&issuer=ACME%20Co&algorithm=SHA256&digits=7&period=60",
        )
        .unwrap();
        assert_eq!(
            totp.info(),
            TotpInfo {
                issuer: "ACME Co".into(),
                account: "john.doe@email.com".into(),
                algorithm: Algorithm::Sha256,
                digits: 7,
                period: 60
            }
        );
        let again = Totp::parse(&totp.to_uri()).unwrap();
        assert_eq!(again, totp);
        assert_eq!(again.code_at(1_000_000), totp.code_at(1_000_000));
        assert_eq!(totp.code_at(1_000_000).len(), 7);

        let label_only = Totp::parse("otpauth://totp/Example:alice@google.com?secret=JBSWY3DPEHPK3PXP").unwrap();
        assert_eq!((label_only.issuer.as_str(), label_only.account.as_str()), ("Example", "alice@google.com"));
        assert_eq!((label_only.algorithm, label_only.digits, label_only.period), (Algorithm::Sha1, 6, 30));

        let bare = Totp::parse(" jbsw y3dp ehpk 3pxp ").unwrap();
        assert_eq!(bare.code_at(59), label_only.code_at(59));
        assert!(bare.issuer.is_empty());
        assert_eq!(Totp::parse(&bare.to_uri()).unwrap(), bare);
    }

    #[test]
    fn bad_input_is_refused_and_debug_hides_the_secret() {
        for bad in [
            "otpauth://hotp/x?secret=JBSWY3DPEHPK3PXP&counter=1",
            "otpauth://totp/x",
            "otpauth://totp/x?secret=JBSWY3DPEHPK3PXP&digits=9",
            "otpauth://totp/x?secret=JBSWY3DPEHPK3PXP&period=0",
            "otpauth://totp/x?secret=JBSWY3DPEHPK3PXP&algorithm=MD5",
            "JBSWY3DP",
            "not base32!",
        ] {
            assert!(Totp::parse(bad).is_err(), "{bad}");
        }
        let totp = Totp::parse("JBSWY3DPEHPK3PXP").unwrap();
        assert!(!format!("{totp:?}").contains("JBSW"));
        let (code, left) = totp.code_now();
        assert_eq!(code.len(), 6);
        assert!((1..=30).contains(&left));
    }
}

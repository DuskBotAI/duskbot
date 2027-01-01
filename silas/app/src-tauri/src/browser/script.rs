use anyhow::{anyhow, bail, Context, Result};
use serde::Deserialize;
use serde_json::Value;
use silas_browser::agent::APPROVAL_SCRIPT;

/// Holds the results of page scripts whose Promise has not settled yet, by call id.
const STORE: &str = "__silasPending";

/// A script that evaluates `expression` and returns an envelope as JSON text: the value at once,
/// or `{pending:true}` with the settled value kept for [`poll`]. Platform evaluate calls do not
/// await Promises (WebView2 `ExecuteScript` returns `{}` for one), so a Promise is polled.
pub fn start(id: &str, expression: &str) -> String {
    let id = serde_json::to_string(id).unwrap_or_default();
    format!(
        r#"(() => {{
const id = {id};
const pack = (ok, v) => {{
  try {{
    return JSON.stringify(ok ? {{ ok: true, value: v === undefined ? null : v }} : {{ ok: false, error: String((v && v.message) || v) }});
  }} catch (e) {{
    return JSON.stringify({{ ok: false, error: "The script's value is not JSON: " + e }});
  }}
}};
let value;
try {{
  value = (
{expression}
);
}} catch (e) {{
  return pack(false, e);
}}
if (!value || typeof value.then !== "function") return pack(true, value);
let store = globalThis["{STORE}"];
if (!store) {{
  store = new Map();
  Object.defineProperty(globalThis, "{STORE}", {{ value: store, enumerable: false, configurable: true }});
}}
store.set(id, null);
Promise.resolve(value).then((v) => store.set(id, pack(true, v)), (e) => store.set(id, pack(false, e)));
return JSON.stringify({{ pending: true }});
}})()"#
    )
}

/// A script that returns the envelope of a started call: its result once, then `{lost:true}`.
pub fn poll(id: &str) -> String {
    let id = serde_json::to_string(id).unwrap_or_default();
    format!(
        r#"(() => {{
const store = globalThis["{STORE}"];
if (!store || !store.has({id})) return JSON.stringify({{ lost: true }});
const result = store.get({id});
if (result === null) return JSON.stringify({{ pending: true }});
store.delete({id});
return result;
}})()"#
    )
}

#[derive(Debug)]
pub enum Outcome {
    Done(Result<Value>),
    Pending,
    /// The page that ran the call was replaced before its Promise settled.
    Lost,
}

#[derive(Deserialize)]
struct Envelope {
    ok: Option<bool>,
    #[serde(default)]
    value: Value,
    error: Option<String>,
    #[serde(default)]
    pending: bool,
    #[serde(default)]
    lost: bool,
}

pub fn outcome(envelope: &str) -> Result<Outcome> {
    let envelope: Envelope = serde_json::from_str(envelope).context("The page answered with something that is not a script result.")?;
    Ok(match envelope {
        Envelope { lost: true, .. } => Outcome::Lost,
        Envelope { pending: true, .. } => Outcome::Pending,
        Envelope { ok: Some(true), value, .. } => Outcome::Done(Ok(value)),
        Envelope { ok: Some(false), error, .. } => {
            Outcome::Done(Err(anyhow!("The page script failed: {}", error.unwrap_or_default())))
        }
        Envelope { ok: None, .. } => bail!("The page answered with something that is not a script result."),
    })
}

/// Finds what on the page needs the person: `"approval"`, `"captcha"`, `"sign_in"` or null.
pub fn attention() -> String {
    format!("(() => {{\n{APPROVAL_SCRIPT}\nif (awaitsApproval()) return \"approval\";\n{ATTENTION}\n}})()")
}

const ATTENTION: &str = r#"
const shown = (el) => {
  const r = el.getBoundingClientRect();
  const s = getComputedStyle(el);
  return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
};
const captcha = [...document.querySelectorAll('iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="challenges.cloudflare.com"], iframe[title*="captcha" i], .g-recaptcha, .h-captcha, .cf-turnstile, #challenge-form')];
if (captcha.some(shown)) return "captcha";
const text = document.title + " " + ((document.body && document.body.innerText) || "").slice(0, 2000);
if (/verify you are (a )?human|are you a robot|press and hold/i.test(text)) return "captcha";
if ([...document.querySelectorAll('input[type="password"]')].some(shown)) return "sign_in";
return null;"#;

#[cfg(test)]
mod tests {
    use super::*;
    use rquickjs::{Context as JsContext, Runtime};

    /// Runs each script in turn in one JavaScript context, settling Promises between them.
    fn run(scripts: &[String]) -> Vec<String> {
        let runtime = Runtime::new().unwrap();
        let context = JsContext::full(&runtime).unwrap();
        scripts
            .iter()
            .map(|script| {
                let answer = context.with(|ctx| ctx.eval::<String, _>(script.as_str()).unwrap());
                while runtime.execute_pending_job().unwrap() {}
                answer
            })
            .collect()
    }

    fn done(envelope: &str) -> Result<Value> {
        match outcome(envelope).unwrap() {
            Outcome::Done(result) => result,
            other => panic!("expected a result, got {other:?}"),
        }
    }

    #[test]
    fn plain_values_come_back_at_once_as_json() {
        let answers = run(&[start("a", "1 + 1"), start("b", "({ title: 'Jobs' })"), start("c", "undefined")]);
        assert_eq!(done(&answers[0]).unwrap(), 2);
        assert_eq!(done(&answers[1]).unwrap(), serde_json::json!({ "title": "Jobs" }));
        assert_eq!(done(&answers[2]).unwrap(), Value::Null);
    }

    #[test]
    fn promises_are_polled_until_they_settle_and_answered_once() {
        let answers = run(&[start("p", "Promise.resolve([1, 'two'])"), poll("p"), poll("p")]);
        assert!(matches!(outcome(&answers[0]).unwrap(), Outcome::Pending));
        assert_eq!(done(&answers[1]).unwrap(), serde_json::json!([1, "two"]));
        assert!(matches!(outcome(&answers[2]).unwrap(), Outcome::Lost));
    }

    #[test]
    fn thrown_errors_and_rejections_are_errors() {
        let answers = run(&[start("t", "(() => { throw new Error('boom'); })()"), start("r", "Promise.reject(new Error('no'))"), poll("r")]);
        assert!(done(&answers[0]).unwrap_err().to_string().contains("boom"));
        assert!(done(&answers[2]).unwrap_err().to_string().contains("no"));
    }

    #[test]
    fn values_that_are_not_json_are_errors_not_hangs() {
        let answers = run(&[start("x", "(() => { const a = {}; a.self = a; return a; })()")]);
        assert!(done(&answers[0]).unwrap_err().to_string().contains("not JSON"));
    }

    #[test]
    fn a_trailing_line_comment_in_the_expression_is_harmless() {
        let answers = run(&[start("c", "41 + 1 // the answer")]);
        assert_eq!(done(&answers[0]).unwrap(), 42);
    }

    #[test]
    fn a_page_that_lost_its_store_reports_lost() {
        let answers = run(&[poll("gone")]);
        assert!(matches!(outcome(&answers[0]).unwrap(), Outcome::Lost));
        assert!(outcome("null").is_err());
    }
}

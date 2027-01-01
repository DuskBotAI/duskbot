use std::fmt;

/// The provider could not be reached or broke down, so the same request may work a little later.
#[derive(Debug)]
pub struct Retryable(pub String);

impl fmt::Display for Retryable {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for Retryable {}

pub(crate) fn retryable(message: String) -> anyhow::Error {
    Retryable(message).into()
}

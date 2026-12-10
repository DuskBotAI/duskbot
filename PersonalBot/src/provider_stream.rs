use anyhow::{bail, ensure, Context, Result};
use serde_json::Value;

use super::{Protocol, Reply};

// The wire stream includes per-token JSON envelopes and a full final Responses object.
const MAX_WIRE_BYTES: usize = 8 * 1024 * 1024;
const MAX_EVENT_BYTES: usize = 1024 * 1024;

pub(super) struct ChatStream {
    protocol: Protocol,
    line: Vec<u8>,
    data: String,
    wire_bytes: usize,
    text: String,
    done: bool,
}

impl ChatStream {
    pub(super) fn new(protocol: Protocol) -> Self {
        Self { protocol, line: Vec::new(), data: String::new(), wire_bytes: 0, text: String::new(), done: false }
    }

    pub(super) fn push(&mut self, bytes: &[u8], on_delta: &mut impl FnMut(&str)) -> Result<()> {
        self.wire_bytes += bytes.len();
        ensure!(self.wire_bytes <= MAX_WIRE_BYTES, "Provider stream exceeded the size limit.");
        for fragment in bytes.split_inclusive(|b| *b == b'\n') {
            ensure!(self.line.len() + fragment.len() <= MAX_EVENT_BYTES, "Provider event is too large.");
            self.line.extend_from_slice(fragment);
            if !fragment.ends_with(b"\n") {
                continue;
            }
            let line = std::str::from_utf8(&self.line)?.trim_end_matches(['\r', '\n']);
            if line.is_empty() && !self.data.is_empty() {
                self.dispatch(on_delta)?;
                self.data.clear();
            } else if let Some(field) = line.strip_prefix("data:") {
                let field = field.strip_prefix(' ').unwrap_or(field);
                ensure!(self.data.len() + field.len() + 1 <= MAX_EVENT_BYTES, "Provider event is too large.");
                self.data.push_str(field);
                self.data.push('\n');
            }
            self.line.clear();
        }
        Ok(())
    }

    fn dispatch(&mut self, on_delta: &mut impl FnMut(&str)) -> Result<()> {
        let data = self.data.trim();
        if data == "[DONE]" {
            if matches!(self.protocol, Protocol::Completions) {
                self.done = true;
            }
            return Ok(());
        }
        let value: Value = serde_json::from_str(data).context("Provider sent an invalid stream event.")?;
        let kind = value["type"].as_str().unwrap_or_default();
        ensure!(value["error"].is_null() && !matches!(kind, "error" | "response.failed" | "response.incomplete"),
            "Provider stopped before completing the reply.");
        ensure!(!self.done, "Provider sent data after the end of its reply.");
        let delta = match self.protocol {
            Protocol::Responses => match kind {
                "response.completed" => { self.done = true; None }
                "response.output_text.delta" | "response.refusal.delta" => value["delta"].as_str(),
                _ => None,
            },
            Protocol::Claude => match kind {
                "message_stop" => { self.done = true; None }
                "content_block_start" if value["content_block"]["type"] == "text" => value["content_block"]["text"].as_str(),
                "content_block_delta" if value["delta"]["type"] == "text_delta" => value["delta"]["text"].as_str(),
                _ => None,
            },
            Protocol::Completions => {
                let choice = &value["choices"][0];
                if choice["finish_reason"] == "content_filter" {
                    bail!("The provider's content filter stopped the reply.");
                }
                choice["delta"]["content"].as_str().or_else(|| choice["delta"]["refusal"].as_str())
            }
        };
        if let Some(delta) = delta.filter(|text| !text.is_empty()) {
            ensure!(self.text.len() + delta.len() <= MAX_EVENT_BYTES, "Provider reply is too large.");
            self.text.push_str(delta);
            on_delta(delta);
        }
        Ok(())
    }

    pub(super) fn finish(self) -> Result<Reply> {
        ensure!(self.done, "Provider disconnected before completing the reply.");
        ensure!(!self.text.trim().is_empty(), "The provider returned an empty reply.");
        Ok(Reply { text: self.text, ..Reply::default() })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn streams_all_protocols_across_split_unicode_and_event_boundaries() {
        for (protocol, events) in [
            (Protocol::Responses, vec![
                r#"{"type":"response.output_text.delta","delta":"Moon 🌙"}"#,
                r#"{"type":"response.completed"}"#,
            ]),
            (Protocol::Claude, vec![
                r#"{"type":"content_block_delta","delta":{"type":"thinking_delta","thinking":"hidden"}}"#,
                r#"{"type":"content_block_delta","delta":{"type":"text_delta","text":"Moon 🌙"}}"#,
                r#"{"type":"message_stop"}"#,
            ]),
            (Protocol::Completions, vec![
                r#"{"choices":[{"delta":{"content":"Moon 🌙"}}]}"#,
                "[DONE]",
            ]),
        ] {
            let mut stream = ChatStream::new(protocol);
            let mut seen = Vec::new();
            for event in events {
                let frame = format!(": heartbeat\r\ndata: {event}\r\n\r\n");
                for byte in frame.as_bytes().chunks(1) {
                    stream.push(byte, &mut |s| seen.push(s.to_owned())).unwrap();
                }
            }
            assert_eq!(seen, ["Moon 🌙"]);
            assert_eq!(stream.finish().unwrap().text, "Moon 🌙");
        }
    }

    #[test]
    fn rejects_stream_errors_truncation_and_oversized_events() {
        for (protocol, event) in [
            (Protocol::Responses, r#"{"type":"response.failed"}"#),
            (Protocol::Claude, r#"{"type":"error","error":{"type":"overloaded_error"}}"#),
            (Protocol::Completions, r#"{"error":{"code":"rate_limit"}}"#),
        ] {
            let mut stream = ChatStream::new(protocol);
            assert!(stream.push(format!("data: {event}\n\n").as_bytes(), &mut |_| {}).is_err());
        }
        let mut stream = ChatStream::new(Protocol::Responses);
        stream.push(b"data: {\"type\":\"response.output_text.delta\",\"delta\":\"partial\"}\n\n", &mut |_| {}).unwrap();
        assert!(stream.finish().is_err());
        let mut stream = ChatStream::new(Protocol::Claude);
        assert!(stream.push(&vec![b'x'; MAX_EVENT_BYTES + 1], &mut |_| {}).is_err());
    }
}

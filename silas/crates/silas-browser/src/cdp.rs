use std::{
    collections::HashMap,
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc, Mutex,
    },
    time::Duration,
};

use anyhow::{anyhow, Result};
use futures_util::{stream::SplitSink, SinkExt, StreamExt};
use serde_json::{json, Value};
use tokio::{
    net::TcpStream,
    sync::{oneshot, watch},
};
use tokio_tungstenite::{tungstenite::Message, MaybeTlsStream, WebSocketStream};

type Pending = Arc<Mutex<HashMap<u64, oneshot::Sender<Value>>>>;

/// A Chrome DevTools protocol connection to one page target.
pub(crate) struct Cdp {
    sink: tokio::sync::Mutex<SplitSink<WebSocketStream<MaybeTlsStream<TcpStream>>, Message>>,
    pending: Pending,
    serial: AtomicU64,
    closed: watch::Receiver<bool>,
    timeout: Duration,
}

impl Cdp {
    pub(crate) async fn connect(url: &str, timeout: Duration) -> Result<Self> {
        let (socket, _) = tokio_tungstenite::connect_async(url).await.map_err(|_| anyhow!("Browser connection failed."))?;
        let (sink, mut stream) = socket.split();
        let pending: Pending = Arc::default();
        let (closed_tx, closed) = watch::channel(false);
        let replies = pending.clone();
        tokio::spawn(async move {
            while let Some(Ok(message)) = stream.next().await {
                let Message::Text(text) = message else { continue };
                let Ok(reply) = serde_json::from_str::<Value>(&text) else { continue };
                let Some(id) = reply.get("id").and_then(Value::as_u64) else { continue };
                if let Some(waiter) = replies.lock().unwrap().remove(&id) {
                    let _ = waiter.send(reply);
                }
            }
            replies.lock().unwrap().clear();
            let _ = closed_tx.send(true);
        });
        Ok(Self { sink: tokio::sync::Mutex::new(sink), pending, serial: AtomicU64::new(0), closed, timeout })
    }

    /// Resolves once the browser closed the connection.
    pub(crate) async fn closed(&self) {
        let mut closed = self.closed.clone();
        let _ = closed.wait_for(|c| *c).await;
    }

    pub(crate) async fn call(&self, method: &str, params: Value) -> Result<Value> {
        let id = self.serial.fetch_add(1, Ordering::Relaxed) + 1;
        let (tx, rx) = oneshot::channel();
        self.pending.lock().unwrap().insert(id, tx);
        let request = json!({"id": id, "method": method, "params": params}).to_string();
        if self.sink.lock().await.send(Message::Text(request)).await.is_err() {
            self.pending.lock().unwrap().remove(&id);
            return Err(anyhow!("Browser connection closed."));
        }
        let reply = match tokio::time::timeout(self.timeout, rx).await {
            Ok(Ok(reply)) => reply,
            Ok(Err(_)) => return Err(anyhow!("Browser connection closed.")),
            Err(_) => {
                self.pending.lock().unwrap().remove(&id);
                return Err(anyhow!("Browser did not respond."));
            }
        };
        if let Some(error) = reply.get("error") {
            return Err(anyhow!(error.get("message").and_then(Value::as_str).unwrap_or("Browser error").to_owned()));
        }
        Ok(reply.get("result").cloned().unwrap_or(Value::Null))
    }

    /// Evaluates an expression in the page and returns its value (`Null` when it has none).
    pub(crate) async fn evaluate(&self, expression: &str, user_gesture: bool, by_value: bool) -> Result<Value> {
        let mut params = json!({"expression": expression});
        if user_gesture {
            params["userGesture"] = json!(true);
        }
        if by_value {
            params["returnByValue"] = json!(true);
        }
        let result = self.call("Runtime.evaluate", params).await?;
        Ok(result.pointer("/result/value").cloned().unwrap_or(Value::Null))
    }

    /// Evaluates an expression with a user gesture, awaits a Promise result and returns its JSON
    /// value. A thrown exception is an `Err`.
    pub(crate) async fn evaluate_awaited(&self, expression: &str) -> Result<Value> {
        let params = json!({"expression": expression, "awaitPromise": true, "returnByValue": true, "userGesture": true});
        let result = self.call("Runtime.evaluate", params).await?;
        if let Some(details) = result.get("exceptionDetails") {
            let message = details
                .pointer("/exception/description")
                .or_else(|| details.get("text"))
                .and_then(Value::as_str)
                .unwrap_or("Script error");
            return Err(anyhow!(message.lines().next().unwrap_or("Script error").to_owned()));
        }
        Ok(result.pointer("/result/value").cloned().unwrap_or(Value::Null))
    }

    pub(crate) async fn close(&self) {
        let _ = self.sink.lock().await.close().await;
    }
}

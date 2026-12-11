use super::*;

#[derive(Default)]
pub(super) struct Catalog {
    models: Vec<String>,
    error: Option<String>,
    pending: Option<Receiver<Result<Vec<String>, String>>>,
}

impl Catalog {
    pub fn show(&mut self, ui: &mut Ui, selected: &mut String, key: Option<&String>, saved: bool, default: Option<&str>) {
        ui.label("OpenAI model");
        if let Some(rx) = &self.pending {
            match rx.try_recv() {
                Ok(result) => {
                    self.pending = None;
                    match result {
                        Ok(models) => { self.models = models; self.error = None; }
                        Err(error) => self.error = Some(error),
                    }
                }
                Err(TryRecvError::Disconnected) => {
                    self.pending = None;
                    self.error = Some("Model lookup stopped.".into());
                }
                Err(TryRecvError::Empty) => {}
            }
        }
        let has_key = key.is_some() || saved;
        let default_label = default.filter(|s| !s.is_empty()).map(|s| format!("Use API default ({s})"));
        if !self.models.is_empty() || default_label.is_some() {
            egui::ComboBox::from_id_salt("openai-model-list")
                .selected_text(if selected.is_empty() { default_label.as_deref().unwrap_or("Choose a model") } else { selected.as_str() })
                .show_ui(ui, |ui| {
                    if let Some(label) = &default_label { ui.selectable_value(selected, String::new(), label); }
                    for name in &self.models { ui.selectable_value(selected, name.clone(), name); }
                });
        }
        if has_key {
            let refresh = ui.add_enabled(self.pending.is_none(), Button::new("Refresh OpenAI models")).clicked();
            if self.pending.is_none() && (refresh || (self.error.is_none() && self.models.is_empty())) {
                let key = key.cloned();
                let ctx = ui.ctx().clone();
                let (tx, rx) = mpsc::channel();
                self.pending = Some(rx);
                thread::spawn(move || {
                    let _ = tx.send(fetch(key).map_err(|e| format!("{e:#}")));
                    ctx.request_repaint();
                });
            }
            if self.pending.is_some() { ui.label("Loading models…"); }
            show_error(ui, self.error.as_deref());
        } else {
            ui.weak("Add your OpenAI API key in Providers to load models.");
        }
        ui.collapsing("Enter a model ID manually", |ui| {
            ui.add(TextEdit::singleline(selected).char_limit(200).hint_text("OpenAI model ID"));
        });
    }
}

#[cfg(windows)]
fn fetch(key: Option<String>) -> anyhow::Result<Vec<String>> {
    let key = match key {
        Some(key) => key,
        None => provider::read_key(Provider::OpenAi)?.ok_or_else(|| anyhow::anyhow!("Add an OpenAI API key in Providers."))?,
    };
    let key = provider::validate_key(&key)?;
    let mut bytes = Vec::new();
    let status = crate::windows_api::request("GET", "api.openai.com", "/v1/models",
        &format!("Authorization: Bearer {key}\r\n"), &[], |chunk| {
            anyhow::ensure!(bytes.len() + chunk.len() <= 4_000_000, "Model list is too large.");
            bytes.extend_from_slice(chunk);
            Ok(())
        })?;
    anyhow::ensure!(status == 200, "OpenAI returned HTTP {status}. Check your key and its model-list permissions.");
    parse(&bytes)
}

#[cfg(not(windows))]
fn fetch(_: Option<String>) -> anyhow::Result<Vec<String>> {
    anyhow::bail!("OpenAI model lookup requires Windows.");
}

fn parse(bytes: &[u8]) -> anyhow::Result<Vec<String>> {
    #[derive(serde::Deserialize)]
    struct Model { id: String }
    #[derive(serde::Deserialize)]
    struct List { data: Vec<Model> }
    let list: List = serde_json::from_slice(bytes)?;
    let mut ids: Vec<_> = list.data.into_iter().map(|m| m.id).filter(|id| !id.trim().is_empty()).collect();
    ids.sort();
    ids.dedup();
    anyhow::ensure!(!ids.is_empty(), "This key returned no models.");
    Ok(ids)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn model_list_uses_returned_ids_and_rejects_empty_results() {
        assert_eq!(parse(br#"{"data":[{"id":"b"},{"id":"a"},{"id":"a"}]}"#).unwrap(), ["a","b"]);
        assert!(parse(br#"{"data":[]}"#).is_err());
    }
}

use serde::{Deserialize, Serialize};
use tokio::sync::watch;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ControlState {
    /// The user took over the browser; every browser tool waits without acting.
    pub user_has_control: bool,
    /// A browser tool is running.
    pub bot_busy: bool,
}

/// Who is driving one bot's browser, shared by the tools, the app and its screens.
#[derive(Debug)]
pub struct Control {
    state: watch::Sender<ControlState>,
}

impl Default for Control {
    fn default() -> Self {
        Self::new()
    }
}

impl Control {
    pub fn new() -> Self {
        Self { state: watch::Sender::new(ControlState::default()) }
    }

    pub fn state(&self) -> ControlState {
        *self.state.borrow()
    }

    pub fn user_has_control(&self) -> bool {
        self.state.borrow().user_has_control
    }

    pub fn take_over(&self) {
        self.state.send_if_modified(|s| !std::mem::replace(&mut s.user_has_control, true));
    }

    pub fn hand_back(&self) {
        self.state.send_if_modified(|s| std::mem::replace(&mut s.user_has_control, false));
    }

    pub fn set_bot_busy(&self, busy: bool) {
        self.state.send_if_modified(|s| std::mem::replace(&mut s.bot_busy, busy) != busy);
    }

    /// Marks the bot busy until the returned guard is dropped.
    pub fn busy(&self) -> BusyGuard<'_> {
        self.set_bot_busy(true);
        BusyGuard(self)
    }

    pub fn subscribe(&self) -> watch::Receiver<ControlState> {
        self.state.subscribe()
    }
}

pub struct BusyGuard<'a>(&'a Control);

impl Drop for BusyGuard<'_> {
    fn drop(&mut self) {
        self.0.set_bot_busy(false);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn take_over_and_hand_back_notify_subscribers() {
        let control = Control::new();
        let mut updates = control.subscribe();
        control.take_over();
        assert!(updates.has_changed().unwrap());
        assert!(updates.borrow_and_update().user_has_control);
        control.take_over();
        assert!(!updates.has_changed().unwrap());
        {
            let _busy = control.busy();
            assert!(control.state().bot_busy);
        }
        assert!(!control.state().bot_busy);
        control.hand_back();
        assert_eq!(control.state(), ControlState::default());
    }
}

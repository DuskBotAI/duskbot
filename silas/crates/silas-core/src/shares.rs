use anyhow::Result;
use rusqlite::params;

use crate::store::Store;

pub(crate) const UPGRADE_TO_V10: &str = "
CREATE TABLE page_shares (
    page_id TEXT PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
    slug TEXT NOT NULL UNIQUE,
    html TEXT NOT NULL,
    page_updated_at INTEGER NOT NULL,
    live INTEGER NOT NULL
);
";

/// A page that anyone with its link can read.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Share {
    pub page_id: String,
    /// The unguessable part of the link.
    pub slug: String,
    /// What the link shows, which can be older than the page.
    pub html: String,
    /// `updated_at` of the page version that the link shows.
    pub page_updated_at: i64,
    /// Later versions of the page go to the link without asking.
    pub live: bool,
}

impl Store {
    pub fn share_list(&self) -> Result<Vec<Share>> {
        let connection = self.lock()?;
        let mut statement = connection.prepare("SELECT page_id, slug, html, page_updated_at, live FROM page_shares ORDER BY slug")?;
        let shares = statement.query_map([], |row| {
            Ok(Share { page_id: row.get(0)?, slug: row.get(1)?, html: row.get(2)?, page_updated_at: row.get(3)?, live: row.get(4)? })
        })?;
        Ok(shares.collect::<rusqlite::Result<_>>()?)
    }

    pub fn share_put(&self, share: &Share) -> Result<()> {
        self.lock()?.execute(
            "INSERT OR REPLACE INTO page_shares (page_id, slug, html, page_updated_at, live) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![share.page_id, share.slug, share.html, share.page_updated_at, share.live],
        )?;
        Ok(())
    }

    pub fn share_delete(&self, page_id: &str) -> Result<()> {
        self.lock()?.execute("DELETE FROM page_shares WHERE page_id = ?1", [page_id])?;
        Ok(())
    }

    pub fn share_clear(&self) -> Result<()> {
        self.lock()?.execute("DELETE FROM page_shares", [])?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pages::Block;

    #[test]
    fn a_share_is_kept_replaced_and_goes_with_its_page() {
        let folder = tempfile::tempdir().unwrap();
        let store = Store::open(&folder.path().join("silas.db")).unwrap();
        let page = store.page_create("bot", "Plan", &[Block::Heading { text: "Plan".into() }]).unwrap();
        let share = Share { page_id: page.id.clone(), slug: "a1".into(), html: "one".into(), page_updated_at: page.updated_at, live: false };
        store.share_put(&share).unwrap();
        let newer = Share { html: "two".into(), live: true, ..share };
        store.share_put(&newer).unwrap();
        assert_eq!(store.share_list().unwrap(), [newer]);
        store.page_delete(&page.id).unwrap();
        assert!(store.share_list().unwrap().is_empty());
    }
}

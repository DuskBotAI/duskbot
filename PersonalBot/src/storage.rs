use std::fs::{self, File};
use std::io::{BufReader, BufWriter, Write};
use std::path::Path;

use anyhow::{ensure, Context, Result};
use tempfile::NamedTempFile;

use crate::model::{Workspace, SCHEMA_VERSION};

pub fn load(path: &Path) -> Result<Workspace> {
    let file = File::open(path).with_context(|| format!("Open {}", path.display()))?;
    let workspace: Workspace = serde_json::from_reader(BufReader::new(file))
        .with_context(|| format!("Read {}", path.display()))?;
    ensure!(
        workspace.schema_version == SCHEMA_VERSION,
        "This build cannot read workspace version {}",
        workspace.schema_version
    );
    Ok(workspace)
}

pub fn save(path: &Path, workspace: &Workspace) -> Result<()> {
    serialize(path, workspace)?
        .persist(path)
        .map_err(|error| error.error)
        .with_context(|| format!("Replace {}", path.display()))?;
    Ok(())
}

pub fn create(path: &Path, workspace: &Workspace) -> Result<()> {
    serialize(path, workspace)?
        .persist_noclobber(path)
        .map_err(|error| error.error)
        .with_context(|| format!("Create {} without overwriting", path.display()))?;
    Ok(())
}

fn serialize(path: &Path, workspace: &Workspace) -> Result<NamedTempFile> {
    let directory = path
        .parent()
        .filter(|parent| !parent.as_os_str().is_empty())
        .unwrap_or_else(|| Path::new("."));
    fs::create_dir_all(directory).with_context(|| format!("Create {}", directory.display()))?;
    let mut file = NamedTempFile::new_in(directory).context("Create workspace temporary file")?;
    {
        let mut writer = BufWriter::new(file.as_file_mut());
        serde_json::to_writer(&mut writer, workspace).context("Serialize workspace")?;
        writer.flush().context("Flush workspace")?;
    }
    file.as_file().sync_all().context("Sync workspace")?;
    Ok(file)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::Bot;

    #[test]
    fn a_second_import_cannot_replace_an_existing_workspace() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("workspace.json");
        let original = Workspace {
            bots: vec![Bot {
                name: "Original bot".to_owned(),
                ..Bot::default()
            }],
            ..Workspace::default()
        };

        create(&path, &original).unwrap();
        assert!(create(&path, &Workspace::default()).is_err());
        assert_eq!(load(&path).unwrap().bots[0].name, "Original bot");
        save(&path, &Workspace::default()).unwrap();
        assert!(load(&path).unwrap().bots.is_empty());
    }
}

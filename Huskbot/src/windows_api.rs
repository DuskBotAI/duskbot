use std::{ffi::c_void, io, mem, ptr, slice};

use anyhow::{ensure, Context, Result};
use windows_sys::Win32::{
    Foundation::ERROR_NOT_FOUND,
    Networking::WinHttp::*,
    Security::Credentials::*,
};

fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain([0]).collect()
}

pub fn message_time(unix_ms: i64) -> Option<(String, String)> {
    use windows_sys::Win32::{
        Foundation::{FILETIME, SYSTEMTIME},
        System::Time::{FileTimeToSystemTime, SystemTimeToTzSpecificLocalTimeEx},
    };
    if unix_ms <= 0 { return None; }
    let ticks = (unix_ms as u64).checked_mul(10_000)?.checked_add(116_444_736_000_000_000)?;
    let file = FILETIME { dwLowDateTime: ticks as u32, dwHighDateTime: (ticks >> 32) as u32 };
    // Both calls initialize their output on success. A null timezone selects the system timezone.
    unsafe {
        let mut utc: SYSTEMTIME = mem::zeroed();
        let mut local: SYSTEMTIME = mem::zeroed();
        if FileTimeToSystemTime(&file, &mut utc) == 0
            || SystemTimeToTzSpecificLocalTimeEx(ptr::null(), &utc, &mut local) == 0 { return None; }
        Some((format!("{:02}:{:02}", local.wHour, local.wMinute),
            format!("{:04}-{:02}-{:02}", local.wYear, local.wMonth, local.wDay)))
    }
}

fn success(result: i32) -> io::Result<()> {
    if result == 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}

struct HttpHandle(*mut c_void);

impl HttpHandle {
    fn new(handle: *mut c_void) -> io::Result<Self> {
        if handle.is_null() {
            Err(io::Error::last_os_error())
        } else {
            Ok(Self(handle))
        }
    }
}

impl Drop for HttpHandle {
    fn drop(&mut self) {
        // The handle was returned by a successful WinHTTP call and is owned here.
        unsafe { WinHttpCloseHandle(self.0) };
    }
}

pub fn request(
    method: &str, host: &str, path: &str, headers: &str, body: &[u8],
    mut receive: impl FnMut(&[u8]) -> Result<()>,
) -> Result<u32> {
    let agent = wide("PersonalBot");
    let host = wide(host);
    let verb = wide(method);
    let path = wide(path);
    let headers = wide(headers);
    let body_len = u32::try_from(body.len())?;
    let no_redirects = WINHTTP_OPTION_REDIRECT_POLICY_NEVER;
    let mut status = 0u32;
    let mut status_size = mem::size_of_val(&status) as u32;

    // All strings are NUL-terminated, and buffers outlive the synchronous calls.
    // Child handles are released before their parents.
    unsafe {
        let session = HttpHandle::new(WinHttpOpen(
            agent.as_ptr(), WINHTTP_ACCESS_TYPE_NO_PROXY, ptr::null(), ptr::null(), 0,
        )).context("Start Windows HTTPS session")?;
        success(WinHttpSetTimeouts(session.0, 5000, 5000, 15000, 120000))
            .context("Set provider request timeouts")?;
        let connection = HttpHandle::new(WinHttpConnect(session.0, host.as_ptr(), 443, 0))
            .context("Open provider HTTPS connection")?;
        let request = HttpHandle::new(WinHttpOpenRequest(
            connection.0, verb.as_ptr(), path.as_ptr(), ptr::null(), ptr::null(),
            ptr::null(), WINHTTP_FLAG_SECURE,
        )).context("Prepare provider HTTPS request")?;
        success(WinHttpSetOption(
            request.0, WINHTTP_OPTION_REDIRECT_POLICY, ptr::from_ref(&no_redirects).cast(),
            mem::size_of_val(&no_redirects) as u32,
        )).context("Disable provider redirects")?;
        success(WinHttpSendRequest(
            request.0, headers.as_ptr(), (headers.len() - 1) as u32,
            body.as_ptr().cast(), body_len, body_len, 0,
        )).context("Send provider HTTPS request")?;
        success(WinHttpReceiveResponse(request.0, ptr::null_mut()))
            .context("Receive provider HTTPS response")?;
        success(WinHttpQueryHeaders(
            request.0, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER, ptr::null(),
            ptr::from_mut(&mut status).cast(), &mut status_size, ptr::null_mut(),
        )).context("Read provider HTTP status")?;
        if (200..300).contains(&status) {
            let mut buffer = [0u8; 8192];
            loop {
                let mut available = 0;
                success(WinHttpQueryDataAvailable(request.0, &mut available))
                    .context("Wait for provider data")?;
                if available == 0 {
                    break;
                }
                let mut read = 0;
                success(WinHttpReadData(
                    request.0, buffer.as_mut_ptr().cast(), available.min(buffer.len() as u32), &mut read,
                )).context("Read provider response")?;
                if read == 0 {
                    break;
                }
                receive(&buffer[..read as usize])?;
            }
        }
        Ok(status)
    }
}

struct Credential(*mut CREDENTIALW);

impl Drop for Credential {
    fn drop(&mut self) {
        // The pointer comes from a successful CredReadW call.
        unsafe { CredFree(self.0.cast()) };
    }
}

pub fn read_key(target: &str) -> Result<Option<String>> {
    let target = wide(target);
    let mut raw = ptr::null_mut();
    // The target is terminated and CredReadW fills the supplied pointer on success.
    let result = unsafe { success(CredReadW(target.as_ptr(), CRED_TYPE_GENERIC, 0, &mut raw)) };
    match result {
        Ok(()) => {}
        Err(error) if error.raw_os_error() == Some(ERROR_NOT_FOUND as i32) => return Ok(None),
        Err(error) => return Err(error).context("Read Windows Credential Manager"),
    }
    let credential = Credential(raw);
    // The returned credential and its blob stay valid until CredFree.
    let bytes = unsafe {
        let stored = &*credential.0;
        if stored.CredentialBlobSize == 0 {
            return Ok(None);
        }
        slice::from_raw_parts(stored.CredentialBlob, stored.CredentialBlobSize as usize)
    };
    let key = std::str::from_utf8(bytes).context("Invalid stored credential format")?;
    Ok(Some(key.to_owned()))
}

pub fn save_key(target: &str, key: &str) -> Result<()> {
    ensure!(key.len() <= CRED_MAX_CREDENTIAL_BLOB_SIZE as usize, "API key is too long.");
    let mut target = wide(target);
    let mut username = wide("PersonalBot");
    let mut bytes = key.as_bytes().to_vec();
    let mut credential = CREDENTIALW {
        Type: CRED_TYPE_GENERIC,
        TargetName: target.as_mut_ptr(),
        CredentialBlobSize: bytes.len() as u32,
        CredentialBlob: bytes.as_mut_ptr(),
        Persist: CRED_PERSIST_LOCAL_MACHINE,
        UserName: username.as_mut_ptr(),
        // Other fields are optional for a generic credential.
        ..unsafe { mem::zeroed() }
    };
    // The pointers in the credential remain valid during the synchronous write.
    match unsafe { success(CredWriteW(&credential, 0)) } {
        Ok(()) => Ok(()),
        Err(error) if error.raw_os_error() == Some(5) => {
            credential.Persist = CRED_PERSIST_SESSION;
            unsafe { success(CredWriteW(&credential, 0)) }.context(
                "Windows Credential Manager denied persistent access in this logon session (try your normal Windows login or a session key)",
            )
        }
        Err(error) => Err(error).context("Save in Windows Credential Manager"),
    }
}

pub fn remove_key(target: &str) -> Result<()> {
    let target = wide(target);
    // The target is NUL-terminated and lives through the call.
    match unsafe { success(CredDeleteW(target.as_ptr(), CRED_TYPE_GENERIC, 0)) } {
        Err(error) if error.raw_os_error() != Some(ERROR_NOT_FOUND as i32) => {
            Err(error).context("Remove from Windows Credential Manager")
        }
        _ => Ok(()),
    }
}

#[cfg(test)]
#[test]
#[ignore = "requires Windows Credential Manager for the current logon session"]
fn credential_manager_round_trip() -> Result<()> {
    let target = format!("PersonalBot/Test/{}", uuid::Uuid::new_v4());
    let key = "synthetic-test-credential";
    save_key(&target, key)?;
    let stored = read_key(&target);
    remove_key(&target)?;
    assert_eq!(stored?.as_deref(), Some(key));
    assert!(read_key(&target)?.is_none());
    Ok(())
}

pub fn list_vault_targets(prefix: &str) -> Result<Vec<String>> {
    let filter = wide(&format!("{prefix}*"));
    let mut count = 0;
    let mut entries = ptr::null_mut();
    let result = unsafe { success(CredEnumerateW(filter.as_ptr(), 0, &mut count, &mut entries)) };
    match result {
        Err(e) if e.raw_os_error() == Some(ERROR_NOT_FOUND as i32) => return Ok(Vec::new()),
        other => other.context("List local vault entries")?,
    }
    let mut names = Vec::new();
    // The returned array and its NUL-terminated target names share one WinCred allocation.
    unsafe {
        for entry in slice::from_raw_parts(entries, count as usize) {
            let name = (**entry).TargetName;
            let mut len = 0;
            while *name.add(len) != 0 { len += 1; }
            names.push(String::from_utf16_lossy(slice::from_raw_parts(name,len)));
        }
        CredFree(entries.cast());
    }
    names.sort();
    Ok(names)
}

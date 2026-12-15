#[path = "../tests/support/mcp_server.rs"]
mod server;

use rmcp::ServiceExt;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    eprintln!("test server ready");
    server::TestServer::default().serve(rmcp::transport::stdio()).await?.waiting().await?;
    Ok(())
}

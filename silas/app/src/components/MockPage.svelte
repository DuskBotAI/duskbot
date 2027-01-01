<script lang="ts">
  import type { BrowserAttention } from "../lib/types";

  let { url, title, attention }: { url: string; title: string; attention?: BrowserAttention } = $props();

  const host = $derived.by(() => {
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  });
</script>

<div class="site" aria-label="Page placeholder: the desktop app shows the real page here">
  <header>
    <span class="brand">{host.split(".").slice(-2, -1)[0] ?? host}</span>
    <nav><span>Jobs</span><span>Teams</span><span>About</span></nav>
  </header>
  {#if attention === "sign_in"}
    <main class="center">
      <h1>Sign in to continue</h1>
      <div class="label">Email<span class="input">avery@example.com</span></div>
      <div class="label">Password<span class="input"></span></div>
      <span class="button">Sign in</span>
    </main>
  {:else if attention === "approval"}
    <main class="center">
      <h1>Check your phone</h1>
      <p>We sent a notification to your signed-in devices. Open the app and tap Yes to confirm your sign-in.</p>
    </main>
  {:else if attention === "captcha"}
    <main class="center">
      <h1>Let’s make sure you’re human</h1>
      <div class="captcha"><span class="box"></span> I’m not a robot <span class="logo">reCAPTCHA</span></div>
    </main>
  {:else}
    <main>
      <p class="crumb">Engineering · Remote (Canada)</p>
      <h1>{title || "Senior Platform Engineer"}</h1>
      <p>We are looking for a platform engineer to own our deploy pipeline and the tooling our 40 product engineers use every day.</p>
      <h2>What you’ll do</h2>
      <ul>
        <li>Run and improve CI/CD across six services</li>
        <li>Lead the move from VMs to containers</li>
        <li>Mentor two engineers on call</li>
      </ul>
      <h2>Apply</h2>
      <div class="form">
        <div class="label">Full name<span class="input filled">Avery Quinn</span></div>
        <div class="label">Email<span class="input filled">avery@example.com</span></div>
        <div class="label">Résumé<span class="input">resume.pdf</span></div>
      </div>
      <span class="button">Submit application</span>
    </main>
  {/if}
</div>

<style>
  .site {
    height: 100%;
    overflow: hidden;
    background: #fbfbf9;
    color: #1d2127;
    font-family: Georgia, "Times New Roman", serif;
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 26px;
    border-bottom: 1px solid #e4e4df;
    font-family: system-ui, sans-serif;
  }

  .brand {
    font-weight: 800;
    text-transform: capitalize;
    letter-spacing: -0.02em;
    font-size: 17px;
  }

  nav {
    display: flex;
    gap: 18px;
    font-size: 13px;
    color: #5b616c;
  }

  main {
    padding: 22px 26px;
    max-width: 560px;
  }

  main.center {
    margin: 40px auto 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
    font-family: system-ui, sans-serif;
  }

  .crumb {
    margin: 0;
    font: 12px system-ui, sans-serif;
    color: #6a707a;
  }

  h1 {
    margin: 6px 0 10px;
    font-size: 25px;
    line-height: 1.2;
  }

  h2 {
    margin: 18px 0 6px;
    font: 600 14px system-ui, sans-serif;
  }

  p,
  li {
    font-size: 14px;
    line-height: 1.55;
  }

  ul {
    margin: 0;
    padding-left: 18px;
  }

  .form {
    display: grid;
    gap: 10px;
    margin-bottom: 14px;
  }

  .label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font: 12px system-ui, sans-serif;
    color: #4a505a;
  }

  .input {
    height: 34px;
    display: flex;
    align-items: center;
    padding: 0 10px;
    border: 1px solid #cfd2d6;
    border-radius: 6px;
    background: #fff;
    font-size: 13px;
    color: #1d2127;
  }

  .input.filled {
    border-color: #6cc596;
    box-shadow: 0 0 0 3px rgba(108, 197, 150, 0.18);
  }

  .button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 36px;
    padding: 0 16px;
    border-radius: 6px;
    background: #1d2127;
    color: #fff;
    font: 600 13px system-ui, sans-serif;
    align-self: flex-start;
  }

  .captcha {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 16px;
    width: 300px;
    border: 1px solid #d3d3d3;
    border-radius: 4px;
    background: #f9f9f9;
    font-size: 14px;
  }

  .box {
    width: 24px;
    height: 24px;
    border: 2px solid #c1c1c1;
    border-radius: 2px;
    background: #fff;
  }

  .logo {
    margin-left: auto;
    font-size: 10px;
    color: #555;
  }
</style>

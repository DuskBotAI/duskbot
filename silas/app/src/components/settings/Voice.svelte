<script lang="ts">
  import { remote } from "../../lib/remote";
  import { voice } from "../../lib/voice.svelte";
  import DictationSetup from "../DictationSetup.svelte";
  import Icon from "../Icon.svelte";

  const speeds = [0.8, 1, 1.25, 1.5];
  const SAMPLE = "Hello. This is how I sound when I read replies to you.";

  const own = $derived(voice.voices.filter((v) => v.localService));
  const online = $derived(voice.voices.filter((v) => !v.localService));
</script>

<h2>Voice</h2>
<p class="lede">Talk to your bots, and hear what they say.</p>

<section class="panel">
  <h3>Dictation</h3>
  {#if remote.active}
    <p class="note">On this phone, use the microphone key on its keyboard.</p>
  {:else if !voice.status}
    <p class="note">Checking…</p>
  {:else if !voice.canDictate}
    <p class="note">Dictation isn't available on this computer yet.</p>
  {:else if voice.status.ready}
    <p class="note">Press the microphone next to the message box, or Ctrl+D, and talk in English. Your speech becomes text on this computer and recordings are deleted right away.</p>
    <div class="row">
      <span class="ready"><Icon name="check" size={13} /> Ready</span>
      <button class="btn ghost danger" disabled={voice.phase !== "idle"} onclick={() => voice.uninstall()}><Icon name="trash" size={14} /> Remove the download</button>
    </div>
    <p class="note">Uses Moonshine by Moonshine AI and sherpa-onnx.</p>
  {:else}
    <DictationSetup />
  {/if}
</section>

<section class="panel">
  <h3>Read aloud</h3>
  {#if voice.canRead}
    <label class="toggle">
      <span>
        <strong>Read new replies aloud</strong>
        <small>Reads replies in the chat you have open. You can also press the speaker on any message.</small>
      </span>
      <input type="checkbox" class="switch" checked={voice.auto} onchange={(e) => voice.setAuto(e.currentTarget.checked)} />
    </label>
    <label class="toggle">
      <span><strong>Voice</strong></span>
      <select class="input" value={voice.voiceName} onchange={(e) => voice.setVoice(e.currentTarget.value)}>
        <option value="">Automatic</option>
        <optgroup label="On this device">
          {#each own as v (v.voiceURI)}<option value={v.name}>{v.name} ({v.lang})</option>{/each}
        </optgroup>
        {#if online.length}
          <optgroup label="Online: sends the text to the voice's maker">
            {#each online as v (v.voiceURI)}<option value={v.name}>{v.name} ({v.lang})</option>{/each}
          </optgroup>
        {/if}
      </select>
    </label>
    <label class="toggle">
      <span><strong>Speed</strong></span>
      <select class="input" value={String(voice.speed)} onchange={(e) => voice.setSpeed(Number(e.currentTarget.value))}>
        {#each speeds as speed (speed)}<option value={String(speed)}>{speed === 1 ? "Normal" : `${speed}×`}</option>{/each}
      </select>
    </label>
    <div class="row">
      {#if voice.reading === ""}
        <button class="btn" onclick={() => voice.hush()}><Icon name="stop" size={14} /> Stop</button>
      {:else}
        <button class="btn" onclick={() => voice.read("", SAMPLE)}><Icon name="speaker" size={14} /> Hear a sample</button>
      {/if}
    </div>
  {:else}
    <p class="note">This device has no voices to read with. Add one in its language or speech settings, then restart Silas.</p>
  {/if}
</section>

<style>
  .note {
    margin: 0;
  }

  .ready {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-right: 6px;
    font-size: 13px;
    color: var(--ok);
  }

  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }

  .toggle span {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .toggle small {
    font-size: 12.5px;
    color: var(--muted);
  }

  .toggle select {
    width: min(280px, 60%);
  }
</style>

[简体中文](README.md) | **English** | [日本語](README.ja.md)

# BiliSummary · Bilibili Video Summarizer

An Electron desktop app: paste a Bilibili video link and it fetches subtitles automatically (or transcribes the audio if there are none),
calls a switchable LLM, and generates a **structured summary with timestamps**.

> **Note:** the interface is currently in **Chinese**. Summaries default to Chinese; set "summary language" to `en` for English summaries.

```
One-line summary  →  Key points  →  Chapter overview  →  Section summaries (each with start/end time)  →  Key insights
```

---

## Features

| Capability | Description |
| --- | --- |
| **Batch import** | Paste many lines of links / share text / BV numbers at once; recognised and de-duplicated automatically, up to 100 per batch |
| **Collection detection** | When a video belongs to a "collection", it's detected automatically and all episodes are listed for you to tick; only the ones you select are processed |
| **Two collection extraction modes** | One summary per episode, or join several episodes' subtitles into one timeline and produce a single cross-episode summary |
| **Multi-video concurrency** | Task queue + video-level concurrency (adjustable 1–6); each video has its own progress and can be cancelled/retried individually |
| **History** | Results are saved to disk automatically; search, favourite, review, export merged or as separate files |
| **Three summary sources** | Official subtitles → speech recognition (ASR) → Bilibili's official AI summary, falling back automatically by priority |
| **Four model sources** | OpenAI-compatible API / official DeepSeek API / local Ollama models / Bilibili official AI summary, switchable any time |
| **Structured output** | TL;DR, key points, chapter index, timestamped section summaries, key insights |
| **Multi-part support** | For multi-part videos, choose any single part to summarise; switch parts directly in the queue |
| **Danmaku (bullet comments)** | Optionally fetch danmaku and append them to the end of the summary |
| **Desktop shortcut** | Create a desktop shortcut in one click (adapted for Windows / macOS / Linux) |
| **Export** | Copy Markdown in one click, save as `.md`, export `.srt` subtitles, batch merged export |
| **Built-in login** | A Bilibili login window pops up inside the app; cookies are stored locally, never via third parties |
| **No back end** | All logic is local; configuration and keys only live on your own computer |

---

## Quick start

```bash
npm install          # install dependencies
npm run dev          # development mode (auto-restarts on code changes)
```

Build installers:

```bash
npm run dist:win     # Windows (nsis installer + portable)
npm run dist:mac     # macOS
npm run dist:linux   # Linux AppImage
```

Output goes to `release/`.

---

## Up and running in three steps

This tool can be used **fully offline**, with no cloud account at all.

### 1. Summary model: connect a local Ollama

If you have [Ollama](https://ollama.com) installed, there's nothing to configure:

```bash
ollama serve                  # start the service
ollama pull qwen3:8b          # pull a chat model
```

Then in "Settings → Summary model" choose **Ollama local model** and click "Detect local models";
the drop-down lists the models you have installed. **Leave it empty to pick automatically** — the app excludes embedding models
(`all-minilm`, `bge-*`) and balances size against quality.

> If you have reasoning models such as `qwen3` / `deepseek-r1` / `gpt-oss`, tick
> **Disable chain of thought**. Otherwise the model first outputs a long thinking section, which is slow and can easily use up the output budget,
> leaving the body empty.

### 2. Subtitles: log in to Bilibili, or install local transcription in one click

Most Bilibili videos **have no official subtitles**, so speech recognition is usually needed.

- **Official subtitles available** (a minority): log in under "Settings → Bilibili login" and they're fetched automatically.
- **No subtitles**: in "Settings → Speech recognition" choose **whisper.cpp local** and click **One-click install**.

  The installer fetches the prebuilt whisper.cpp program from GitHub and the model from HuggingFace by itself —
  **no hunting for files, no account needed**. Paths are filled in automatically when it finishes.

  | Model | Size | Notes |
  | --- | --- | --- |
  | tiny | 75 MB | Fastest, lowest quality |
  | base | 141 MB | Fairly fast, barely usable for Chinese |
  | small | 466 MB | **Recommended**, usable for Chinese |
  | medium | 1.5 GB | Slower, good quality |
  | large-v3-turbo | 1.6 GB | Slowest, best quality |

### 3. Paste links and generate summaries

Paste links into the "Batch import" box → "Parse and add to queue" (or Ctrl+Enter) → "Start generating".

**You can paste several at once**, one per line; whole share texts work too:

```
https://www.bilibili.com/video/BV1xx411c7mD
【3 小时搞懂 K8s 网络】 https://www.bilibili.com/video/BV1GJ411x7h7
https://b23.tv/abcdefg
BV1nN4y1Q7Yk
```

After parsing they enter the queue, one row per video: cover, title, part, status and its own progress bar.
Adjust **concurrency** (how many videos at once) at the top right of the queue; each row can be cancelled / retried / removed individually,
and multi-part videos can switch parts right in the row.

**Skip videos already in history** is ticked by default to avoid spending tokens twice; untick it to regenerate,
or click "Retry" on that row.

### 4. Collections: process a whole series at once

If a video belongs to a Bilibili "collection", its queue row shows a blue **Collection · N episodes** tag;
click it to open the episode picker:

1. The panel lists every episode of the collection (title, duration, BV number), with "not yet in the queue" ones ticked by default
2. Use "Select all / Select none / Invert" to adjust quickly; only **ticked episodes** have subtitles fetched and summarised
3. Choose an extraction mode:

   | Mode | Result | Good for |
   | --- | --- | --- |
   | One summary per video | Tick N episodes and get N independent summaries, each with its own timestamps | Reading each episode closely, exporting separately |
   | Merge into one collection summary | Only 1 summary, summarising across episodes | Quickly grasping the main thread of the whole series; also uses fewer calls |

In merge mode, the episodes' subtitles are joined end to end into one timeline, and timestamps in the summary are restored as
"Episode 3 12:34"; the Markdown also includes a list of the included videos.
An episode without subtitles doesn't fail the whole task; "Notes" says which episodes were skipped.

> Merge mode needs a model that handles long text, so the "Bilibili official AI summary" provider doesn't support merging;
> use an OpenAI-compatible API or Ollama instead. To use the official summary, choose "One summary per video".

### 5. Review and export

"History" at the top stores every successful result:

- The search box supports title / BV number / uploader / one-line summary
- "☆ Favourite" stars important ones; filter to show favourites only
- "Merged export" joins the current filtered results into one Markdown (with a table of contents)
- "Export as files" writes one `.md` per video into the folder you choose
- "Open folder" jumps straight to where the history data lives on this machine

### Cloud models work too

In "Settings → Summary model" choose **OpenAI-compatible API** and fill in Base URL / API Key / model name;
OpenAI, DeepSeek, Kimi, Zhipu, Doubao, SiliconFlow, Groq, LM Studio, vLLM and others are supported.
"Test connection" verifies the address, key and model name.

ASR also supports OpenAI-compatible APIs (`/audio/transcriptions`); just fill in the same Base URL.

---

## Configuration

Click **Settings** at the top right to open the configuration panel.

### 1. Choose a summary model (one of four)

#### Ollama local model (recommended, zero configuration)

Base URL defaults to `http://127.0.0.1:11434`. "Detect local models" lists the models installed on this machine;
leave it empty to pick automatically.

#### Official DeepSeek API

With this option you don't need to assemble the Base URL yourself:

- **Base URL**: defaults to `https://api.deepseek.com/v1` (with `/v1`)
- **API Key**: generate it at [platform.deepseek.com](https://platform.deepseek.com/api_keys); starts with `sk-`
- **Model**: `deepseek-chat` (V3.x, fast, first choice for long-text summaries) or `deepseek-reasoner` (R1, slower but more detailed)

64K context; the per-chunk character budget defaults to 16,000. Only official keys are supported;
for third-party relays (all kinds of proxy keys starting with `sk-`), use the "OpenAI-compatible API" below with the relay's address as Base URL.

> A DeepSeek key only works on `api.deepseek.com`; putting it on an OpenAI endpoint always gives 401 —
> and an OpenAI key on DeepSeek gives 401 too. When juggling several `sk-` keys, first check which provider each belongs to.

#### OpenAI-compatible API

Any service implementing `/v1/chat/completions` works, as long as the `Base URL` is right:

| Service | Base URL | Example model |
| --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| Kimi / Moonshot | `https://api.moonshot.cn/v1` | `moonshot-v1-8k` |
| Zhipu GLM | `https://open.bigmodel.cn/api/paas/v4` | `glm-4-flash` |
| Doubao (Volcano Engine) | `https://ark.cn-beijing.volces.com/api/v3` | `ep-xxxx` |
| SiliconFlow | `https://api.siliconflow.cn/v1` | `Qwen/Qwen2.5-7B-Instruct` |
| Groq | `https://api.groq.com/openai/v1` | `llama-3.1-8b-instant` |
| LM Studio | `http://127.0.0.1:1234/v1` | local model name |
| vLLM | `http://127.0.0.1:8000/v1` | local model name |

**Test connection** in the panel calls `/models` to verify the address, key and model name.

#### Bilibili official AI summary

Needs no API key; it uses the conclusion Bilibili generated for the video directly.
**Limits**: not every video has one (in testing many returned empty), and login is required.

### 2. Subtitle source and login

Most Bilibili subtitles require a logged-in session, so:

- **Settings → Bilibili login → Open login window**, and scan the QR code in the pop-up window;
  after logging in, the cookie is saved locally (`%APPDATA%/BiliSummary/config.json`) and your username appears at the top right of the main window.
- You can also paste a cookie manually (browser F12 → Network → any request → Request Headers → Cookie);
  at least `SESSDATA` is needed.

If a video has no subtitles, the tool falls back to ASR automatically (see the next section).

### 3. Speech recognition (ASR) options

| Option | Description |
| --- | --- |
| **whisper.cpp local** | **Recommended**. Click "One-click install"; the program and model are downloaded automatically, no account needed. |
| **OpenAI-compatible API** | Any service implementing `/audio/transcriptions` with `verbose_json` support: OpenAI, SiliconFlow, Groq, Alibaba Cloud DashScope, etc. Model: `whisper-1` / `whisper-large-v3`, etc. |

Audio download and transcoding are handled by the bundled `ffmpeg-static`, so there's no need to install ffmpeg separately
(you can also set the ffmpeg path manually in Settings).

### 4. Other options

- **Summary language**: default `zh`; change to `en` for English summaries.
- **Concurrent requests**: concurrency of chunk summarisation, default 3. Lower it if your model is rate-limited.
- **Fetch danmaku**: on by default. Danmaku are used both to find highlight moments and appended to the end of the summary.
- **Include full subtitles**: append the complete subtitles to the exported Markdown.

---

## How it works

```
Video link
   │
   ├─→ parse BV/av/short link ─→ video info + part list
   │
   ├─→ fetch subtitles (WBI signing + buvid fingerprint)
   │      ├─ official CC / AI subtitles   ← available after login, most accurate
   │      ├─ download audio → ffmpeg to 16 kHz wav → ASR transcription
   │      └─ Bilibili official AI summary
   │
   ├─→ split into chunks by character budget (keeping real timestamps)
   │      └─ call the model concurrently; each chunk produces structured sections
   │
   └─→ merge the chunks → TL;DR / key points / chapters / insights → Markdown
```

### How summaries are sectioned

1. Subtitles are split into chunks by a character budget (the "per-chunk character budget" in Settings), each keeping its original timestamps.
2. Each chunk is given to the model independently, which must output JSON `{start, end, title, points, summary}`.
3. All chunks' results are then given to the model to merge into a global summary.
4. If the model returns invalid JSON it retries once, asking for a fix; if merging fails it degrades to directly concatenating chunk results —
   **the whole flow never stops**.

Timestamps are always taken from positions that really appear in the subtitles; none are invented.

### Three signals that improve quality

Subtitles only record "what was said", so the tool adds two more signals:

| Signal | Source | Purpose |
| --- | --- | --- |
| **Video description** | Written by the uploader | Often already contains a list of key points / table of contents; given to the model as background |
| **Danmaku hot spots** | Danmaku density counted in 10-second windows | Finds highlights and climaxes, prompting the model to cover those moments |
| **Chapter / part titles** | Video part information | Helps the model understand the overall structure |

The hot-spot threshold uses **the median density of the whole video** (2× median, at least 3 comments)
rather than the maximum — otherwise a flood of comments at the start would suppress the real hot spots too.

### It tells you when something fails

If some subtitle chunks fail to be analysed, a "⚠️ Note" section in the summary states clearly how much is missing,
and the UI shows a notice too. You **never** get "content missing but pretending it succeeded".

### Handling Bilibili's risk control

Bilibili's APIs have risk control; this tool does several things:

- Before requests it handshakes via `x/frontend/finger/spi` to obtain a `buvid3` device fingerprint;
- The client is reused for the whole app lifetime, and **fingerprint and WBI keys are cached across tasks**,
  saving repeated handshakes and lowering the chance of triggering risk control;
- For endpoints that need signing (`player/wbi/v2`, `view/conclusion/get`) it implements full WBI signing
  (sort parameters, filter `!'()*`, append the mixinKey and take MD5);
- On **HTTP 412** (risk control) it automatically switches UA and refreshes the fingerprint to retry — because Bilibili checks
  whether the browser declared in the UA matches the actual TLS fingerprint, and Node's TLS fingerprint with a Chrome UA gets blocked;
  the downgrade only applies to that one risk-control event, and the preferred UA is restored after a successful request;
- The audio CDN has several nodes, tried one by one.

### Cancel really cancels

The "Cancel" button truly interrupts work in progress, rather than just hiding the progress bar:

the cancel signal propagates all the way to subtitle fetching, audio download, ffmpeg transcoding and the whisper process;
closing the window cancels all tasks automatically, leaving no background tasks still burning bandwidth.

---

## Diagnostic scripts

For troubleshooting:

```bash
npm run probe                  # check whether Bilibili's endpoints are available
npm run check:audio            # check audio download and ffmpeg transcoding
npm run check:e2e              # run the full flow with a fake model and produce a sample Markdown
npm run check:e2e -- --synthetic   # keep verifying the chain with synthetic subtitles when the video has none
npm run check:shortcut         # verify shortcut create/update/delete inside Electron
```

`npm run check:e2e` uses no model quota but runs the whole chain
"fetch info → fetch subtitles → chunk → summarise → render", producing `dist/e2e-sample.md`.

These scripts really call Bilibili's endpoints.

---

## Desktop shortcut

In "Settings → App", click **Create desktop shortcut** to create one on the desktop — no manual steps.

- **Windows**: creates a `.lnk` pointing to the running `BiliSummary.exe`, with the icon taken from the exe's embedded icon
  (i.e. `resources/icon.ico`), and sets the `AppUserModelID` so taskbar grouping matches the running window.
- **macOS**: creates a symbolic link on the desktop to the `.app` bundle (`BiliSummary.app`); double-click to launch,
  and the app icon is shown automatically.
- **Linux**: creates a standard `.desktop` file with executable permission, and also writes it to
  `~/.local/share/applications/`.

Clicking again doesn't create duplicates: if one already exists it **updates** the existing shortcut's target (for example if the app was moved
or reinstalled to a new folder), rather than creating a second one.

Failures distinguish the cause clearly:

| Situation | Message |
| --- | --- |
| Desktop folder not writable | "No permission to write to the desktop… try running as administrator" |
| File in use | "The file may be in use… please try again later" (Windows retries automatically 5 times) |
| Non-standard macOS bundle | "Can't locate the .app bundle" |

### Where to change the packaging configuration

All in `electron-builder.yml`:

| Location | Setting | Purpose |
| --- | --- | --- |
| Top | `appId: com.bilisummary.app` | **Must** match `APP_USER_MODEL_ID` in `src/main/shortcut.ts`, otherwise on Windows the shortcut and window end up in two taskbar groups |
| Top | `productName: BiliSummary` | Determines `app.getName()`, i.e. the shortcut's file name |
| `win` | `icon: resources/icon.ico` | Icon for both the exe and the desktop shortcut |
| `nsis` | `createDesktopShortcut: true` | Creates a desktop shortcut **at install time** (complementing the run-time button) |
| `nsis` | `createStartMenuShortcut: true` | Start menu entry |
| `nsis` | `shortcutName: BiliSummary` | Name of the shortcut created at install time |
| `mac` | `icon: resources/icon.png` | macOS icon |
| `mac` | `target: dmg` | dmg installs to `/Applications` by default, so the run-time symlink points to the right place |
| `linux` | `desktop.entry` | `.desktop` entry created at install time |

> **macOS sandbox limit**: if you change `mac.target` to `mas` (Mac App Store), the app runs sandboxed
> and can't write to the desktop. You then need to declare the
> `com.apple.security.files.desktop` entitlement in `entitlements.mac.plist`, otherwise run-time shortcut creation fails.

### Verifying the shortcut feature in the packaged build

```bash
npm run dist:win                 # package first
npm run check:shortcut:packaged  # self-test inside the packaged app (create → verify → repeat → delete)
npm run check:shortcut:ui        # really click the UI button via the DevTools protocol, verifying the whole chain
```

Both scripts create and delete test shortcuts on the desktop and leave nothing behind.

### Verifying the full summary chain in the packaged build

```bash
npm run dist:win
npm run check:e2e:packaged              # by default runs a video without official subtitles (P13)
npm run check:e2e:packaged -- <BV> <part>   # a specific video
```

The script really launches `release/win-unpacked/BiliSummary.exe` and drives the `api` exposed by the UI through the debugging protocol
to run the full flow: parse link → download audio → whisper transcription → call the configured model → render summary.
It uses one model call's quota and a few minutes of CPU time; it also asserts the summary contains no ASR hallucination template sentences or looping fragments.

---

## FAQ

**Q: "ffmpeg download failed"**
A: The `ffmpeg-static` binary may fail to download when the network misbehaves, showing up as ASR not working without any other message.
The postinstall stage of `npm install` retries once automatically; if it still fails, run `npm run postinstall` manually.
This only affects speech recognition, not the main "official subtitles + LLM summary" path.

**Q: "Not logged in, can't fetch official subtitles"**
A: Subtitles need a logged-in session. Click "Open login window" in Settings and scan the QR code, or paste a cookie containing `SESSDATA` manually.

**Q: "No subtitles available and speech recognition not configured"**
A: The video really has no subtitles. Configure an ASR option in Settings (OpenAI-compatible API or whisper.cpp) to transcribe automatically.

**Q: "whisper exit code 3221225785" / "exit code 3221225477"**
A: These aren't errors returned by whisper itself but Windows failing **at process start-up**:
`3221225785` = `0xC0000139` DLL entry point not found, `3221225477` = `0xC0000005` access violation.
The typical cause is that `ggml-base.dll` / `ggml-cpu-*.dll` in the whisper folder were extracted incompletely (files written as long runs of zeros),
so stderr is empty and the exit code alone never reveals the reason.
Fix: delete `%APPDATA%\BiliSummary\asr\whisper` and run "One-click install" again,
or extract `whisper-bin-x64.zip` manually over that folder. **It has nothing to do with the API key** —
local whisper doesn't use the network; a wrong key only produces `HTTP 401`.

**Q: Audio download returns HTTP 403**
A: Bilibili's media CDN has regional restrictions, and your current network region may not have access. Try another network or a proxy.

**Q: Timestamps in the model's summary are inaccurate**
A: Switch to a model with long context, or raise the "per-chunk character budget" so each chunk has less, more focused content.

**Q: The summary shows a "⚠️ Note" saying some chunks failed**
A: Some subtitle chunks couldn't be analysed, so the summary may be incomplete. Usually the model API was rate-limited or errored midway;
click "Retry" to regenerate, or lower "Concurrent requests" and try again.

**Q: I want English summaries**
A: Change "Summary language" to `en` in Settings.

---

## Project structure

```
src/
├── core/                 # pure logic independent of Electron, testable on its own
│   ├── bilibili/         #   API client, WBI signing
│   ├── providers/        #   OpenAI-compatible / DeepSeek / Ollama / Bilibili official
│   ├── asr/              #   audio preparation and two transcription back ends
│   ├── pipeline/         #   chunking, prompts, summary orchestration, task flow, batch scheduling, collection merging
│   ├── output/           #   Markdown / SRT rendering (including collection version)
│   ├── history.ts        #   local history (index + one content file per item)
│   ├── config.ts         #   configuration definition and persistence
│   └── utils/            #   time, text, collection timeline utilities
├── main/                 # Electron main process (windows, IPC, task scheduling)
├── preload/              # contextBridge secure bridge
└── renderer/             # UI (plain TS + CSS, no framework dependency)
```

### Where batch and history data is stored

```
%APPDATA%\BiliSummary\
├── config.json           # configuration (including cookie, API key)
└── history\
    ├── index.json        # lightweight index: title, TL;DR, favourite, generation time
    └── items\<id>.json   # complete result per item: structured summary + Markdown + subtitles
```

Index and content are stored separately, so refreshing the list doesn't load all subtitles into memory; writes use "temporary file + rename",
so a force-killed process never leaves half a JSON. Beyond the retention count (default 500), the oldest records and their files are removed automatically.

Development commands:

```bash
npm run dev         # development mode
npm run typecheck   # type check
npm test            # unit tests
npm run build       # build to dist/
```

---

## Release and verification (0.4.5)

The new installers in `release/` are **0.4.5** (installer + portable). The folder also keeps the historical
`0.1.0` and `0.4.4` installers for comparison; the auto-update metadata `latest.yml` only points to 0.4.5.

After repackaging, run a release self-check:

```bash
npm run verify:release
```

It compares `sha512` / `size` in `latest.yml` with the actual installer, preventing "replaced the exe but
forgot to update the metadata" from silently breaking auto-update on users' machines. Full iteration details are in
`release/ITERATION_LOG.md` (Chinese).

---

## Notes

- Please follow Bilibili's terms of use; this tool is only for personal learning and content retrieval.
- Summaries are generated by LLMs and may contain factual errors; check important content against the original video.
- API keys and cookies are only stored locally in `%APPDATA%/BiliSummary/config.json` and never uploaded to any server.

## License

AGPL-3.0, see [LICENSE](LICENSE).

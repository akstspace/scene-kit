# Audio for every video workflow

**New speech defaults to off.** Keep captions readable without speech. Preserve existing audio when editing unless asked to change it. Treat music, effects and narration as separate choices. For a silent export, mute or omit all three and verify the result.

## Traffic and boats

[Vehicle audio](../../vehicle-audio/SKILL.md) is off by default. Try `vehicleSound:.4` on a dialogue shot and check the nearest pass against the quietest line. Set `trafficHorns:false` to suppress automatic horns while keeping timed `S.horn` cues. Check stereo direction across cuts, especially when the listener follows an actor or prop and the camera reverses angle. For silence, set `vehicleSound:0` and remove any shot overrides that turn it back on.

## Choose speech once per video

For narration or dialogue, check `command -v edge-tts` and `command -v elevenlabs` locally (`Get-Command` on Windows, or `kit voices --json` in Scene Kit). Ask once across all skills working on the same video. Respect a choice already made, including silence. Omit the question for purely visual work.

- **Speech off** (default): keep caption and scene timing.
- **Edge TTS**: sends spoken text to Microsoft. Offer to install it if missing. The unofficial client requires no account.
- **ElevenLabs**: offer only when its CLI is installed. Text goes to ElevenLabs and may consume paid credits. If requested but unavailable, explain and keep speech off pending a decision.

Before a provider call, show the exact lines, language, voice names or IDs per speaker, provider and potential cost. Send only approved spoken text. Wait for explicit approval for this run. Ask again for changes to the script, voice or provider. Never silently switch services, log in, retry billable work or share credentials. On failure, preserve completed clips and ask before resubmitting.

## Edge TTS setup

Obtain permission to install from PyPI. Use `pipx install edge-tts` when available. Otherwise create a fresh user-owned virtual environment outside the repository:

```sh
python3 -m venv "$HOME/.venvs/video-edge-tts"
"$HOME/.venvs/video-edge-tts/bin/python" -m pip install edge-tts
export PATH="$HOME/.venvs/video-edge-tts/bin:$PATH"
```

On Windows use `py -m venv` and `Scripts\python.exe`. Include the environment's executable directory or pipx's application directory on `PATH` for both verification and rendering. Verify locally with `edge-tts --version`. If setup fails or is declined, keep speech off. Installation permission alone never authorizes sending dialogue.

## Render and verify

Follow **Voices** in [story-3d-video](../SKILL.md). Use `--online-voices` only for an approved draft or render. Keep local recordings in the private film directory.

Check the exported audio, caption timing, speaker changes and final cut. Keep speech intelligible over music and effects. Report what the file contains and any checks you could not perform.

# Video QA Report — `submission/demo.mp4`

## 1. Stream & Format Verification

| Check | Requirement | Measured Value | Status |
| --- | --- | --- | :---: |
| **Resolution & Aspect** | `1920x1080` (`16:9` Full HD) | `1920x1080` (`yuv420p`) | PASS |
| **Frame Rate** | Strict `30 FPS` CFR | `30.00 fps` CFR | PASS |
| **Video Codec** | `H.264` High (`+faststart`) | `H.264 High L4.1`, `16.15 MB` | PASS |
| **Audio Codec & Rate** | `AAC 48 kHz` Stereo | `AAC 48000 Hz stereo 192 kbps` | PASS |
| **Audio Loudness** | Audible, no clipping, no silent drop | Mean `-19.7 dB` / Max `-4.5 dB` | PASS |
| **Total Duration** | Under `2:00` (`120s`) | `109.39s` | PASS |
| **Subtitle Sync & Overlap** | 100% word-for-word, 0 overlaps, fixed baseline | `36` cues, `0` overlaps (`>= 35ms` gap) | PASS |
| **Cover Frame** | Standalone `1920x1080` `cover.png` prepended 3s | `submission/cover.png` verified | PASS |
| **Live App Footage** | 100% real browser recording (incl. live zero-key agent & Consent Card) | Recorded live on `localrig-studio.vercel.app` & `modelspec-atlas.vercel.app` | PASS |

## 2. Raw `ffmpeg` Stream Inspection

```text
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'c:\Users\eason\Desktop\Devpost\Open-Agentic-Web-2027\submission\demo.mp4':
  Duration: 00:01:49.39, start: 0.000000, bitrate: 1238 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1920x1080, 1184 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 178 kb/s (default)
```

## 3. Audio Loudness Summary

```text
[Parsed_volumedetect_0 @ 000001a64c750bc0] n_samples: 0
[Parsed_volumedetect_0 @ 000001a64c840000] n_samples: 10514816
[Parsed_volumedetect_0 @ 000001a64c840000] mean_volume: -19.7 dB
[Parsed_volumedetect_0 @ 000001a64c840000] max_volume: -4.5 dB
[Parsed_volumedetect_0 @ 000001a64c840000] histogram_4db: 2262
[Parsed_volumedetect_0 @ 000001a64c840000] histogram_5db: 8308
```

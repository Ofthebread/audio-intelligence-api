# Audio Intelligence API

Reusable backend for audio transcription and basic meeting insights.

This service is meant to be consumed by other apps, including `meeting-intelligence-app`. It owns the audio pipeline so product apps do not need to talk directly to Whisper, OpenAI, AssemblyAI, or any other provider.

## What It Does

- receives audio uploads
- transcribes audio
- returns a normalized transcript format
- generates basic summary, key points, risks, and actions
- exposes a stable API for other apps

## Current Stack

- Node.js + Express
- local `whisper-cli`
- `ffmpeg` for browser audio conversion when needed
- fallback local insights provider
- in-memory job store for development

## Endpoints

### `GET /health`
Returns service status.

### `GET /transcriptions`
Returns all jobs currently stored in memory.

### `GET /transcriptions/:id`
Returns one transcription job.

### `POST /transcriptions`
Uploads audio and processes it.

Form fields:
- `audio` required
- `title` optional
- `language` optional

## Response Shape

```json
{
  "ok": true,
  "data": {
    "id": "job_123",
    "status": "completed",
    "title": "Weekly sync",
    "transcript": [],
    "speakerStats": [],
    "speakerAnalysis": null,
    "summary": {
      "overview": "...",
      "keyPoints": [],
      "decisions": [],
      "risks": []
    },
    "actions": [],
    "metadata": {
      "transcriptionProvider": "whisper-local",
      "insightsMode": "fallback"
    }
  }
}
```

## Setup

Configuration lives in `.env.example`.
Copy it to `.env`, fill in the local paths you need, and then install dependencies.

```bash
cp .env.example .env
npm install
npm run dev
```

The service defaults to Spanish (`DEFAULT_LANGUAGE=es`), which is the best fit for your current meetings.

## Current Limitations

- speaker diarization is not implemented yet
- speaker timeline is estimated from Whisper segments, not real speaker turns
- fallback key points are still heuristic, not semantic
- jobs are stored only in memory

## Project Structure

```text
audio-intelligence-api/
├── src/
│   ├── app.js
│   ├── server.js
│   ├── config/
│   ├── controllers/
│   ├── middlewares/
│   ├── providers/
│   ├── routes/
│   ├── services/
│   └── store/
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

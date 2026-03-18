# Audio Intelligence API

Backend service for audio transcription and meeting intelligence.

The goal of this repository is to provide a reusable API that can be consumed by multiple apps, including the meeting app we already have. It should own the audio pipeline instead of forcing each product to integrate directly with third-party AI providers.

## Scope

This service is responsible for:

- receiving audio uploads
- transcribing audio
- optionally separating speakers
- generating normalized transcript output
- extracting summary, decisions, risks, and action items
- exposing a stable API contract for other apps

This service is not responsible for:

- product UI
- meeting history UI
- auth for end users inside the consuming app
- app-specific presentation logic

## Design Principles

- Provider-agnostic: apps call this API, not AssemblyAI/OpenAI directly
- Degradable: if premium features are unavailable, the API should still return useful output
- Reusable: the JSON contract should work for meetings, interviews, voice notes, and support calls
- Observable: every request should have a job id and clear processing status
- Safe by default: secrets live only in backend env files and never in client code
- Start local-first: the first useful path should work without third-party services

## Proposed API

### Health

`GET /health`

Returns service status.

### Create transcription job

`POST /transcriptions`

Multipart form-data:

- `audio`: audio file
- `title`: optional title
- `language`: optional
- `features`: optional JSON or flags for diarization, summary, actions

Response:

```json
{
  "ok": true,
  "data": {
    "id": "job_123",
    "status": "queued"
  }
}
```

### Get transcription job

`GET /transcriptions/:id`

Response:

```json
{
  "ok": true,
  "data": {
    "id": "job_123",
    "status": "completed",
    "title": "Weekly sync",
    "transcript": [
      {
        "id": "t1",
        "speaker": "Speaker 1",
        "timestamp": "00:03",
        "text": "Hello everyone"
      }
    ],
    "speakerStats": [
      {
        "speaker": "Speaker 1",
        "speakingTime": "00:35",
        "contributions": 2
      }
    ],
    "summary": {
      "overview": "Short overview",
      "keyPoints": [],
      "decisions": [],
      "risks": []
    },
    "actions": [
      {
        "id": "a1",
        "text": "Follow up with design",
        "owner": "Speaker 2",
        "dueDate": "Not specified",
        "status": "pending"
      }
    ],
    "metadata": {
      "transcriptionProvider": "mock",
      "insightsMode": "fallback"
    }
  }
}
```

## Suggested Internal Architecture

### HTTP layer

- Express or FastAPI
- file upload handling
- validation
- response normalization

### Orchestration layer

- create job
- store metadata
- decide which provider/pipeline to use
- update job status

### Providers

- transcription provider interface
- insights provider interface

Examples:

- `MockTranscriptionProvider`
- `WhisperLocalTranscriptionProvider`
- `AssemblyAiTranscriptionProvider`
- `FallbackInsightsProvider`
- `OpenAiInsightsProvider`

### Storage

Start simple:

- in-memory or file-based jobs for local development

Later:

- PostgreSQL for jobs and metadata
- object storage for uploaded audio

## MVP Implementation Order

1. Health endpoint
2. Upload endpoint
3. Job model and in-memory store
4. Mock transcription provider
5. Fallback insights generator
6. Polling endpoint for job status
7. Normalize transcript/speaker/action response
8. Whisper local provider
9. Optional third-party provider switching via env

## Environment Variables

Expected examples:

```env
PORT=4100
HOST=127.0.0.1
DEFAULT_TRANSCRIPTION_PROVIDER=mock
DEFAULT_INSIGHTS_PROVIDER=fallback
WHISPER_MODEL=base
ASSEMBLYAI_API_KEY=
OPENAI_API_KEY=
```

## Security Notes

- never commit real `.env` files
- rotate any key that has ever been pasted into chat or shared
- keep provider keys only in this backend
- never expose provider secrets to frontend apps

## Next Step

Current scaffold included in this repo:

- Node.js + Express service base
- `GET /health`
- `GET /transcriptions`
- `GET /transcriptions/:id`
- `POST /transcriptions`
- in-memory job store
- provider abstraction for transcription
- provider abstraction for insights
- local fallback insights provider
- mock transcription provider
- placeholder whisper-local provider

## Project Structure

```text
audio-intelligence-api/
├── src/
│   ├── app.js
│   ├── server.js
│   ├── config/
│   │   └── env.js
│   ├── controllers/
│   │   └── transcriptionController.js
│   ├── middlewares/
│   │   └── errorMiddleware.js
│   ├── providers/
│   │   ├── insights/
│   │   │   ├── fallbackInsightsProvider.js
│   │   │   └── index.js
│   │   └── transcription/
│   │       ├── mockTranscriptionProvider.js
│   │       ├── whisperLocalTranscriptionProvider.js
│   │       ├── assemblyAiTranscriptionProvider.js
│   │       └── index.js
│   ├── routes/
│   │   └── transcriptionRoutes.js
│   ├── services/
│   │   └── transcriptionService.js
│   └── store/
│       └── jobStore.js
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Best Practices Used

- `app.js` and `server.js` are separated so the app can be tested without binding a port
- controllers are thin and delegate orchestration to services
- providers are isolated behind selector files so you can swap vendors later
- the job store is isolated from HTTP code to make persistence migration easier
- env configuration is centralized in one module
- secrets are excluded from git and documented through `.env.example`
- fallback insights are implemented as a provider, not hardcoded into routes
- provider files include explanatory comments so the intent stays readable

## Local Development

1. Copy env:

```bash
cp .env.example .env
```

2. Install dependencies:

```bash
npm install
```

3. Start the API:

```bash
npm run dev
```

Expected local URL:

```text
http://127.0.0.1:4100
```

## Immediate Next Build Step

Current default mode:

- `DEFAULT_TRANSCRIPTION_PROVIDER=mock`

That means the API already has a safe local development mode with no third-party dependency.

## Recommended Next Build Step

The repo now includes a first real local transcription provider in:

- `src/providers/transcription/whisperLocalTranscriptionProvider.js`

### How whisper-local works

The current implementation expects a local `whisper.cpp` style CLI binary.

Environment variables used:

```env
DEFAULT_TRANSCRIPTION_PROVIDER=whisper-local
WHISPER_BINARY=whisper-cli
WHISPER_MODEL_PATH=/absolute/path/to/your/model.bin
WHISPER_MODEL=base
```

What it does:

1. saves the uploaded audio to a temp file
2. runs the local whisper binary
3. reads the generated JSON
4. normalizes the transcript into this API format
5. deletes temp files

Current limitation:

- real transcription works
- speaker diarization does not yet exist in local mode
- all transcript text is currently assigned to `Speaker 1`

After that, the API will be able to return:

- real local transcript
- speaker metadata when available
- fallback summary/actions even if premium insight providers are unavailable

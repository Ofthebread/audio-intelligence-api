import { env } from '../../config/env.js';
import { mockTranscriptionProvider } from './mockTranscriptionProvider.js';
import { whisperLocalTranscriptionProvider } from './whisperLocalTranscriptionProvider.js';
import { assemblyAiTranscriptionProvider } from './assemblyAiTranscriptionProvider.js';

// This selector keeps provider choice in one place.
// The rest of the app should not care whether transcription comes from
// mock data, a local engine, or a third-party API.
export function getTranscriptionProvider() {
    if (env.defaultTranscriptionProvider === 'mock') {
        return mockTranscriptionProvider;
    }

    if (env.defaultTranscriptionProvider === 'whisper-local') {
        return whisperLocalTranscriptionProvider;
    }

    if (env.defaultTranscriptionProvider === 'assemblyai') {
        return assemblyAiTranscriptionProvider;
    }

    const error = new Error(
        `Unsupported transcription provider: ${env.defaultTranscriptionProvider}`,
    );
    error.status = 500;
    throw error;
}

import { env } from '../../config/env.js';

// AssemblyAI remains optional.
// We keep this provider so the service can still support third parties later
// without changing the rest of the app.
export const assemblyAiTranscriptionProvider = {
    async transcribe() {
        if (!env.assemblyAiApiKey) {
            const error = new Error(
                'ASSEMBLYAI_API_KEY is missing. Add it to .env or switch providers.',
            );
            error.status = 400;
            throw error;
        }

        const error = new Error(
            'AssemblyAI provider is not implemented in this repo yet.',
        );
        error.status = 501;
        throw error;
    },
};

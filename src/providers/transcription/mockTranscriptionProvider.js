// This provider exists so the API can run end-to-end without any external service.
// It is useful while building routes, storage, job lifecycle, and frontend integration.
export const mockTranscriptionProvider = {
    async transcribe({ title, language, file }) {
        return {
            transcript: [
                {
                    id: 't1',
                    speaker: 'Speaker 1',
                    timestamp: '00:02',
                    text: `Mock transcript for "${title || 'Untitled audio'}".`,
                    start: 2000,
                    end: 7000,
                },
                {
                    id: 't2',
                    speaker: 'Speaker 2',
                    timestamp: '00:08',
                    text: `The uploaded file is "${file.originalname}" and the language hint is "${language || 'not provided'}".`,
                    start: 8000,
                    end: 15000,
                },
            ],
            speakerStats: [
                {
                    speaker: 'Speaker 1',
                    speakingTime: '00:05',
                    contributions: 1,
                },
                {
                    speaker: 'Speaker 2',
                    speakingTime: '00:07',
                    contributions: 1,
                },
            ],
            speakerAnalysis: {
                mode: 'mock',
                note: 'This is mock transcription data used for local development.',
                count: 2,
            },
            metadata: {
                transcriptionProvider: 'mock',
            },
        };
    },
};

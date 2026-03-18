import { jobStore } from '../store/jobStore.js';
import { getInsightsProvider } from '../providers/insights/index.js';
import { getTranscriptionProvider } from '../providers/transcription/index.js';

export const transcriptionService = {
    getAllJobs() {
        return jobStore.getAll();
    },

    getJobById(id) {
        return jobStore.getById(id);
    },

    async createAndProcessJob(input) {
        const job = jobStore.create(input);

        jobStore.update(job.id, {
            status: 'processing',
            processingStartedAt: new Date().toISOString(),
        });

        const transcriptionProvider = getTranscriptionProvider();
        const transcriptionResult = await transcriptionProvider.transcribe({
            title: job.title,
            language: job.language,
            file: input.file,
        });

        const insightsProvider = getInsightsProvider();
        const insightsResult = await insightsProvider.generate({
            title: job.title,
            transcript: transcriptionResult.transcript,
        });

        return jobStore.update(job.id, {
            status: 'completed',
            transcript: transcriptionResult.transcript,
            speakerStats: transcriptionResult.speakerStats || [],
            speakerAnalysis: transcriptionResult.speakerAnalysis || null,
            summary: insightsResult.summary,
            actions: insightsResult.actions || [],
            metadata: {
                transcriptionProvider:
                    transcriptionResult.metadata?.transcriptionProvider || null,
                insightsMode: insightsResult.metadata?.insightsMode || null,
            },
            processedAt: new Date().toISOString(),
        });
    },
};

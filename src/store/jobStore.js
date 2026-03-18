import { randomUUID } from 'crypto';

const jobs = [];

function createBaseJob({ title, language, file }) {
    return {
        id: randomUUID(),
        title: title?.trim() || 'Untitled audio',
        language: language || '',
        status: 'queued',
        createdAt: new Date().toISOString(),
        file: {
            originalName: file.originalname,
            mimeType: file.mimetype,
            sizeBytes: file.size,
        },
        transcript: [],
        speakerStats: [],
        speakerAnalysis: null,
        summary: null,
        actions: [],
        metadata: {
            transcriptionProvider: null,
            insightsMode: null,
        },
    };
}

export const jobStore = {
    create(input) {
        const job = createBaseJob(input);
        jobs.push(job);
        return job;
    },

    getAll() {
        return jobs;
    },

    getById(id) {
        return jobs.find((job) => job.id === id) || null;
    },

    update(id, updates) {
        const job = jobs.find((item) => item.id === id);

        if (!job) return null;

        Object.assign(job, updates);
        return job;
    },
};

import { transcriptionService } from '../services/transcriptionService.js';
import { env } from '../config/env.js';

export const transcriptionController = {
    listJobs(req, res) {
        const jobs = transcriptionService.getAllJobs();

        res.status(200).json({
            ok: true,
            data: jobs,
        });
    },

    getJobById(req, res) {
        const { id } = req.params;
        const job = transcriptionService.getJobById(id);

        if (!job) {
            return res.status(404).json({
                ok: false,
                message: 'Transcription job not found',
            });
        }

        res.status(200).json({
            ok: true,
            data: job,
        });
    },

    async createJob(req, res, next) {
        try {
            const { title = 'Untitled audio', language = env.defaultLanguage } = req.body;

            if (!req.file) {
                return res.status(400).json({
                    ok: false,
                    message: 'Audio file is required',
                });
            }

            const job = await transcriptionService.createAndProcessJob({
                title,
                language,
                file: req.file,
            });

            res.status(201).json({
                ok: true,
                message: 'Transcription job created',
                data: job,
            });
        } catch (error) {
            next(error);
        }
    },
};

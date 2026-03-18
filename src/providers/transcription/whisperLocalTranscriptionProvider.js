import { execFile } from 'child_process';
import { promisify } from 'util';
import { access, mkdtemp, readFile, readdir, rm, writeFile } from 'fs/promises';
import { constants } from 'fs';
import { extname, join } from 'path';
import { tmpdir } from 'os';
import { env } from '../../config/env.js';

const execFileAsync = promisify(execFile);
const DIRECTLY_SUPPORTED_EXTENSIONS = new Set(['.flac', '.mp3', '.ogg', '.wav']);
const DEFAULT_MIXED_LANGUAGE_TERMS = [
    'deadline',
    'project',
    'product',
    'customer',
    'sync',
    'roadmap',
    'backlog',
    'release',
    'sprint',
    'review',
    'follow-up',
    'team',
    'owner',
    'risk',
    'blocker',
    'delivery',
    'launch',
    'marketing',
    'design',
    'engineering',
    'frontend',
    'backend',
    'API',
];

function toTimestamp(milliseconds = 0) {
    const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function getAudioExtension(file) {
    // We keep the original extension when possible because local speech tools
    // often infer the input type from the filename.
    return extname(file.originalname || '').toLowerCase() || '.webm';
}

function normalizeWhisperJson(payload) {
    // whisper.cpp JSON output can vary depending on the binary version.
    // This helper accepts several common shapes so the provider is less brittle.
    if (Array.isArray(payload?.transcription)) {
        return payload.transcription.map((segment, index) => ({
            id: `t${index + 1}`,
            speaker: 'Speaker 1',
            timestamp: toTimestamp(segment.offsets?.from ?? 0),
            text: segment.text?.trim() || '',
            start: segment.offsets?.from ?? 0,
            end: segment.offsets?.to ?? segment.offsets?.from ?? 0,
        }));
    }

    if (Array.isArray(payload?.segments)) {
        return payload.segments.map((segment, index) => ({
            id: `t${index + 1}`,
            speaker: 'Speaker 1',
            timestamp: toTimestamp((segment.start ?? 0) * 1000),
            text: segment.text?.trim() || '',
            start: (segment.start ?? 0) * 1000,
            end: (segment.end ?? segment.start ?? 0) * 1000,
        }));
    }

    if (payload?.text) {
        return [
            {
                id: 't1',
                speaker: 'Speaker 1',
                timestamp: '00:00',
                text: payload.text.trim(),
                start: 0,
                end: 0,
            },
        ];
    }

    const error = new Error(
        'Whisper local provider could not understand the JSON output format.',
    );
    error.status = 500;
    throw error;
}

function buildSpeakerStats(transcript) {
    const speakingTimeMs = transcript.reduce((total, entry) => {
        return total + Math.max(0, (entry.end ?? 0) - (entry.start ?? 0));
    }, 0);

    return [
        {
            speaker: 'Speaker 1',
            speakingTime: toTimestamp(speakingTimeMs),
            contributions: transcript.length,
        },
    ];
}

function needsConversion(extension) {
    return !DIRECTLY_SUPPORTED_EXTENSIONS.has(extension);
}

function buildWhisperPrompt({ title, language }) {
    const normalizedTitle = title?.trim();
    const promptParts = [];

    if (language === 'es') {
        promptParts.push(
            'Esta reunion es principalmente en espanol, pero puede incluir terminos de producto, negocio y tecnologia en ingles.',
        );
        promptParts.push(
            'Mantén los nombres propios, proyectos, equipos y palabras en ingles tal como se pronuncian.',
        );
    }

    if (normalizedTitle) {
        promptParts.push(`Titulo de la reunion: ${normalizedTitle}.`);
    }

    promptParts.push(
        `Terminos frecuentes: ${DEFAULT_MIXED_LANGUAGE_TERMS.join(', ')}.`,
    );

    return promptParts.join(' ');
}

async function convertAudioToWav({ inputPath, outputPath }) {
    // Browser recordings often arrive as webm. whisper-cli cannot read that
    // directly, so we convert it to mono 16 kHz WAV first.
    const args = [
        '-y',
        '-i',
        inputPath,
        '-ar',
        '16000',
        '-ac',
        '1',
        '-c:a',
        'pcm_s16le',
        outputPath,
    ];

    try {
        await execFileAsync(env.ffmpegBinary, args);
    } catch (error) {
        if (error.code === 'ENOENT') {
            const notFoundError = new Error(
                `FFmpeg binary "${env.ffmpegBinary}" was not found. Install ffmpeg or update FFMPEG_BINARY in .env.`,
            );
            notFoundError.status = 500;
            throw notFoundError;
        }

        const processError = new Error(
            error.stderr?.trim() ||
                error.stdout?.trim() ||
                error.message ||
                'FFmpeg could not convert the uploaded audio to WAV.',
        );
        processError.status = 500;
        throw processError;
    }
}

async function prepareAudioInput({ file, workingDir }) {
    const originalExtension = getAudioExtension(file);
    const originalPath = join(workingDir, `input${originalExtension}`);

    await writeFile(originalPath, file.buffer);

    if (!needsConversion(originalExtension)) {
        return originalPath;
    }

    const wavPath = join(workingDir, 'input-converted.wav');
    await convertAudioToWav({
        inputPath: originalPath,
        outputPath: wavPath,
    });

    return wavPath;
}

async function runWhisperCli({ audioPath, outputPrefix, language, title }) {
    // We use whisper.cpp style flags because it is one of the simplest local
    // setups for a personal project. The binary path and model path stay
    // configurable through env vars.
    if (!env.whisperModelPath) {
        const error = new Error(
            'WHISPER_MODEL_PATH is missing. Point it to your local whisper model file before using whisper-local.',
        );
        error.status = 400;
        throw error;
    }

    const prompt = buildWhisperPrompt({
        title,
        language,
    });

    const args = [
        '-m',
        env.whisperModelPath,
        '-f',
        audioPath,
        '-oj',
        '-of',
        outputPrefix,
        '-sow',
        '-mc',
        '256',
        '--prompt',
        prompt,
        '--carry-initial-prompt',
    ];

    if (language === 'auto') {
        args.push('-l', 'auto');
    } else if (language) {
        args.push('-l', language);
    }

    try {
        await execFileAsync(env.whisperBinary, args);
    } catch (error) {
        if (error.code === 'ENOENT') {
            const notFoundError = new Error(
                `Whisper binary "${env.whisperBinary}" was not found. Install whisper.cpp or update WHISPER_BINARY in .env.`,
            );
            notFoundError.status = 500;
            throw notFoundError;
        }

        const processError = new Error(
            error.stderr?.trim() ||
                error.stdout?.trim() ||
                error.message ||
                'Whisper local transcription command failed.',
        );
        processError.status = 500;
        throw processError;
    }
}

async function findWhisperJsonOutput({ workingDir, outputPrefix }) {
    const primaryPath = `${outputPrefix}.json`;

    try {
        await access(primaryPath, constants.F_OK);
        return primaryPath;
    } catch {
        const files = await readdir(workingDir);
        const jsonFileName = files.find((fileName) => fileName.endsWith('.json'));

        if (jsonFileName) {
            return join(workingDir, jsonFileName);
        }
    }

    const error = new Error(
        'Whisper finished without producing a JSON transcript file, even after preparing the audio input.',
    );
    error.status = 500;
    throw error;
}

export const whisperLocalTranscriptionProvider = {
    async transcribe({ file, language, title }) {
        const workingDir = await mkdtemp(join(tmpdir(), 'audio-intelligence-'));
        const outputPrefix = join(workingDir, 'transcript');

        try {
            const audioPath = await prepareAudioInput({
                file,
                workingDir,
            });

            await runWhisperCli({
                audioPath,
                outputPrefix,
                language,
                title,
            });

            const jsonPath = await findWhisperJsonOutput({
                workingDir,
                outputPrefix,
            });
            const rawJson = await readFile(jsonPath, 'utf8');
            const parsedJson = JSON.parse(rawJson);
            const transcript = normalizeWhisperJson(parsedJson);

            return {
                transcript,
                speakerStats: buildSpeakerStats(transcript),
                speakerAnalysis: {
                    mode: 'estimated',
                    note: 'Local Whisper transcription is working, but speaker diarization is not implemented yet. All text is assigned to Speaker 1 for now.',
                    count: 1,
                },
                metadata: {
                    transcriptionProvider: 'whisper-local',
                },
            };
        } finally {
            // Temp files should always be removed so repeated runs do not pollute
            // the machine or leak uploaded audio.
            await rm(workingDir, {
                recursive: true,
                force: true,
            });
        }
    },
};

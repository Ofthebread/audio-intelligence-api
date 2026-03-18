import dotenv from 'dotenv';

dotenv.config();

export const env = {
    port: process.env.PORT || 4100,
    host: process.env.HOST || '127.0.0.1',
    clientUrl: process.env.CLIENT_URL || 'http://127.0.0.1:5173',
    defaultLanguage: process.env.DEFAULT_LANGUAGE || 'es',
    defaultTranscriptionProvider:
        process.env.DEFAULT_TRANSCRIPTION_PROVIDER || 'mock',
    defaultInsightsProvider: process.env.DEFAULT_INSIGHTS_PROVIDER || 'fallback',
    whisperBinary: process.env.WHISPER_BINARY || 'whisper-cli',
    ffmpegBinary: process.env.FFMPEG_BINARY || '/opt/homebrew/bin/ffmpeg',
    whisperModelPath: process.env.WHISPER_MODEL_PATH || '',
    assemblyAiApiKey: process.env.ASSEMBLYAI_API_KEY || '',
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    whisperModel: process.env.WHISPER_MODEL || 'base',
};

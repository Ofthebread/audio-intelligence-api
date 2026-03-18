import { env } from '../../config/env.js';
import { fallbackInsightsProvider } from './fallbackInsightsProvider.js';

export function getInsightsProvider() {
    if (env.defaultInsightsProvider === 'fallback') {
        return fallbackInsightsProvider;
    }

    const error = new Error(
        `Unsupported insights provider: ${env.defaultInsightsProvider}`,
    );
    error.status = 500;
    throw error;
}

const KEY_POINT_KEYWORDS = [
    'importante',
    'prioridad',
    'objetivo',
    'plan',
    'plazo',
    'fecha',
    'cliente',
    'usuarios',
    'métrica',
    'ingresos',
    'crecimiento',
    'diseño',
    'ingeniería',
    'producto',
    'presupuesto',
    'alcance',
    'entrega',
    'feedback',
    'actualización',
    'timeline',
    'deadline',
    'launch',
    'riesgo',
    'bloqueo',
    'problema',
];

const DECISION_KEYWORDS = [
    'decid',
    'acord',
    'quedamos',
    'vamos a',
    'se hará',
    'se va a',
    'we will',
    "let's",
];

const RISK_KEYWORDS = [
    'riesgo',
    'bloqueo',
    'problema',
    'incidencia',
    'dependencia',
    'retraso',
    'delay',
    'issue',
    'blocker',
];

const ACTION_KEYWORDS = [
    'voy a',
    'vamos a',
    'hay que',
    'tenemos que',
    'deberíamos',
    'debo',
    'toca',
    'siguiente paso',
    'seguimiento',
    'preparar',
    'revisar',
    'enviar',
    'definir',
    'cerrar',
    'actualizar',
    'confirmar',
    'documentar',
    'follow up',
    'next step',
    'action',
];

const ACTION_WEAK_PATTERNS = [
    'estaría bien',
    'sería bueno',
    'podríamos',
    'habría que ver',
    'ya veremos',
    'a futuro',
    'más adelante',
];

const LOW_SIGNAL_STARTS = [
    'hola',
    'buenas',
    'gracias',
    'vale',
    'ok',
    'okay',
    'bueno',
    'pues',
    'a ver',
    'so',
    'well',
    'right',
];

function uniqueStrings(values) {
    return [...new Set(values.filter(Boolean))];
}

function normalizeWhitespace(text = '') {
    return text.replace(/\s+/g, ' ').trim();
}

function tokenize(text = '') {
    return normalizeWhitespace(text)
        .toLowerCase()
        .replace(/[^a-z0-9áéíóúüñ\s]/g, ' ')
        .split(/\s+/)
        .filter((token) => token.length > 2);
}

function splitIntoSentences(text = '') {
    return normalizeWhitespace(text)
        .split(/(?<=[.!?])\s+/)
        .map((sentence) => sentence.trim())
        .filter(Boolean);
}

function includesKeyword(text, keywords) {
    const lowerText = text.toLowerCase();
    return keywords.some((keyword) => lowerText.includes(keyword));
}

function buildTranscriptBlocks(transcript) {
    const blocks = [];
    let currentBlock = null;

    transcript.forEach((entry) => {
        const text = normalizeWhitespace(entry.text);

        if (!text) {
            return;
        }

        if (!currentBlock) {
            currentBlock = {
                entries: [entry],
                text,
                speakers: new Set([entry.speaker || 'Unassigned']),
            };
            return;
        }

        const shouldStartNewBlock =
            currentBlock.entries.length >= 3 || currentBlock.text.length + text.length > 320;

        if (shouldStartNewBlock) {
            blocks.push(currentBlock);
            currentBlock = {
                entries: [entry],
                text,
                speakers: new Set([entry.speaker || 'Unassigned']),
            };
            return;
        }

        currentBlock.entries.push(entry);
        currentBlock.text = `${currentBlock.text} ${text}`;
        currentBlock.speakers.add(entry.speaker || 'Unassigned');
    });

    if (currentBlock) {
        blocks.push(currentBlock);
    }

    return blocks.map((block) => ({
        ...block,
        speakers: [...block.speakers],
    }));
}

function scoreBlock(block, index) {
    const text = normalizeWhitespace(block.text);
    const lowerText = text.toLowerCase();
    const tokens = tokenize(text);
    let score = 0;

    score += Math.min(tokens.length, 24);

    if (tokens.length >= 10) {
        score += 4;
    }

    if (/\b\d+\b/.test(text)) {
        score += 2;
    }

    if (LOW_SIGNAL_STARTS.some((prefix) => lowerText.startsWith(prefix))) {
        score -= 8;
    }

    KEY_POINT_KEYWORDS.forEach((keyword) => {
        if (lowerText.includes(keyword)) {
            score += 3;
        }
    });

    score += Math.max(0, 3 - index);

    return score;
}

function cleanSummaryText(text, maxWords = 20) {
    const cleaned = normalizeWhitespace(text)
        .replace(/^(hola|buenas|gracias|vale|ok|okay|bueno|pues|a ver)\s*,?\s*/i, '')
        .replace(/^(yo creo que|creo que|diría que|diria que|me parece que|la idea es que)\s+/i, '')
        .trim();

    const words = cleaned.split(' ').filter(Boolean);
    const shortened = maxWords && words.length > maxWords ? `${words.slice(0, maxWords).join(' ')}...` : cleaned;

    if (!shortened) {
        return '';
    }

    const normalized = shortened.charAt(0).toUpperCase() + shortened.slice(1);
    return normalized.endsWith('.') ? normalized : `${normalized}.`;
}

function textSimilarity(left, right) {
    const leftTokens = new Set(tokenize(left));
    const rightTokens = new Set(tokenize(right));

    if (leftTokens.size === 0 || rightTokens.size === 0) {
        return 0;
    }

    let overlap = 0;
    leftTokens.forEach((token) => {
        if (rightTokens.has(token)) {
            overlap += 1;
        }
    });

    return overlap / Math.min(leftTokens.size, rightTokens.size);
}

function pickTopBlockTexts(blocks, limit, { keywords = null, filter = null, maxWords = 20 } = {}) {
    const ranked = blocks
        .filter((block) => (keywords ? includesKeyword(block.text, keywords) : true))
        .filter((block) => (filter ? filter(block) : true))
        .map((block, index) => ({
            text: cleanSummaryText(block.text, maxWords),
            score: scoreBlock(block, index),
            block,
        }))
        .filter((item) => item.text.length >= 20)
        .sort((left, right) => right.score - left.score);

    const selected = [];

    ranked.forEach((item) => {
        const isTooSimilar = selected.some((existing) => {
            return textSimilarity(existing.text, item.text) >= 0.7;
        });

        if (!isTooSimilar && selected.length < limit) {
            selected.push(item);
        }
    });

    return selected;
}

function collectCandidateSentences(transcript) {
    return transcript.flatMap((entry) => splitIntoSentences(entry.text));
}

function extractProjectName(text) {
    const quoted = text.match(/["“”']([^"“”']{3,})["“”']/);
    if (quoted?.[1]) {
        return quoted[1].trim();
    }

    const named = text.match(/proyecto\s+([a-z0-9_-]+)/i);
    return named?.[1] ? named[1].trim() : null;
}

function extractDate(text) {
    const writtenDate = text.match(/\b(\d{1,2}\s+de\s+[a-záéíóúñ]+)\b/i);
    if (writtenDate?.[1]) {
        return writtenDate[1].trim();
    }

    const numericDate = text.match(/\b(\d{1,2}[\/\-.]\d{1,2}(?:[\/\-.]\d{2,4})?)\b/);
    return numericDate?.[1] ? numericDate[1].trim() : null;
}

function extractExplicitKeyPointsFromSentence(sentence) {
    const text = normalizeWhitespace(sentence);
    const lowerText = text.toLowerCase();
    const projectName = extractProjectName(text);
    const date = extractDate(text);
    const points = [];

    if ((lowerText.includes('deadline') || lowerText.includes('plazo') || lowerText.includes('fecha límite') || lowerText.includes('fecha limite')) && date) {
        points.push(
            projectName
                ? `Fecha limite del ${date} para el proyecto ${projectName}.`
                : `Hay una fecha limite fijada para el ${date}.`
        );
    }

    if (lowerText.includes('dependenc') || lowerText.includes('depende de') || lowerText.includes('dependemos') || lowerText.includes('aplicaciones')) {
        points.push(
            lowerText.includes('varias aplicaciones')
                ? 'El proyecto depende de varias aplicaciones.'
                : 'Existen dependencias que pueden afectar la entrega.'
        );
    }

    if (lowerText.includes('riesgo') || lowerText.includes('bloqueo') || lowerText.includes('retraso')) {
        points.push('Hay riesgos o bloqueos que pueden impactar el proyecto.');
    }


    if (projectName && lowerText.includes('cliente')) {
        points.push(`El proyecto ${projectName} afecta al equipo o al contexto de cliente.`);
    }

    return points;
}

function extractKeyPoints(transcript, blocks, limit = 4) {
    const explicit = [];

    collectCandidateSentences(transcript).forEach((sentence) => {
        const points = extractExplicitKeyPointsFromSentence(sentence);
        points.forEach((point) => {
            explicit.push(point);
        });
    });

    const explicitUnique = [];
    explicit.forEach((point) => {
        const isTooSimilar = explicitUnique.some((existing) => textSimilarity(existing, point) >= 0.7);
        if (!isTooSimilar && explicitUnique.length < limit) {
            explicitUnique.push(point);
        }
    });

    if (explicitUnique.length > 0) {
        return explicitUnique.slice(0, limit);
    }

    const fallback = pickTopBlockTexts(blocks, limit, {
        maxWords: 14,
    }).map((item) => item.text);

    const combined = [...explicitUnique];
    fallback.forEach((point) => {
        const isTooSimilar = combined.some((existing) => textSimilarity(existing, point) >= 0.7);
        if (!isTooSimilar && combined.length < limit) {
            combined.push(point);
        }
    });

    return combined;
}

function isStrongActionBlock(block) {
    const text = normalizeWhitespace(block.text).toLowerCase();

    if (ACTION_WEAK_PATTERNS.some((pattern) => text.includes(pattern))) {
        return false;
    }

    const hasActionKeyword = includesKeyword(text, ACTION_KEYWORDS);
    const hasConcreteSignal = /\b(voy a|vamos a|hay que|tenemos que|debo|deberíamos|preparar|revisar|enviar|definir|cerrar|actualizar|confirmar|documentar)\b/.test(text);

    return hasActionKeyword && hasConcreteSignal;
}

function pickActionOwner(block) {
    const firstEntry = block.entries[0];
    const text = normalizeWhitespace(block.text).toLowerCase();

    if (/\b(voy a|debo)\b/.test(text)) {
        return firstEntry?.speaker || 'Unassigned';
    }

    if (/\b(vamos a|tenemos que|hay que)\b/.test(text)) {
        return 'Team';
    }

    return block.speakers[0] || 'Unassigned';
}

function buildOverview(title, keyPoints, decisions, risks, actions) {
    const parts = [`Resumen de "${title}".`];

    if (keyPoints.length > 0) {
        parts.push(`Se identificaron ${keyPoints.length} puntos clave del seguimiento.`);
    }

    if (decisions.length > 0) {
        parts.push(`Se detectaron ${decisions.length} decisiones relevantes.`);
    }

    if (risks.length > 0) {
        parts.push(`También aparecieron ${risks.length} riesgos o bloqueos.`);
    }

    if (actions.length > 0) {
        parts.push(`Además, se propusieron ${actions.length} próximos pasos.`);
    }

    return parts.join(' ');
}

export const fallbackInsightsProvider = {
    async generate({ title, transcript }) {
        const cleanTranscript = transcript.filter((entry) => entry.text?.trim());
        const blocks = buildTranscriptBlocks(cleanTranscript);

        const keyPoints = extractKeyPoints(cleanTranscript, blocks, 4);

        const decisions = pickTopBlockTexts(blocks, 3, {
            keywords: DECISION_KEYWORDS,
            maxWords: 18,
        }).map((item) => item.text);

        const risks = pickTopBlockTexts(blocks, 3, {
            keywords: RISK_KEYWORDS,
            maxWords: 18,
        }).map((item) => item.text);

        const actions = pickTopBlockTexts(blocks, 5, {
            keywords: ACTION_KEYWORDS,
            filter: isStrongActionBlock,
            maxWords: 16,
        }).map((item, index) => ({
            id: `a${index + 1}`,
            text: item.text,
            owner: pickActionOwner(item.block),
            dueDate: 'Not specified',
            status: 'pending',
        }));

        return {
            summary: {
                overview: buildOverview(title, keyPoints, decisions, risks, actions),
                keyPoints,
                decisions,
                risks,
            },
            actions:
                actions.length > 0
                    ? actions
                    : [
                          {
                              id: 'a1',
                              text: 'Review the transcript and assign concrete next steps.',
                              owner: 'Unassigned',
                              dueDate: 'Not specified',
                              status: 'pending',
                          },
                      ],
            metadata: {
                insightsMode: 'fallback',
            },
        };
    },
};

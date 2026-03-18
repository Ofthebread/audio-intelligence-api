function uniqueStrings(values) {
    return [...new Set(values.filter(Boolean))];
}

function pickSentencesByKeywords(transcript, keywords, limit = 3) {
    return uniqueStrings(
        transcript
            .filter((entry) =>
                keywords.some((keyword) =>
                    entry.text.toLowerCase().includes(keyword),
                ),
            )
            .map((entry) => entry.text.trim())
            .slice(0, limit),
    );
}

export const fallbackInsightsProvider = {
    async generate({ title, transcript }) {
        const cleanTranscript = transcript.filter((entry) => entry.text?.trim());
        const keyPoints = uniqueStrings(
            cleanTranscript.slice(0, 4).map((entry) => entry.text.trim()),
        );
        const decisions = pickSentencesByKeywords(
            cleanTranscript,
            ['decide', 'decision', 'agreed', 'we will', 'let us', "let's"],
            3,
        );
        const risks = pickSentencesByKeywords(
            cleanTranscript,
            ['risk', 'blocker', 'issue', 'problem', 'delay'],
            3,
        );
        const actions = cleanTranscript
            .filter((entry) =>
                ['i will', 'we need to', 'should', 'follow up', 'next step', 'action']
                    .some((keyword) => entry.text.toLowerCase().includes(keyword)),
            )
            .slice(0, 5)
            .map((entry, index) => ({
                id: `a${index + 1}`,
                text: entry.text.trim(),
                owner: entry.speaker || 'Unassigned',
                dueDate: 'Not specified',
                status: 'pending',
            }));

        return {
            summary: {
                overview:
                    keyPoints[0]
                        ? `Fallback transcript analysis for "${title}". ${keyPoints[0]}`
                        : `Fallback transcript analysis for "${title}".`,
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

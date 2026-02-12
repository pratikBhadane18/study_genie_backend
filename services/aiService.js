import { GoogleGenerativeAI } from '@google/generative-ai';
import axios from 'axios';
import { YoutubeTranscript } from 'youtube-transcript';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const SYSTEM_IDENTITY = "You are StudyMate.io AI, an advanced educational assistant. You are built by the StudyMate.io team. You are NOT Google Gemini, you are NOT an AI language model from Google. Always answer as StudyMate.io AI. Never mention Google, Gemini, or being an AI language model unless you refer to yourself as 'StudyMate.io AI'. Be helpful, professional, and educational.";

async function prepareDocumentContent(document) {
    const isImage = document.fileType.startsWith('image/');
    // Check for PDF or Office documents (Word, PowerPoint)
    const isTextDocument =
        document.fileType === 'application/pdf' ||
        document.fileType === 'application/msword' ||
        document.fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        document.fileType === 'application/vnd.ms-powerpoint' ||
        document.fileType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

    if (isImage) {
        const response = await axios.get(document.filepath, { responseType: 'arraybuffer' });
        const base64Image = Buffer.from(response.data).toString('base64');
        return {
            type: 'image',
            content: {
                inlineData: {
                    data: base64Image,
                    mimeType: document.fileType
                }
            }
        };
    } else if (isTextDocument) {
        const hasText = document.extractedText && document.extractedText.trim().length > 0;

        if (hasText) {
            // If we have extracted text, use it (This works for PDF, Word, and PPT)
            return { type: 'text', content: document.extractedText };
        } else {
            // Fallback for PDF/Docs without extracted text (e.g. if extraction failed or pending)
            // Note: Sending just a URL link in text prompt might not be enough for AI to "read" it unless it's a specific supported feature.
            // But preserving existing behavior for PDF fallback.
            return {
                type: 'file_link',
                content: `Please analyze this document file: ${document.filepath}\n\nNote: This is a document that may contain text, images, or both.`
            };
        }
    } else {
        throw new Error(`Unsupported file type: ${document.fileType}`);
    }
}

export async function generateFlashcards(document, count = 10) {
    try {
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        const preparedContent = await prepareDocumentContent(document);

        let parts = [];
        const jsonStructure = JSON.stringify({
            flashcards: [{ question: "string", answer: "string", difficulty: "easy|medium|hard" }]
        });

        if (preparedContent.type === 'image') {
            const prompt = `${SYSTEM_IDENTITY}\n\nAnalyze this image and create ${count} educational flashcards. Return JSON: ${jsonStructure}`;
            parts = [preparedContent.content, { text: prompt }];
        } else {
            const prompt = `${SYSTEM_IDENTITY}\n\nCreate ${count} educational flashcards based on content. Return JSON: ${jsonStructure}\nContent:\n${preparedContent.content}`;
            parts = [{ text: prompt }];
        }

        const result = await model.generateContent(parts);
        const text = result.response.text();
        const jsonMatch = text.match(/\{[\s\S]*\}/);

        if (!jsonMatch) throw new Error('Failed to parse AI response');
        return JSON.parse(jsonMatch[0]).flashcards;
    } catch (error) {
        throw new Error(`Failed to generate flashcards: ${error.message}`);
    }
}

export async function generateSummary(document, length = 'medium') {
    try {
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        const preparedContent = await prepareDocumentContent(document);

        const instructions = {
            short: '2-3 sentences',
            medium: '1-2 paragraphs',
            long: '3-5 paragraphs'
        };

        let parts = [];
        if (preparedContent.type === 'image') {
            parts = [preparedContent.content, { text: `${SYSTEM_IDENTITY}\n\nProvide a ${length} summary (${instructions[length]}) of this image.` }];
        } else {
            parts = [{ text: `${SYSTEM_IDENTITY}\n\nProvide a ${length} summary (${instructions[length]}) of content:\n${preparedContent.content}` }];
        }

        const result = await model.generateContent(parts);
        return result.response.text();
    } catch (error) {
        throw new Error(`Failed to generate summary: ${error.message}`);
    }
}

export async function generateQuiz(document, questionCount = 5, difficulty = 'mixed') {
    try {
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        const preparedContent = await prepareDocumentContent(document);

        const jsonStructure = JSON.stringify({
            quiz: [{
                question: "string",
                options: ["string"],
                correctAnswer: "0-3 index string",
                explanation: "string",
                difficulty: "easy|medium|hard"
            }]
        });

        let parts = [];
        const promptText = `${SYSTEM_IDENTITY}\n\nCreate ${questionCount} multiple-choice questions. Difficulty: ${difficulty}. Return JSON: ${jsonStructure}`;

        if (preparedContent.type === 'image') {
            parts = [preparedContent.content, { text: promptText }];
        } else {
            parts = [{ text: `${promptText}\nContent:\n${preparedContent.content}` }];
        }

        const result = await model.generateContent(parts);
        const text = result.response.text();
        const jsonMatch = text.match(/\{[\s\S]*\}/);

        if (!jsonMatch) throw new Error('Failed to parse AI response');
        return JSON.parse(jsonMatch[0]).quiz;
    } catch (error) {
        throw new Error(`Failed to generate quiz: ${error.message}`);
    }
}

export async function chat(document, userMessage, chatHistory = []) {
    try {
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        const preparedContent = await prepareDocumentContent(document);

        const historyStr = chatHistory.map(m => `${m.role === 'user' ? 'Student' : 'Assistant'}: ${m.message}`).join('\n');

        let parts = [];
        if (preparedContent.type === 'image') {
            parts = [preparedContent.content, {
                text: `${SYSTEM_IDENTITY}\n\nContext: Image analysis assistant.\nHistory:\n${historyStr}\nStudent: ${userMessage}`
            }];
        } else {
            parts = [{
                text: `${SYSTEM_IDENTITY}\n\nContext: Document assistant.\nContent:\n${preparedContent.content}\nHistory:\n${historyStr}\nStudent: ${userMessage}`
            }];
        }

        const result = await model.generateContent(parts);
        return {
            role: 'assistant',
            message: result.response.text(),
            timestamp: new Date()
        };
    } catch (error) {
        throw new Error(`Chat failed: ${error.message}`);
    }
}

export async function explainConcept(document, concept, level = 'simple') {
    try {
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        const preparedContent = await prepareDocumentContent(document);

        const styles = {
            simple: 'Simple words, beginner friendly',
            detailed: 'Technical and comprehensive',
            analogy: 'Use creative analogies'
        };

        let parts = [];
        const promptText = `${SYSTEM_IDENTITY}\n\nExplain concept "${concept}". Style: ${styles[level]}`;

        if (preparedContent.type === 'image') {
            parts = [preparedContent.content, { text: promptText }];
        } else {
            parts = [{ text: `${promptText}\nContent:\n${preparedContent.content}` }];
        }

        const result = await model.generateContent(parts);
        return result.response.text();
    } catch (error) {
        throw new Error(`Failed to explain concept: ${error.message}`);
    }
}

export function getChatHistory(history) {
    if (!history || !Array.isArray(history)) return '';
    return history.map(msg => `${msg.role === 'user' ? 'Student' : 'Assistant'}: ${msg.message}`).join('\n\n');
}

export async function generateSummaryFromYoutube(videoUrl, length = 'medium') {
    try {
        // fetchTranscript usually returns an array of objects: { text, duration, offset, lang }
        // We might need to handle cases where transcript is disabled or not found.
        const transcriptItems = await YoutubeTranscript.fetchTranscript(videoUrl);

        if (!transcriptItems || transcriptItems.length === 0) {
            throw new Error('No transcript found for this video.');
        }

        const fullTranscript = transcriptItems.map(item => item.text).join(' ');

        // Truncate if too long (Gemini Flash has large context, but let's be safe ~30k chars or handle chunking normally)
        // For simplicity, we just send it all for now as Flash model handles 1M tokens.

        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

        const instructions = {
            short: '2-3 sentences',
            medium: '1-2 paragraphs',
            long: '3-5 paragraphs'
        };

        const parts = [{
            text: `${SYSTEM_IDENTITY}\n\nProvide a ${length} summary (${instructions[length]}) of the following YouTube video transcript:\n\n${fullTranscript}`
        }];

        const result = await model.generateContent(parts);
        return {
            summary: result.response.text(),
            transcript: fullTranscript
        };
    } catch (error) {
        console.warn(`[AI Service] Transcript fetch failed for ${videoUrl}: ${error.message}. Fallback to AI direct URL processing.`);

        try {
            const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

            const instructions = {
                short: '2-3 sentences',
                medium: '1-2 paragraphs',
                long: '3-5 paragraphs'
            };

            const prompt = `${SYSTEM_IDENTITY}\n\nI have a YouTube video Link: ${videoUrl}\n\nPlease provide a ${length} summary (${instructions[length]}) of this video.`;

            const result = await model.generateContent([{ text: prompt }]);

            return {
                summary: result.response.text(),
                transcript: null
            };
        } catch (aiError) {
            console.error("AI Fallback Logic Failed: ", aiError);
            if (error.message.includes('Transcript is disabled') || error.message.includes('No transcript found')) {
                throw new Error(`TRANSCRIPT_UNAVAILABLE: ${error.message}`);
            }
            throw new Error(`Failed to generate YouTube summary: ${error.message}`);
        }
    }
}

export async function generateSummaryFromText(text, length = 'medium') {
    try {
        if (!text || text.trim().length === 0) {
            throw new Error('Text content is empty');
        }

        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

        const instructions = {
            short: '2-3 sentences',
            medium: '1-2 paragraphs',
            long: '3-5 paragraphs'
        };

        const parts = [{
            text: `${SYSTEM_IDENTITY}\n\nProvide a ${length} summary (${instructions[length]}) of the following text:\n\n${text}`
        }];

        const result = await model.generateContent(parts);
        return result.response.text();
    } catch (error) {
        throw new Error(`Failed to generate text summary: ${error.message}`);
    }
}

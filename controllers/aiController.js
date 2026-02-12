import Document from '../models/Document.js';
import Flashcard from '../models/Flashcard.js';
import Quiz from '../models/Quiz.js';
import ChatHistory from '../models/ChatHistory.js';
import {
    generateFlashcards as aiGenerateFlashcards,
    generateSummary as aiGenerateSummary,
    generateQuiz as aiGenerateQuiz,
    chat as aiChat,
    explainConcept as aiExplainConcept,
    generateSummaryFromYoutube,
    generateSummaryFromText
} from '../services/aiService.js';
import { sendSuccess, sendError } from '../utils/responseHandler.js';

export const generateFlashcards = async (req, res, next) => {
    try {
        const { documentId } = req.params;
        const { count = 10 } = req.body;
        const userId = req.user._id;

        const document = await Document.findOne({ _id: documentId, userId });
        if (!document) {
            return sendError(res, 404, 'Document not found', 'RESOURCE_NOT_FOUND');
        }

        let flashcardSet = await Flashcard.findOne({ documentId, userId });
        if (flashcardSet) {
            return sendSuccess(res, 200, 'Flashcards already exist', flashcardSet);
        }

        const generatedCards = await aiGenerateFlashcards(document, count);

        flashcardSet = await Flashcard.create({
            userId,
            documentId,
            cards: generatedCards.map(card => ({
                question: card.question,
                answer: card.answer,
                difficulty: card.difficulty || 'medium'
            }))
        });

        sendSuccess(res, 201, 'Flashcards generated successfully', flashcardSet);
    } catch (error) {
        next(error);
    }
};

export const generateQuiz = async (req, res, next) => {
    try {
        const { documentId } = req.params;
        const { count = 5, difficulty = 'mixed' } = req.body;
        const userId = req.user._id;

        const document = await Document.findOne({ _id: documentId, userId });
        if (!document) {
            return sendError(res, 404, 'Document not found', 'RESOURCE_NOT_FOUND');
        }

        const quizData = await aiGenerateQuiz(document, count, difficulty);

        const savedQuiz = await Quiz.create({
            userId,
            documentId,
            title: `Quiz for ${document.title}`,
            questions: quizData,
            totalQuestions: quizData.length
        });

        sendSuccess(res, 200, 'Quiz generated and saved successfully', savedQuiz);
    } catch (error) {
        next(error);
    }
};

export const generateSummary = async (req, res, next) => {
    try {
        const { documentId } = req.params;
        const { length = 'medium' } = req.body;
        const userId = req.user._id;

        const document = await Document.findOne({ _id: documentId, userId });
        if (!document) {
            return sendError(res, 404, 'Document not found', 'RESOURCE_NOT_FOUND');
        }

        const summary = await aiGenerateSummary(document, length);

        sendSuccess(res, 200, 'Summary generated successfully', { documentId, summary });
    } catch (error) {
        next(error);
    }
};

export const chat = async (req, res, next) => {
    try {
        const { documentId } = req.params;
        const { message } = req.body;
        const userId = req.user._id;

        if (!message) {
            return sendError(res, 400, 'Message is required', 'VALIDATION_ERROR');
        }

        const document = await Document.findOne({ _id: documentId, userId });
        if (!document) {
            return sendError(res, 404, 'Document not found', 'RESOURCE_NOT_FOUND');
        }

        let chatHistory = await ChatHistory.findOne({ documentId, userId });
        if (!chatHistory) {
            chatHistory = await ChatHistory.create({ userId, documentId, messages: [] });
        }

        const historyForAI = chatHistory.messages.map(msg => ({ role: msg.role, message: msg.content }));
        const aiResponse = await aiChat(document, message, historyForAI);

        chatHistory.messages.push(
            { role: 'user', content: message, timestamp: new Date() },
            { role: 'assistant', content: aiResponse.message, timestamp: aiResponse.timestamp }
        );
        await chatHistory.save();

        sendSuccess(res, 200, 'Chat response generated successfully', { documentId, response: aiResponse });
    } catch (error) {
        next(error);
    }
};

export const explainConcept = async (req, res, next) => {
    try {
        const { documentId } = req.params;
        const { concept, level = 'simple' } = req.body;
        const userId = req.user._id;

        if (!concept) {
            return sendError(res, 400, 'Concept is required', 'VALIDATION_ERROR');
        }

        const document = await Document.findOne({ _id: documentId, userId });
        if (!document) {
            return sendError(res, 404, 'Document not found', 'RESOURCE_NOT_FOUND');
        }

        const explanation = await aiExplainConcept(document, concept, level);

        sendSuccess(res, 200, 'Concept explained successfully', { documentId, concept, level, explanation });
    } catch (error) {
        next(error);
    }
};

export const getChatHistory = async (req, res, next) => {
    try {
        const { documentId } = req.params;
        const userId = req.user._id;

        const chatHistory = await ChatHistory.findOne({ documentId, userId }).populate('documentId', 'title filename');

        if (!chatHistory) {
            return sendSuccess(res, 200, 'No chat history found', { documentId, messages: [] });
        }

        sendSuccess(res, 200, 'Chat history retrieved successfully', chatHistory);
    } catch (error) {
        next(error);
    }
};

export const generateYoutubeSummary = async (req, res, next) => {
    try {
        const { videoUrl, length = 'medium' } = req.body;

        if (!videoUrl) {
            return sendError(res, 400, 'Video URL is required', 'VALIDATION_ERROR');
        }

        const result = await generateSummaryFromYoutube(videoUrl, length);

        sendSuccess(res, 200, 'YouTube summary generated successfully', result);
    } catch (error) {
        if (error.message.includes('TRANSCRIPT_UNAVAILABLE')) {
            return sendError(res, 400, 'Unable to generate summary. The video has no captions and could not be processed directly by AI.', 'TRANSCRIPT_UNAVAILABLE');
        }
        next(error);
    }
};

export const generateTextSummary = async (req, res, next) => {
    try {
        const { text, length = 'medium' } = req.body;

        if (!text) {
            return sendError(res, 400, 'Text content is required', 'VALIDATION_ERROR');
        }

        const summary = await generateSummaryFromText(text, length);

        sendSuccess(res, 200, 'Text summary generated successfully', { summary });
    } catch (error) {
        next(error);
    }
};

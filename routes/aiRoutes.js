import express from 'express';
import {
    generateFlashcards,
    generateQuiz,
    generateSummary,
    chat,
    explainConcept,
    getChatHistory,
    generateYoutubeSummary,
    generateTextSummary
} from '../controllers/aiController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.post('/flashcards/:documentId', protect, generateFlashcards);
router.post('/quiz/:documentId', protect, generateQuiz);
router.post('/summary/:documentId', protect, generateSummary);
router.post('/chat/:documentId', protect, chat);
router.post('/explain/:documentId', protect, explainConcept);
router.get('/chat-history/:documentId', protect, getChatHistory);

// New routes for YouTube and Raw Text
router.post('/youtube-summary', protect, generateYoutubeSummary);
router.post('/text-summary', protect, generateTextSummary);

export default router;

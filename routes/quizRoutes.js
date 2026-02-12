import express from 'express';
import {
    getQuizzesByDocument,
    getQuizById,
    submitQuiz,
    saveQuiz,
    deleteQuiz,
    getQuizResult
} from '../controllers/quizController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/document/:documentId', protect, getQuizzesByDocument);
router.get('/:id', protect, getQuizById);
router.get('/:id/result', protect, getQuizResult);
router.post('/:id/submit', protect, submitQuiz);
router.post('/save', protect, saveQuiz);
router.delete('/:id', protect, deleteQuiz);

export default router;

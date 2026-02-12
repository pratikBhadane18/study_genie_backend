import express from 'express';
import {
    generateFlashcardsForDocument,
    getFlashcards,
    getAllFlashcardSets,
    reviewFlashcard,
    toggleStarFlashcard,
    deleteFlashcards
} from '../controllers/flashcardController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.post('/generate/:documentId', protect, generateFlashcardsForDocument);
router.get('/document/:documentId', protect, getFlashcards);
router.get('/', protect, getAllFlashcardSets);
router.patch('/:setId/review/:cardId', protect, reviewFlashcard);
router.patch('/:setId/star/:cardId', protect, toggleStarFlashcard);
router.delete('/:setId', protect, deleteFlashcards);

export default router;

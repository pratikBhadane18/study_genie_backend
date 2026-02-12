import express from 'express';
import { getUserLearningStats } from '../controllers/progressController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/stats', protect, getUserLearningStats);

export default router;

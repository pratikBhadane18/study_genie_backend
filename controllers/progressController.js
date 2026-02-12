import Document from '../models/Document.js';
import Flashcard from '../models/Flashcard.js';
import Quiz from '../models/Quiz.js';
import { sendSuccess, sendError } from '../utils/responseHandler.js';

export const getUserLearningStats = async (req, res, next) => {
    try {
        const userId = req.user._id;

        const flashcardSets = await Flashcard.find({ userId });
        let totalFlashcards = 0;
        let totalCardsReviewed = 0;
        let flashcardsStarred = 0;

        flashcardSets.forEach(set => {
            totalFlashcards += set.cards.length;
            set.cards.forEach(card => {
                if (card.reviewCount > 0) totalCardsReviewed++;
                if (card.isStarred) flashcardsStarred++;
            });
        });

        const quizzes = await Quiz.find({ userId });
        let totalQuizzesTaken = 0;
        let totalQuizScore = 0;
        let totalQuestionsAnswered = 0;

        quizzes.forEach(quiz => {
            if (quiz.completedAt) {
                totalQuizzesTaken++;
                totalQuizScore += quiz.score;
                totalQuestionsAnswered += quiz.totalQuestions;
            }
        });

        const averageQuizScore = totalQuizzesTaken > 0
            ? Math.round((totalQuizScore / totalQuestionsAnswered) * 100)
            : 0;

        const recentDocs = await Document.find({ userId })
            .sort({ uploadDate: -1 })
            .limit(5)
            .select('title fileType uploadDate');

        const recentQuizzes = await Quiz.find({ userId, completedAt: { $ne: null } })
            .sort({ completedAt: -1 })
            .limit(5)
            .populate('documentId', 'title')
            .select('title score totalQuestions completedAt');

        const recentActivity = [
            ...recentDocs.map(doc => ({
                type: 'document_upload',
                title: doc.title,
                date: doc.uploadDate,
                details: doc.fileType,
                id: doc._id
            })),
            ...recentQuizzes.map(quiz => ({
                type: 'quiz_completed',
                title: quiz.title,
                date: quiz.completedAt,
                details: `Score: ${quiz.score}/${quiz.totalQuestions}`,
                id: quiz._id
            })),
            ...flashcardSets.map(set => ({
                type: 'flashcard_set_created',
                title: 'Flashcards',
                date: set.createdAt,
                details: `${set.cards.length} cards`,
                id: set._id
            }))
        ]
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .slice(0, 10);

        const activityDates = new Set();

        const allDocs = await Document.find({ userId }).select('uploadDate lastAccessed');
        allDocs.forEach(doc => {
            if (doc.uploadDate) activityDates.add(new Date(doc.uploadDate).toDateString());
            if (doc.lastAccessed) activityDates.add(new Date(doc.lastAccessed).toDateString());
        });

        quizzes.forEach(quiz => {
            if (quiz.completedAt) activityDates.add(new Date(quiz.completedAt).toDateString());
        });

        flashcardSets.forEach(set => {
            set.cards.forEach(card => {
                if (card.lastReviewed) activityDates.add(new Date(card.lastReviewed).toDateString());
            });
        });

        const sortedDates = Array.from(activityDates)
            .map(dateStr => new Date(dateStr))
            .sort((a, b) => b - a);

        let currentStreak = 0;
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        const todayStr = today.toDateString();
        const yesterdayStr = yesterday.toDateString();

        if (sortedDates.length > 0) {
            const lastActive = sortedDates[0].toDateString();
            if (lastActive === todayStr || lastActive === yesterdayStr) {
                currentStreak = 1;
                for (let i = 0; i < sortedDates.length - 1; i++) {
                    const diffDays = Math.ceil(Math.abs(sortedDates[i] - sortedDates[i + 1]) / (1000 * 60 * 60 * 24));
                    if (diffDays === 1) currentStreak++;
                    else if (diffDays > 1) break;
                }
            }
        }

        sendSuccess(res, 200, 'User learning stats retrieved', {
            stats: {
                flashcards: {
                    totalSets: flashcardSets.length,
                    totalCards: totalFlashcards,
                    reviewedCount: totalCardsReviewed,
                    starredCount: flashcardsStarred
                },
                quizzes: {
                    taken: totalQuizzesTaken,
                    avgScore: averageQuizScore,
                    totalQuestionsAnswered
                },
                streak: {
                    current: currentStreak,
                    lastActive: sortedDates.length > 0 ? sortedDates[0] : null
                }
            },
            recentActivity,
            recentData: {
                documents: recentDocs,
                quizzes: recentQuizzes
            }
        });
    } catch (error) {
        next(error);
    }
};

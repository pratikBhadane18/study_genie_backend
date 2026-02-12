import Quiz from '../models/Quiz.js';
import Document from '../models/Document.js';
import { sendSuccess, sendError } from '../utils/responseHandler.js';

export const getQuizzesByDocument = async (req, res, next) => {
    try {
        const { documentId } = req.params;
        const userId = req.user._id;

        const quizzes = await Quiz.find({ documentId, userId })
            .sort({ createdAt: -1 });

        sendSuccess(res, 200, 'Quizzes retrieved successfully', { count: quizzes.length, quizzes });
    } catch (error) {
        next(error);
    }
};

export const getQuizById = async (req, res, next) => {
    try {
        const { id } = req.params;
        const userId = req.user._id;

        const quiz = await Quiz.findOne({ _id: id, userId })
            .populate('documentId', 'title filename');

        if (!quiz) {
            return sendError(res, 404, 'Quiz not found', 'RESOURCE_NOT_FOUND');
        }

        sendSuccess(res, 200, 'Quiz retrieved successfully', quiz);
    } catch (error) {
        next(error);
    }
};

export const submitQuiz = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { answers } = req.body;
        const userId = req.user._id;

        const quiz = await Quiz.findOne({ _id: id, userId });
        if (!quiz) {
            return sendError(res, 404, 'Quiz not found', 'RESOURCE_NOT_FOUND');
        }

        let score = 0;
        const userAnswers = [];

        answers.forEach(ans => {
            const question = quiz.questions[ans.questionIndex];
            if (question) {
                const isCorrect = question.correctAnswer === ans.selectedAnswer;
                if (isCorrect) score++;

                userAnswers.push({
                    questionIndex: ans.questionIndex,
                    selectedAnswer: ans.selectedAnswer,
                    isCorrect
                });
            }
        });

        quiz.userAnswers = userAnswers;
        quiz.score = score;
        quiz.completedAt = new Date();

        await quiz.save();

        sendSuccess(res, 200, 'Quiz submitted successfully', { score, totalQuestions: quiz.totalQuestions, quiz });
    } catch (error) {
        next(error);
    }
};

export const saveQuiz = async (req, res, next) => {
    try {
        const { documentId, title, questions } = req.body;
        const userId = req.user._id;

        const document = await Document.findOne({ _id: documentId, userId });
        if (!document) {
            return sendError(res, 404, 'Document not found', 'RESOURCE_NOT_FOUND');
        }

        const quiz = await Quiz.create({
            userId,
            documentId,
            title: title || 'Generated Quiz',
            questions,
            totalQuestions: questions.length
        });

        sendSuccess(res, 201, 'Quiz saved successfully', quiz);
    } catch (error) {
        next(error);
    }
};

export const deleteQuiz = async (req, res, next) => {
    try {
        const { id } = req.params;
        const userId = req.user._id;

        const deletedQuiz = await Quiz.findOneAndDelete({ _id: id, userId });
        if (!deletedQuiz) {
            return sendError(res, 404, 'Quiz not found', 'RESOURCE_NOT_FOUND');
        }

        sendSuccess(res, 200, 'Quiz deleted successfully');
    } catch (error) {
        next(error);
    }
};

export const getQuizResult = async (req, res, next) => {
    try {
        const { id } = req.params;
        const userId = req.user._id;

        const quiz = await Quiz.findOne({ _id: id, userId })
            .populate('documentId', 'title filename');

        if (!quiz) {
            return sendError(res, 404, 'Quiz not found', 'RESOURCE_NOT_FOUND');
        }

        if (!quiz.completedAt) {
            return sendError(res, 400, 'Quiz not completed yet', 'QUIZ_INCOMPLETE');
        }

        sendSuccess(res, 200, 'Quiz result retrieved successfully', {
            _id: quiz._id,
            title: quiz.title,
            score: quiz.score,
            totalQuestions: quiz.totalQuestions,
            percentage: Math.round((quiz.score / quiz.totalQuestions) * 100),
            completedAt: quiz.completedAt,
            userAnswers: quiz.userAnswers,
            questions: quiz.questions
        });
    } catch (error) {
        next(error);
    }
};

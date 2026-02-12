import Flashcard from '../models/Flashcard.js';
import Document from '../models/Document.js';
import { generateFlashcards } from '../services/aiService.js';
import { sendSuccess, sendError } from '../utils/responseHandler.js';

export const generateFlashcardsForDocument = async (req, res, next) => {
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

        const generatedCards = await generateFlashcards(document, count);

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

export const getFlashcards = async (req, res, next) => {
    try {
        const { documentId } = req.params;
        const userId = req.user._id;

        const flashcardSet = await Flashcard.findOne({ documentId, userId })
            .populate('documentId', 'title filename');

        if (!flashcardSet) {
            return sendError(res, 404, 'Flashcards not found', 'RESOURCE_NOT_FOUND');
        }

        sendSuccess(res, 200, 'Flashcards retrieved successfully', flashcardSet);
    } catch (error) {
        next(error);
    }
};

export const getAllFlashcardSets = async (req, res, next) => {
    try {
        const userId = req.user._id;

        const flashcardSets = await Flashcard.find({ userId })
            .populate('documentId', 'title filename')
            .sort({ createdAt: -1 });

        sendSuccess(res, 200, 'All flashcard sets retrieved', { count: flashcardSets.length, flashcardSets });
    } catch (error) {
        next(error);
    }
};

export const reviewFlashcard = async (req, res, next) => {
    try {
        const { setId, cardId } = req.params;
        const { difficulty } = req.body;
        const userId = req.user._id;

        const updatedFlashcardSet = await Flashcard.findOneAndUpdate(
            { _id: setId, userId, 'cards._id': cardId },
            {
                $set: {
                    'cards.$.lastReviewed': new Date(),
                    ...(difficulty && { 'cards.$.difficulty': difficulty })
                },
                $inc: { 'cards.$.reviewCount': 1 }
            },
            { new: true }
        );

        if (!updatedFlashcardSet) {
            return sendError(res, 404, 'Flashcard set or card not found', 'RESOURCE_NOT_FOUND');
        }

        const updatedCard = updatedFlashcardSet.cards.find(card => card._id.toString() === cardId);
        sendSuccess(res, 200, 'Flashcard reviewed successfully', updatedCard);
    } catch (error) {
        next(error);
    }
};

export const toggleStarFlashcard = async (req, res, next) => {
    try {
        const { setId, cardId } = req.params;
        const userId = req.user._id;

        const flashcardSet = await Flashcard.findOne({ _id: setId, userId });
        if (!flashcardSet) {
            return sendError(res, 404, 'Flashcard set not found', 'RESOURCE_NOT_FOUND');
        }

        const cardIndex = flashcardSet.cards.findIndex(card => card._id.toString() === cardId);
        if (cardIndex === -1) {
            return sendError(res, 404, 'Card not found in set', 'RESOURCE_NOT_FOUND');
        }

        const newStatus = !flashcardSet.cards[cardIndex].isStarred;
        flashcardSet.cards[cardIndex].isStarred = newStatus;
        await flashcardSet.save();

        sendSuccess(res, 200, newStatus ? 'Card starred' : 'Card unstarred', { isStarred: newStatus });
    } catch (error) {
        next(error);
    }
};

export const deleteFlashcards = async (req, res, next) => {
    try {
        const { setId } = req.params;
        const userId = req.user._id;

        const deletedSet = await Flashcard.findOneAndDelete({ _id: setId, userId });
        if (!deletedSet) {
            return sendError(res, 404, 'Flashcard set not found', 'RESOURCE_NOT_FOUND');
        }

        sendSuccess(res, 200, 'Flashcard set deleted successfully');
    } catch (error) {
        next(error);
    }
};

import Document from '../models/Document.js';
import cloudinary from '../config/cloudinary.js';
import { dispatchDocumentProcessing } from '../utils/documentProcessor.js';
import { sendSuccess, sendError } from '../utils/responseHandler.js';

export const uploadDocument = async (req, res, next) => {
    try {
        if (!req.file) {
            return sendError(res, 400, 'No file uploaded', 'VALIDATION_ERROR');
        }

        const { title } = req.body;
        const filepath = req.file.path;

        const document = await Document.create({
            userId: req.user._id,
            title: title || req.file.originalname,
            filename: req.file.originalname,
            filepath: filepath,
            filesize: req.file.size,
            fileType: req.file.mimetype,
            uploadDate: new Date()
        });

        const processableTypes = [
            'application/pdf',
            'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        ];

        if (processableTypes.includes(req.file.mimetype)) {
            dispatchDocumentProcessing(document._id.toString());
        }

        // Generate a viewer URL for the frontend
        let viewerUrl = document.filepath;
        const isOfficeInfo = [
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        ].includes(document.fileType);

        if (isOfficeInfo) {
            // Use Google Docs Viewer for Office documents
            viewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(document.filepath)}&embedded=true`;
        }

        sendSuccess(res, 201, 'Document uploaded successfully', {
            id: document._id,
            title: document.title,
            filename: document.filename,
            url: viewerUrl, // Primary viewable URL
            rawUrl: document.filepath, // Original file source
            fileType: document.fileType,
            filesize: document.filesize,
            status: document.status,
            uploadDate: document.uploadDate
        });
    } catch (error) {
        next(error);
    }
};

export const getDocuments = async (req, res, next) => {
    try {
        const documents = await Document.find({ userId: req.user._id })
            .sort({ uploadDate: -1 })
            .select('-chunks -extractedText');

        sendSuccess(res, 200, 'Documents retrieved successfully', { count: documents.length, documents });
    } catch (error) {
        next(error);
    }
};

export const getDocumentById = async (req, res, next) => {
    try {
        const document = await Document.findOne({
            _id: req.params.id,
            userId: req.user._id
        });

        if (!document) {
            return sendError(res, 404, 'Document not found', 'RESOURCE_NOT_FOUND');
        }

        const isProcessable = [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        ].includes(document.fileType);

        const hasNoText = !document.extractedText || document.extractedText.trim().length === 0;
        const hasNoChunks = !document.chunks || document.chunks.length === 0;
        const isCompleted = document.status === 'completed';

        if (isProcessable && (hasNoText || hasNoChunks) && isCompleted) {
            const { processDocument } = await import('../utils/documentProcessor.js');
            document.status = 'processing';
            await document.save();

            try {
                await processDocument(document._id.toString());
                const updatedDocument = await Document.findById(document._id);
                updatedDocument.lastAccessed = new Date();
                await updatedDocument.save();
                return sendSuccess(res, 200, 'Document retrieved and re-processed', { document: updatedDocument, retried: true });
            } catch (retryError) {
                // Ignore, return original document
            }
        }

        document.lastAccessed = new Date();
        await document.save();

        const docObj = document.toObject();

        // Add viewer URL logic
        const isOfficeInfo = [
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        ].includes(docObj.fileType);

        if (isOfficeInfo) {
            docObj.url = `https://docs.google.com/viewer?url=${encodeURIComponent(docObj.filepath)}&embedded=true`;
        } else {
            docObj.url = docObj.filepath;
        }

        // Backwards compatibility/clarity
        docObj.rawUrl = docObj.filepath;

        sendSuccess(res, 200, 'Document retrieved successfully', docObj);
    } catch (error) {
        next(error);
    }
};

export const updateDocument = async (req, res, next) => {
    try {
        const { title, status } = req.body;
        const document = await Document.findOne({
            _id: req.params.id,
            userId: req.user._id
        });

        if (!document) {
            return sendError(res, 404, 'Document not found', 'RESOURCE_NOT_FOUND');
        }

        if (title) document.title = title;
        if (status) document.status = status;

        await document.save();
        sendSuccess(res, 200, 'Document updated successfully', document);
    } catch (error) {
        next(error);
    }
};

export const deleteDocument = async (req, res, next) => {
    try {
        const document = await Document.findOne({
            _id: req.params.id,
            userId: req.user._id
        });

        if (!document) {
            return sendError(res, 404, 'Document not found', 'RESOURCE_NOT_FOUND');
        }

        const publicId = document.filepath.split('/').pop().split('.')[0];

        // Extract resource_type from URL (e.g. .../image/upload/... or .../raw/upload/...)
        const urlParts = document.filepath.split('/');
        const uploadIndex = urlParts.indexOf('upload');
        let resourceType = 'raw';
        if (uploadIndex > 0) {
            resourceType = urlParts[uploadIndex - 1];
        }

        const folderName = document.filepath.includes('/studygeni/') ? 'studygeni' : 'studymate';
        await cloudinary.uploader.destroy(`${folderName}/${publicId}`, {
            resource_type: resourceType
        });

        await Document.deleteOne({ _id: req.params.id });
        sendSuccess(res, 200, 'Document deleted successfully');
    } catch (error) {
        next(error);
    }
};

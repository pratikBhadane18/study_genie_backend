import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import cloudinary from '../config/cloudinary.js';

const allowedMimeTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
    'video/mp4',
    'video/mpeg',
    'video/quicktime',
    'video/x-msvideo'
];

const getResourceType = (mimetype) => {
    if (mimetype.startsWith('video/')) {
        return 'video';
    }
    if (mimetype.startsWith('image/') || mimetype === 'application/pdf') {
        return 'auto';
    }
    // Other documents (DOC, DOCX, PPT) use 'raw'
    return 'raw';
};

const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: (req, file) => {
        const resourceType = getResourceType(file.mimetype);

        return {
            folder: 'studymate',
            resource_type: resourceType,
            access_mode: 'public'
        };
    }
});

const fileFilter = (req, file, cb) => {
    if (allowedMimeTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only PDF, DOC, DOCX, PPT, PPTX, images, and videos are allowed.'), false);
    }
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024
    },
    fileFilter: fileFilter
});

export default upload;

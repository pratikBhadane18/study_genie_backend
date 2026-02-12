import { sendError } from '../utils/responseHandler.js';

export const errorHandler = (err, req, res, next) => {
    let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    let message = err.message;
    let errorCode = 'INTERNAL_SERVER_ERROR';

    if (err.name === 'CastError' && err.kind === 'ObjectId') {
        statusCode = 404;
        message = 'Resource not found';
        errorCode = 'RESOURCE_NOT_FOUND';
    }

    if (err.code === 11000) {
        statusCode = 400;
        message = 'Duplicate field value entered';
        errorCode = 'DUPLICATE_KEY';
    }

    if (err.name === 'ValidationError') {
        statusCode = 400;
        message = Object.values(err.errors).map(val => val.message).join(', ');
        errorCode = 'VALIDATION_ERROR';
    }

    sendError(res, statusCode, message, errorCode, process.env.NODE_ENV === 'development' ? err.stack : null);
};

export const sendSuccess = (res, statusCode, message, data = null) => {
    res.status(statusCode).json({
        success: true,
        message,
        data
    });
};

export const sendError = (res, statusCode, message, errorCode = null, details = null) => {
    res.status(statusCode).json({
        success: false,
        message,
        error: {
            code: errorCode || 'INTERNAL_SERVER_ERROR',
            details
        }
    });
};

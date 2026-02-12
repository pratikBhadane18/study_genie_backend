import jwt from 'jsonwebtoken';
import { validationResult } from 'express-validator';
import User from '../models/User.js';
import { sendSuccess, sendError } from '../utils/responseHandler.js';

const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRE || '30d'
    });
};

export const register = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return sendError(res, 400, errors.array()[0].msg, 'VALIDATION_ERROR', errors.array());
        }

        const { username, email, password, mobileNumber, profileImage } = req.body;

        const userExists = await User.findOne({ $or: [{ email }, { username }, { mobileNumber }] });
        if (userExists) {
            return sendError(res, 400, 'User already exists', 'DUPLICATE_USER');
        }

        const user = await User.create({
            username,
            email,
            password,
            mobileNumber,
            profileImage
        });

        const token = generateToken(user._id);

        sendSuccess(res, 201, 'User registered successfully', {
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                mobileNumber: user.mobileNumber,
                profileImage: user.profileImage
            }
        });
    } catch (error) {
        next(error);
    }
};

export const login = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return sendError(res, 400, errors.array()[0].msg, 'VALIDATION_ERROR', errors.array());
        }

        const { email, password } = req.body;

        const user = await User.findOne({ email }).select('+password');
        if (!user) {
            return sendError(res, 401, 'Invalid credentials', 'AUTH_ERROR');
        }

        const isMatch = await user.matchPassword(password);
        if (!isMatch) {
            return sendError(res, 401, 'Invalid credentials', 'AUTH_ERROR');
        }

        const token = generateToken(user._id);

        sendSuccess(res, 200, 'Login successful', {
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                mobileNumber: user.mobileNumber,
                profileImage: user.profileImage
            }
        });
    } catch (error) {
        next(error);
    }
};

export const getProfile = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id);
        sendSuccess(res, 200, 'Profile retrieved successfully', {
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                mobileNumber: user.mobileNumber,
                profileImage: user.profileImage,
                createdAt: user.createdAt
            }
        });
    } catch (error) {
        next(error);
    }
};

export const updateProfile = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return sendError(res, 400, errors.array()[0].msg, 'VALIDATION_ERROR', errors.array());
        }

        const { username, email, mobileNumber, profileImage } = req.body;

        const updateFields = {};
        if (username) updateFields.username = username;
        if (email) updateFields.email = email;
        if (mobileNumber) updateFields.mobileNumber = mobileNumber;
        if (profileImage) updateFields.profileImage = profileImage;

        const user = await User.findByIdAndUpdate(
            req.user._id,
            updateFields,
            { new: true, runValidators: true }
        );

        sendSuccess(res, 200, 'Profile updated successfully', {
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                mobileNumber: user.mobileNumber,
                profileImage: user.profileImage
            }
        });
    } catch (error) {
        next(error);
    }
};

export const changePassword = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return sendError(res, 400, errors.array()[0].msg, 'VALIDATION_ERROR', errors.array());
        }

        const { currentPassword, newPassword } = req.body;
        const user = await User.findById(req.user._id).select('+password');

        const isMatch = await user.matchPassword(currentPassword);
        if (!isMatch) {
            return sendError(res, 401, 'Current password is incorrect', 'AUTH_ERROR');
        }

        user.password = newPassword;
        await user.save();

        sendSuccess(res, 200, 'Password changed successfully');
    } catch (error) {
        next(error);
    }
};

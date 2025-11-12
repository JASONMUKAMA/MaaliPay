import jwt from 'jsonwebtoken';
import { AppError } from './errorHandler.js';

/**
 * Authenticate admin users (separate from merchant authentication)
 */
export const authenticateAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Missing or invalid authorization header', 401, 'ERR_UNAUTHORIZED');
    }

    const token = authHeader.substring(7);
    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error('JWT_SECRET not configured');
    }

    const decoded = jwt.verify(token, secret);
    
    // Verify this is an admin token (has role='admin' or admin_id)
    if (!decoded.admin_id && decoded.role !== 'admin') {
      throw new AppError('Admin access required', 403, 'ERR_FORBIDDEN');
    }
    
    // Attach admin info to request
    req.admin = decoded;
    req.admin_id = decoded.admin_id || decoded.sub;
    req.username = decoded.username;
    
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      throw new AppError('Invalid or expired token', 401, 'ERR_UNAUTHORIZED');
    }
    throw error;
  }
};

/**
 * Require admin role (already handled by authenticateAdmin, but kept for consistency)
 */
export const requireAdmin = (req, res, next) => {
  if (!req.admin || req.admin.role !== 'admin') {
    throw new AppError('Admin access required', 403, 'ERR_FORBIDDEN');
  }
  next();
};


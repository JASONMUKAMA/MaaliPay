import jwt from 'jsonwebtoken';
import { AppError } from './errorHandler.js';

export const authenticate = async (req, res, next) => {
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
    
    const resolvedRole = (() => {
      if (decoded.role) return decoded.role;
      if (decoded.admin_id) return 'admin';
      if (decoded.client_id) return 'client';
      return 'merchant';
    })();

    // Attach decoded token to request in a role-agnostic way
    req.user = decoded;
    req.userRole = resolvedRole;

    if (resolvedRole === 'merchant') {
      req.merchant = decoded;
      req.merchant_id = decoded.merchant_id || decoded.sub;
    }

    if (resolvedRole === 'client') {
      req.client = decoded;
      req.client_id = decoded.client_id || decoded.sub;
    }

    if (resolvedRole === 'admin') {
      req.admin = decoded;
      req.admin_id = decoded.admin_id || decoded.sub;
    }
    
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      throw new AppError('Invalid or expired token', 401, 'ERR_UNAUTHORIZED');
    }
    throw error;
  }
};

const ensureRole = (req, roles) => {
  if (!req.userRole || !roles.includes(req.userRole)) {
    throw new AppError('Access denied for this role', 403, 'ERR_FORBIDDEN');
  }
};

export const requireRole = (...roles) => (req, res, next) => {
  ensureRole(req, roles);
  next();
};

export const requireAdmin = requireRole('admin');
export const requireMerchant = requireRole('merchant');
export const requireClient = requireRole('client');


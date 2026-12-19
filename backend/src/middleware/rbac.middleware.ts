import { Request, Response, NextFunction } from 'express';
import { Role } from '../models/Role';
import { evaluateProposalPermissions } from '../services/proposalWorkflow.service';
import logger from '../utils/logger';

interface CachedRole {
  name: string;
  permissions: string[];
  expiresAt: number;
}
const roleCache = new Map<string, CachedRole>();

/**
 * Dedicated RBAC guard for Proposal Maker endpoints.
 * Enforces explicit seeded permissions for Operation, Finance, Team Leader,
 * Sale Executive, and Employee without weakening other CRM modules.
 */
export function authorizeProposal(
  requiredPermissions: string[],
  mode: 'all' | 'any' = 'all'
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !req.userRoleId) {
        return res.status(401).json({
          success: false,
          message: 'Authentication context missing.',
          errorCode: 'UNAUTHORIZED',
        });
      }

      const now = Date.now();
      let cached = roleCache.get(req.userRoleId);

      if (!cached || now > cached.expiresAt) {
        const role = await Role.findById(req.userRoleId).populate('permissions');
        if (!role) {
          return res.status(403).json({
            success: false,
            message: 'Access denied. User role not found.',
            errorCode: 'ROLE_NOT_FOUND',
          });
        }
        const permissionNames = (role.permissions as any[]).map((p) =>
          typeof p === 'object' && p ? p.name : p
        );
        cached = {
          name: role.name,
          permissions: permissionNames,
          expiresAt: now + 60 * 1000,
        };
        roleCache.set(req.userRoleId, cached);
      }

      req.userRole = cached.name;

      const allowed = evaluateProposalPermissions({
        roleName: cached.name,
        permissionNames: cached.permissions,
        userEmail: req.user?.email,
        requiredPermissions,
        mode,
      });

      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Insufficient permissions for Proposal Maker operation.',
          errorCode: 'INSUFFICIENT_PERMISSIONS',
        });
      }

      return next();
    } catch (error) {
      logger.error('Proposal RBAC authorization middleware error:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal authorization validation failure.',
        errorCode: 'INTERNAL_ERROR',
      });
    }
  };
}

export function authorize(requiredPermissions: string[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !req.userRoleId) {
        return res.status(401).json({
          success: false,
          message: 'Authentication context missing.',
          errorCode: 'UNAUTHORIZED'
        });
      }

      const now = Date.now();
      let cached = roleCache.get(req.userRoleId);

      if (!cached || now > cached.expiresAt) {
        // Fetch role and populated permissions
        const role = await Role.findById(req.userRoleId).populate('permissions');
        if (!role) {
          return res.status(403).json({
            success: false,
            message: 'Access denied. User role not found.',
            errorCode: 'ROLE_NOT_FOUND'
          });
        }
        const permissionNames = (role.permissions as any[]).map(p => (typeof p === 'object' && p ? p.name : p));
        cached = {
          name: role.name,
          permissions: permissionNames,
          expiresAt: now + 60 * 1000 // 60 seconds
        };
        roleCache.set(req.userRoleId, cached);
      }

      req.userRole = cached.name;
      const permissionNames = cached.permissions;

      // Admins, Super Admins, and Managers bypass standard permission checks (Full command parity)
      const ADMIN_EMAILS = ['shivamthakur12012@gmail.com', 'shivam.arthaventures@gmail.com'];
      if (
        permissionNames.includes('platform:admin') || 
        ['Admin', 'Super Admin', 'Manager'].includes(cached.name) ||
        ADMIN_EMAILS.includes((req.user?.email || '').toLowerCase().trim())
      ) {
        return next();
      }

      // Verify that the user has all of the required permissions for the route
      const hasAllPermissions = requiredPermissions.every(perm => permissionNames.includes(perm));

      if (!hasAllPermissions) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Insufficient permissions.',
          errorCode: 'INSUFFICIENT_PERMISSIONS'
        });
      }

      next();
    } catch (error) {
      logger.error('RBAC authorization middleware error:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal authorization validation failure.',
        errorCode: 'INTERNAL_ERROR'
      });
    }
  };
}

export function authorizeAny(requiredPermissions: string[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !req.userRoleId) {
        return res.status(401).json({
          success: false,
          message: 'Authentication context missing.',
          errorCode: 'UNAUTHORIZED'
        });
      }

      const now = Date.now();
      let cached = roleCache.get(req.userRoleId);

      if (!cached || now > cached.expiresAt) {
        const role = await Role.findById(req.userRoleId).populate('permissions');
        if (!role) {
          return res.status(403).json({
            success: false,
            message: 'Access denied. User role not found.',
            errorCode: 'ROLE_NOT_FOUND'
          });
        }
        const permissionNames = (role.permissions as any[]).map(p => (typeof p === 'object' && p ? p.name : p));
        cached = {
          name: role.name,
          permissions: permissionNames,
          expiresAt: now + 60 * 1000
        };
        roleCache.set(req.userRoleId, cached);
      }

      req.userRole = cached.name;
      const permissionNames = cached.permissions;

      const ADMIN_EMAILS = ['shivamthakur12012@gmail.com', 'shivam.arthaventures@gmail.com'];
      if (
        permissionNames.includes('platform:admin') || 
        ['Admin', 'Super Admin', 'Manager', 'Operation', 'Operations', 'Finance'].includes(cached.name) ||
        ADMIN_EMAILS.includes((req.user?.email || '').toLowerCase().trim())
      ) {
        return next();
      }

      const hasAnyPermission = requiredPermissions.some(perm => permissionNames.includes(perm));
      if (!hasAnyPermission) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Insufficient permissions.',
          errorCode: 'INSUFFICIENT_PERMISSIONS'
        });
      }

      next();
    } catch (error) {
      logger.error('RBAC authorizeAny middleware error:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal authorization validation failure.',
        errorCode: 'INTERNAL_ERROR'
      });
    }
  };
}


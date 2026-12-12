import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Company } from '../models/Company';
import { Contact } from '../models/Contact';
import { Lead } from '../models/Lead';
import { AppError, sendSuccess } from '../utils/apiResponse';

export async function listCompanies(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const filter: Record<string, unknown> = { tenantId, deletedAt: null };

    const q = String(req.query.q || '').trim();
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { industry: regex }, { website: regex }];
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const [items, total] = await Promise.all([
      Company.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Company.countDocuments(filter),
    ]);

    sendSuccess(res, items, 'Companies retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    next(error);
  }
}

export async function createCompany(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;

    const company = await Company.create({
      ...req.body,
      tenantId,
      createdBy: actorId,
    });

    sendSuccess(res, company, 'Company created successfully', 201);
  } catch (error) {
    next(error);
  }
}

export async function getCompany(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid company ID', 400, 'INVALID_ID'));
    }

    const company = await Company.findOne({ _id: id, tenantId, deletedAt: null });
    if (!company) {
      return next(new AppError('Company not found', 404, 'COMPANY_NOT_FOUND'));
    }

    const [contacts, leads] = await Promise.all([
      Contact.find({ tenantId, companyId: company._id, deletedAt: null }).sort({ createdAt: -1 }),
      Lead.find({ tenantId, companyId: company._id, deletedAt: null }).sort({ createdAt: -1 }),
    ]);

    sendSuccess(res, { company, contacts, leads }, 'Company details retrieved');
  } catch (error) {
    next(error);
  }
}

export async function updateCompany(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid company ID', 400, 'INVALID_ID'));
    }

    const company = await Company.findOneAndUpdate(
      { _id: id, tenantId, deletedAt: null },
      req.body,
      { new: true, runValidators: true }
    );

    if (!company) {
      return next(new AppError('Company not found', 404, 'COMPANY_NOT_FOUND'));
    }

    sendSuccess(res, company, 'Company updated successfully');
  } catch (error) {
    next(error);
  }
}

export async function deleteCompany(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid company ID', 400, 'INVALID_ID'));
    }

    const company = await Company.findOneAndUpdate(
      { _id: id, tenantId, deletedAt: null },
      { deletedAt: new Date() },
      { new: true }
    );

    if (!company) {
      return next(new AppError('Company not found', 404, 'COMPANY_NOT_FOUND'));
    }

    sendSuccess(res, { id: company._id.toString() }, 'Company deleted successfully');
  } catch (error) {
    next(error);
  }
}

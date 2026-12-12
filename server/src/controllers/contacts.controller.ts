import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Activity } from '../models/Activity';
import { Contact } from '../models/Contact';
import { Lead } from '../models/Lead';
import { AppError, sendSuccess } from '../utils/apiResponse';

export async function listContacts(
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
      filter.$or = [
        { firstName: regex },
        { lastName: regex },
        { email: regex },
        { jobTitle: regex },
      ];
    }

    const companyId = String(req.query.companyId || '').trim();
    if (companyId && mongoose.Types.ObjectId.isValid(companyId)) {
      filter.companyId = companyId;
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const [items, total] = await Promise.all([
      Contact.find(filter)
        .populate('companyId', 'name industry')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Contact.countDocuments(filter),
    ]);

    sendSuccess(res, items, 'Contacts retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    next(error);
  }
}

export async function createContact(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;

    const contact = await Contact.create({
      ...req.body,
      tenantId,
      createdBy: actorId,
    });

    await Activity.create({
      tenantId,
      entityType: 'Contact',
      entityId: contact._id,
      type: 'created',
      description: `Contact ${contact.firstName} ${contact.lastName}`.trim() + ' created',
      actorId,
    });

    const populated = await Contact.findById(contact._id).populate('companyId', 'name industry');
    sendSuccess(res, populated, 'Contact created successfully', 201);
  } catch (error) {
    next(error);
  }
}

export async function getContact(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid contact ID', 400, 'INVALID_ID'));
    }

    const contact = await Contact.findOne({ _id: id, tenantId, deletedAt: null }).populate(
      'companyId',
      'name industry website'
    );
    if (!contact) {
      return next(new AppError('Contact not found', 404, 'CONTACT_NOT_FOUND'));
    }

    const [associatedLeads, activities] = await Promise.all([
      Lead.find({ tenantId, contactId: contact._id, deletedAt: null }).sort({ createdAt: -1 }),
      Activity.find({ tenantId, entityType: 'Contact', entityId: contact._id })
        .populate('actorId', 'name email')
        .sort({ createdAt: -1 })
        .limit(30),
    ]);

    sendSuccess(res, { contact, associatedLeads, activities }, 'Contact details retrieved');
  } catch (error) {
    next(error);
  }
}

export async function updateContact(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid contact ID', 400, 'INVALID_ID'));
    }

    const contact = await Contact.findOneAndUpdate(
      { _id: id, tenantId, deletedAt: null },
      req.body,
      { new: true, runValidators: true }
    ).populate('companyId', 'name industry');

    if (!contact) {
      return next(new AppError('Contact not found', 404, 'CONTACT_NOT_FOUND'));
    }

    sendSuccess(res, contact, 'Contact updated successfully');
  } catch (error) {
    next(error);
  }
}

export async function deleteContact(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid contact ID', 400, 'INVALID_ID'));
    }

    const contact = await Contact.findOneAndUpdate(
      { _id: id, tenantId, deletedAt: null },
      { deletedAt: new Date() },
      { new: true }
    );

    if (!contact) {
      return next(new AppError('Contact not found', 404, 'CONTACT_NOT_FOUND'));
    }

    sendSuccess(res, { id: contact._id.toString() }, 'Contact deleted successfully');
  } catch (error) {
    next(error);
  }
}

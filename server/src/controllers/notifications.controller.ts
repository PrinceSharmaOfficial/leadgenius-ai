import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Notification } from '../models/Notification';
import { AppError, sendSuccess } from '../utils/apiResponse';

export async function listNotifications(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const userId = req.user!.userId;

    const [items, unreadCount] = await Promise.all([
      Notification.find({ tenantId, userId })
        .sort({ createdAt: -1 })
        .limit(30),
      Notification.countDocuments({ tenantId, userId, isRead: false }),
    ]);

    sendSuccess(res, { items, unreadCount }, 'Notifications retrieved');
  } catch (error) {
    next(error);
  }
}

export async function markNotificationRead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const userId = req.user!.userId;
    const id = String(req.params.id || '');

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid notification ID', 400, 'INVALID_ID'));
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: id, tenantId, userId },
      { isRead: true, readAt: new Date() },
      { new: true }
    );

    if (!notification) {
      return next(new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND'));
    }

    sendSuccess(res, notification, 'Notification marked as read');
  } catch (error) {
    next(error);
  }
}

export async function markAllNotificationsRead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const userId = req.user!.userId;

    const result = await Notification.updateMany(
      { tenantId, userId, isRead: false },
      { isRead: true, readAt: new Date() }
    );

    sendSuccess(
      res,
      { updatedCount: result.modifiedCount },
      'All notifications marked as read'
    );
  } catch (error) {
    next(error);
  }
}

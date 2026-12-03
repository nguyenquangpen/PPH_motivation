import { isSilentNotification, type NotificationType } from '@pph/shared';

/** Có hiện pop-up (Windows) cho loại thông báo này không. */
export const shouldToast = (type: NotificationType): boolean => !isSilentNotification(type);

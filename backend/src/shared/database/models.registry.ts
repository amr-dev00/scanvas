import { ActivityEvent } from '../../activity/activity-event.entity';
import { EmailToken } from '../../auth/entities/email-token.entity';
import { RefreshToken } from '../../auth/entities/refresh-token.entity';
import { Page } from '../../pages/page.entity';
import { QrCode } from '../../qr-codes/qr-code.entity';
import { AbuseReport } from '../../reports/abuse-report.entity';
import { Scan } from '../../scans/scan.entity';
import { SavedStyle } from '../../styles/saved-style.entity';
import { Upload } from '../../uploads/upload.entity';
import { User } from '../../users/user.entity';

export const sequelizeModels = [User, ActivityEvent, RefreshToken, EmailToken, QrCode, Page, Upload, SavedStyle, Scan, AbuseReport];

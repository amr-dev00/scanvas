import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';

export const REPORT_REASONS = ['phishing', 'scam', 'malware', 'illegal', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportStatus = 'open' | 'dismissed' | 'actioned';

@Table({ tableName: 'abuse_reports', underscored: true })
export class AbuseReport extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare qrCodeId: string;

  @Column({ type: DataType.STRING(20), allowNull: false })
  declare reason: ReportReason;

  @Column({ type: DataType.STRING(1000), allowNull: true })
  declare details: string | null;

  @Default('open')
  @Column({ type: DataType.STRING(10), allowNull: false })
  declare status: ReportStatus;

  declare createdAt: Date;
  declare updatedAt: Date;
}

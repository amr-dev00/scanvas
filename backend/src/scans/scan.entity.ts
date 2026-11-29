import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';

export type Device = 'ios' | 'android' | 'desktop' | 'other';

/** One row per counted scan. IP addresses are never stored. */
@Table({ tableName: 'scans', underscored: true, timestamps: false })
export class Scan extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare qrCodeId: string;

  @Default(DataType.NOW)
  @Column({ type: DataType.DATE, allowNull: false })
  declare scannedAt: Date;

  @Column({ type: DataType.STRING(10), allowNull: false })
  declare device: Device;

  @Column({ type: DataType.STRING(2), allowNull: true })
  declare country: string | null;

  @Column({ type: DataType.STRING(500), allowNull: true })
  declare referrer: string | null;
}

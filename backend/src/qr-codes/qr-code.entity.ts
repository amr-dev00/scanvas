import { BelongsTo, Column, DataType, Default, ForeignKey, HasOne, Model, PrimaryKey, Table } from 'sequelize-typescript';
import { Page } from '../pages/page.entity';
import { User } from '../users/user.entity';
import type { QrKind, QrType } from './qr-types';

@Table({ tableName: 'qr_codes', underscored: true })
export class QrCode extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false })
  declare userId: string;

  @BelongsTo(() => User, 'userId')
  declare owner?: User;

  @Column({ type: DataType.STRING(10), allowNull: false })
  declare kind: QrKind;

  @Column({ type: DataType.STRING(20), allowNull: false })
  declare type: QrType;

  @Column({ type: DataType.STRING(120), allowNull: false })
  declare name: string;

  @Column({ type: DataType.STRING(16), allowNull: true, unique: true })
  declare slug: string | null;

  @Default({})
  @Column({ type: DataType.JSONB, allowNull: false })
  declare content: Record<string, unknown>;

  @Default({})
  @Column({ type: DataType.JSONB, allowNull: false })
  declare style: Record<string, unknown>;

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare isActive: boolean;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare hideFooter: boolean;

  @HasOne(() => Page, 'qrCodeId')
  declare page?: Page | null;

  declare createdAt: Date;
  declare updatedAt: Date;
}

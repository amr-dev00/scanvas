import { Column, DataType, Default, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript';
import { QrCode } from '../qr-codes/qr-code.entity';
import type { HostedType } from '../qr-codes/qr-types';
import type { Theme } from './page.types';

@Table({ tableName: 'pages', underscored: true })
export class Page extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @ForeignKey(() => QrCode)
  @Column({ type: DataType.UUID, allowNull: false, unique: true })
  declare qrCodeId: string;

  @Column({ type: DataType.STRING(20), allowNull: false })
  declare type: HostedType;

  @Default({})
  @Column({ type: DataType.JSONB, allowNull: false })
  declare data: Record<string, unknown>;

  @Default({})
  @Column({ type: DataType.JSONB, allowNull: false })
  declare theme: Theme;

  declare createdAt: Date;
  declare updatedAt: Date;
}

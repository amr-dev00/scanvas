import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';
import type { UploadKind } from './upload.types';

@Table({ tableName: 'uploads', underscored: true, updatedAt: false })
export class Upload extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare userId: string;

  @Column({ type: DataType.STRING(10), allowNull: false })
  declare kind: UploadKind;

  /** Relative to UPLOADS_DIR: `<user_id>/<id>.<ext>`. */
  @Column({ type: DataType.STRING(255), allowNull: false })
  declare path: string;

  @Column({ type: DataType.STRING(50), allowNull: false })
  declare mime: string;

  @Column({ type: DataType.INTEGER, allowNull: false })
  declare sizeBytes: number;

  declare createdAt: Date;
}

import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';

export type EmailTokenPurpose = 'verify' | 'reset';

@Table({ tableName: 'email_tokens', underscored: true })
export class EmailToken extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare userId: string;

  @Column({ type: DataType.STRING(10), allowNull: false })
  declare purpose: EmailTokenPurpose;

  @Column({ type: DataType.STRING(64), allowNull: false, unique: true })
  declare tokenHash: string;

  @Column({ type: DataType.DATE, allowNull: false })
  declare expiresAt: Date;

  @Column({ type: DataType.DATE, allowNull: true })
  declare usedAt: Date | null;
}

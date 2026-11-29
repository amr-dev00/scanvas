import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';

@Table({ tableName: 'saved_styles', underscored: true })
export class SavedStyle extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare userId: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  declare name: string;

  @Default({})
  @Column({ type: DataType.JSONB, allowNull: false })
  declare style: Record<string, unknown>;

  declare createdAt: Date;
  declare updatedAt: Date;
}

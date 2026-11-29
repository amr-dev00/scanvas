import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';
import type { Locale, Plan, Role } from './user.types';

@Table({ tableName: 'users', underscored: true })
export class User extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.STRING(320), allowNull: false, unique: true })
  declare email: string;

  @Column({ type: DataType.STRING, allowNull: true })
  declare passwordHash: string | null;

  @Column({ type: DataType.STRING, allowNull: true })
  declare googleId: string | null;

  @Column({ type: DataType.STRING(120), allowNull: false })
  declare name: string;

  @Default('en')
  @Column({ type: DataType.STRING(2), allowNull: false })
  declare locale: Locale;

  @Default('user')
  @Column({ type: DataType.STRING(10), allowNull: false })
  declare role: Role;

  @Default('trial')
  @Column({ type: DataType.STRING(10), allowNull: false })
  declare plan: Plan;

  @Column({ type: DataType.DATE, allowNull: true })
  declare trialEndsAt: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  declare emailVerifiedAt: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  declare disabledAt: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  declare lastActiveAt: Date | null;

  declare createdAt: Date;
  declare updatedAt: Date;
}

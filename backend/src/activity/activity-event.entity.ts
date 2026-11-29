import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';

export type ActivityAction =
  | 'signup' | 'email.verify' | 'login' | 'logout' | 'password.reset'
  | 'qr.create' | 'qr.update' | 'qr.delete' | 'qr.download' | 'qr.toggle'
  | 'page.update' | 'upload.create' | 'style.save'
  | 'plan.trial_expired'
  | 'admin.plan_change' | 'admin.trial_extend' | 'admin.qr_disable' | 'admin.user_disable' | 'admin.report_resolve';

@Table({ tableName: 'activity_events', underscored: true, updatedAt: false })
export class ActivityEvent extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: true })
  declare userId: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  declare actorId: string | null;

  @Column({ type: DataType.STRING(40), allowNull: false })
  declare action: ActivityAction;

  @Column({ type: DataType.STRING(30), allowNull: true })
  declare targetType: string | null;

  @Column({ type: DataType.STRING(64), allowNull: true })
  declare targetId: string | null;

  @Default({})
  @Column({ type: DataType.JSONB, allowNull: false })
  declare meta: Record<string, unknown>;

  declare createdAt: Date;
}

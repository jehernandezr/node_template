/** TypeORM `QueryRunner` methods that run a destructive or tightening statement without SQL text in the migration. */
export enum DestructiveQueryRunnerMethod {
  DropTable = 'dropTable',
  DropColumn = 'dropColumn',
  DropColumns = 'dropColumns',
  DropSchema = 'dropSchema',
  DropView = 'dropView',
  ClearTable = 'clearTable',
  RenameTable = 'renameTable',
  RenameColumn = 'renameColumn',
  ChangeColumn = 'changeColumn',
  ChangeColumns = 'changeColumns',
  CreateUniqueConstraint = 'createUniqueConstraint',
  CreateUniqueConstraints = 'createUniqueConstraints',
  CreateCheckConstraint = 'createCheckConstraint',
  CreateCheckConstraints = 'createCheckConstraints',
}

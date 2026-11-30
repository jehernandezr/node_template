# Emulator only (coverage.json): Moto does not implement PutBackupPolicy for EFS.

resource "aws_efs_backup_policy" "this" {
  count = 0
}

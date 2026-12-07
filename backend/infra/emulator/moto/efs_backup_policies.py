"""Adds PutBackupPolicy to the EFS of the Moto server.

Moto 5.2 stores a backup policy only when a file system is created with one and has no PutBackupPolicy, so
`aws_efs_backup_policy` waits forever. The policy of a file system is stored and read back as EFS does, `ENABLED` or
`DISABLED`.
"""

import json


class EfsBackupPolicies:
    """Adds PutBackupPolicy to the Moto EFS backend and reads the stored status back in DescribeBackupPolicy."""

    STATUS = "_backup_status"

    @staticmethod
    def install():
        """Adds the operation to the EFS backend and its response, and reads the policy from the stored status."""
        from moto.efs.models import EFSBackend, FileSystem
        from moto.efs.responses import EFSResponse

        created_policy = FileSystem.backup_policy

        def backup_policy(file_system):
            status = getattr(file_system, EfsBackupPolicies.STATUS, None)
            return created_policy.fget(file_system) if status is None else {"Status": status}

        def put_backup_policy(backend, file_system_id, policy):
            file_system = backend.file_systems_by_id[file_system_id]
            setattr(file_system, EfsBackupPolicies.STATUS, policy["Status"])
            return file_system.backup_policy

        def respond(response):
            policy = response.efs_backend.put_backup_policy(
                response._get_param("FileSystemId"), response._get_param("BackupPolicy")
            )
            return json.dumps({"BackupPolicy": policy}), {"Content-Type": "application/json"}

        FileSystem.backup_policy = property(backup_policy)
        EFSBackend.put_backup_policy = put_backup_policy
        EFSResponse.put_backup_policy = respond

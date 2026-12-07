"""Accepts the names of managed secrets in the Secrets Manager of LocalStack.

A service that manages a secret names it with an exclamation mark, as RDS names the master secret of an instance
`rds!db-<id>`. In the emulator the RDS of Moto creates that secret in LocalStack, whose name check refuses the
exclamation mark, so the create of the instance fails. The check also accepts it, as the names of managed secrets do.
"""

import re


class SecretsManagerManagedNames:
    """Lets the LocalStack secret name check accept the exclamation mark of managed secret names."""

    NAME = re.compile(r"^[A-Za-z0-9/_+=.@!-]+\Z")

    @staticmethod
    def install():
        """Replaces the name check of the LocalStack Secrets Manager provider."""
        from localstack.services.secretsmanager.provider import SecretsmanagerProvider

        def validate_secret_id(secret_id):
            return bool(SecretsManagerManagedNames.NAME.match(secret_id))

        SecretsmanagerProvider._validate_secret_id = staticmethod(validate_secret_id)

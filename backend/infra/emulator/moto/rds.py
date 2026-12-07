"""Puts the RDS of the Moto server on the PostgreSQL of the emulator stack.

Moto 5.2 records DB instances and proxies at API level only: their endpoints name hosts under rds.amazonaws.com that
nothing serves, it stores a managed master secret in its own Secrets Manager with the user `admin` and a fixed
password, and it looks the key of that secret up in its own KMS, which holds none of the keys of LocalStack, so the
create fails and nothing could log in. In the emulator the RDS data plane is its PostgreSQL:

- a primary instance and a proxy answer at the primary of the emulator and a read replica at its replica, on 5432;
- the master user of a primary becomes a role of that PostgreSQL with the privileges RDS gives it (log in, create
  databases and roles, administer rds_iam and rds_replication, create in the postgres database), with a generated
  password;
- a managed master secret holds that user and password in the Secrets Manager of LocalStack, in the account of the
  instance, encrypted with the key it names there, as RDS stores it in Secrets Manager.

The settings come from the environment of the Moto container: EMULATOR_DB_HOST, EMULATOR_DB_REPLICA_HOST,
EMULATOR_DB_ADMIN and EMULATOR_DB_PASSWORD for the superuser of the emulator PostgreSQL, EMULATOR_DB_CA when it
serves TLS, and EMULATOR_AWS_ENDPOINT for LocalStack.
"""

import json
import os
import secrets
import ssl
import string


class EmulatorPostgres:
    """Creates and updates the master role of an instance in the emulator PostgreSQL."""

    PORT = 5432
    MAINTENANCE = "postgres"
    GRANTED_ROLES = ("rds_iam", "rds_replication")

    def __init__(self, environ, connector):
        """Takes the environment of the Moto container and a function that opens a pg8000 native connection."""
        self.environ = environ
        self.connector = connector

    @property
    def primary(self):
        """The host of the primary of the emulator PostgreSQL."""
        return self.environ.get("EMULATOR_DB_HOST", "postgres")

    @property
    def replica(self):
        """The host of the streaming replica of the emulator PostgreSQL."""
        return self.environ.get("EMULATOR_DB_REPLICA_HOST", "postgres-replica")

    def ssl_context(self):
        """Returns a TLS context that trusts the emulator CA when the PostgreSQL serves TLS, else None."""
        ca = self.environ.get("EMULATOR_DB_CA", "")
        return ssl.create_default_context(cafile=ca) if ca and os.path.isfile(ca) else None

    def ensure_master(self, username, password):
        """Creates the master role, or resets its password, with the privileges RDS gives its master user."""
        import pg8000.native

        connection = self.connector(
            user=self.environ.get("EMULATOR_DB_ADMIN", "platform"),
            password=self.environ["EMULATOR_DB_PASSWORD"],
            host=self.primary,
            port=self.PORT,
            database="postgres",
            ssl_context=self.ssl_context(),
        )
        try:
            role = pg8000.native.identifier(username)
            exists = connection.run("SELECT 1 FROM pg_roles WHERE rolname = :name", name=username)
            verb = "ALTER" if exists else "CREATE"
            connection.run(
                f"{verb} ROLE {role} WITH LOGIN CREATEDB CREATEROLE PASSWORD {pg8000.native.literal(password)}"
            )
            for granted in self.GRANTED_ROLES:
                connection.run(f"GRANT {pg8000.native.identifier(granted)} TO {role} WITH ADMIN OPTION")
            connection.run(f"GRANT CREATE ON DATABASE {pg8000.native.identifier(self.MAINTENANCE)} TO {role}")
        finally:
            connection.close()


class LocalStackSecrets:
    """Keeps the managed master secret of an instance in the Secrets Manager of LocalStack, in its account."""

    DEFAULT_KEY = "alias/aws/secretsmanager"
    CREDENTIAL = "test"

    def __init__(self, environ, client_factory):
        """Takes the environment of the Moto container and a function that creates a boto3 client."""
        self.environ = environ
        self.client_factory = client_factory

    def client(self, service, account_id, region):
        """Returns a LocalStack client in an account, which LocalStack takes from a 12-digit access key."""
        return self.client_factory(
            service,
            endpoint_url=self.environ.get("EMULATOR_AWS_ENDPOINT", "http://localstack:4566"),
            region_name=region,
            aws_access_key_id=account_id,
            aws_secret_access_key=self.CREDENTIAL,
        )


class RdsOnEmulatorPostgres:
    """Patches the Moto RDS models so instances, proxies and managed master secrets live on the emulator."""

    PASSWORD_LENGTH = 32

    @staticmethod
    def password():
        """Returns a generated password of letters and digits, which every client accepts unquoted."""
        alphabet = string.ascii_letters + string.digits
        return "".join(secrets.choice(alphabet) for _ in range(RdsOnEmulatorPostgres.PASSWORD_LENGTH))

    @staticmethod
    def install(environ=os.environ, connector=None, client_factory=None):
        """Replaces the endpoint of instances and proxies and the managed master secret of Moto."""
        from moto.rds import models

        if connector is None:
            import pg8000.native

            connector = pg8000.native.Connection
        if client_factory is None:
            import boto3

            client_factory = boto3.client

        postgres = EmulatorPostgres(environ, connector)
        localstack = LocalStackSecrets(environ, client_factory)

        def address(instance):
            return postgres.replica if instance.is_replica else postgres.primary

        original_proxy = models.DBProxy.__init__

        def construct_proxy(proxy, *args, **kwargs):
            original_proxy(proxy, *args, **kwargs)
            proxy.endpoint = postgres.primary

        class MasterUserSecret:
            """The managed master secret of an instance, in LocalStack, holding the role made in the PostgreSQL."""

            def __init__(self, resource, kms_key_id):
                self.resource = resource
                self.password = RdsOnEmulatorPostgres.password()
                postgres.ensure_master(resource.master_username, self.password)
                self.client = localstack.client("secretsmanager", resource.account_id, resource.region)
                self.kms = localstack.client("kms", resource.account_id, resource.region)
                arguments = {
                    "Name": f"rds!db-{secrets.token_hex(16)}",
                    "Description": f"Secret associated with primary RDS DB instance: {resource.arn}",
                    "SecretString": json.dumps({"username": resource.master_username, "password": self.password}),
                    "Tags": [{"Key": "aws:rds:primaryDBInstanceArn", "Value": resource.arn}],
                }
                if kms_key_id:
                    arguments["KmsKeyId"] = kms_key_id
                self.secret = self.client.create_secret(**arguments)
                self.key = kms_key_id or LocalStackSecrets.DEFAULT_KEY
                self._status = "creating"

            def delete_secret(self):
                self.client.delete_secret(SecretId=self.secret["ARN"], ForceDeleteWithoutRecovery=True)

            def rotate_secret(self):
                self._status = "rotating"

            @property
            def kms_key_id(self):
                return self.kms.describe_key(KeyId=self.key)["KeyMetadata"]["Arn"]

            @property
            def secret_arn(self):
                return self.secret["ARN"]

            @property
            def secret_status(self):
                status = self._status
                if status in ("creating", "rotating"):
                    self._status = "active"
                return status

        models.DBInstance.address = property(address)
        models.DBProxy.__init__ = construct_proxy
        models.MasterUserSecret = MasterUserSecret


class RdsReadBack:
    """Reads back what Moto stores of RDS without the fields AWS answers.

    A parameter set on a parameter group keeps no Source, and the Terraform AWS provider keeps only the parameters whose
    Source is `user`, as AWS marks the ones a user set, so it plans to set every parameter again. An instance drops the
    Performance Insights settings it was created or modified with. The parameters a user sets are marked `user`, and the
    instance keeps those settings, as RDS answers them.
    """

    USER = "user"
    INSIGHTS = {
        "EnablePerformanceInsights": "performance_insights_enabled",
        "PerformanceInsightsKMSKeyId": "performance_insights_kms_key_id",
        "PerformanceInsightsRetentionPeriod": "performance_insights_retention_period",
    }

    @staticmethod
    def value(raw):
        """Returns a query parameter as the type RDS answers: a boolean or a number when it reads as one."""
        if raw in ("true", "false"):
            return raw == "true"
        if isinstance(raw, str) and raw.isdigit():
            return int(raw)
        return raw

    @staticmethod
    def install():
        """Wraps the parameter update of a group and the create and modify of an instance."""
        from moto.rds.models import DBParameterGroup
        from moto.rds.responses import RDSResponse

        original_update = DBParameterGroup.update_parameters

        def update_parameters(group, new_parameters):
            new_parameters = list(new_parameters)
            original_update(group, new_parameters)
            for parameter in new_parameters:
                group.parameters[parameter["ParameterName"]].setdefault("Source", RdsReadBack.USER)

        DBParameterGroup.update_parameters = update_parameters
        for name in ("create_db_instance", "modify_db_instance"):
            original = getattr(RDSResponse, name)

            def keep_insights(response, original=original):
                result = original(response)
                instance = result.result["DBInstance"]
                for parameter, attribute in RdsReadBack.INSIGHTS.items():
                    raw = response._get_param(parameter)
                    if raw is not None:
                        setattr(instance, attribute, RdsReadBack.value(raw))
                return result

            setattr(RDSResponse, name, keep_insights)

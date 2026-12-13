"""Rotates the password of a PostgreSQL user secret with the single user strategy, as the AWS application does.

Secrets Manager calls the function once per step. createSecret stores a new password as AWSPENDING, setSecret sets it
on the user with the current password, testSecret logs in with it, and finishSecret moves AWSCURRENT to the pending
version. The connection uses TLS verified against rds-ca-bundle.pem next to the function, the CA of RDS in the account
it runs in. Secrets Manager is reached at the endpoint of the account the function runs in.
"""

import json
import os
import ssl

import boto3
import pg8000.native

CA_BUNDLE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "rds-ca-bundle.pem")
PENDING = "AWSPENDING"
CURRENT = "AWSCURRENT"


class SingleUserRotation:
    """Runs one step of the rotation of a PostgreSQL user secret."""

    def __init__(self, secrets, connect):
        """Takes the Secrets Manager client and a function that opens a connection from a secret dictionary."""
        self.secrets = secrets
        self.connect = connect

    def secret(self, arn, stage, token=None):
        """Returns the secret dictionary of a stage, of the given version when there is one."""
        arguments = {"SecretId": arn, "VersionStage": stage}
        if token is not None:
            arguments["VersionId"] = token
        return json.loads(self.secrets.get_secret_value(**arguments)["SecretString"])

    def create_secret(self, arn, token):
        """Stores the current secret with a new password as the pending version, unless it is there already."""
        current = self.secret(arn, CURRENT)
        try:
            self.secret(arn, PENDING, token)
            return
        except self.secrets.exceptions.ResourceNotFoundException:
            pass
        password = self.secrets.get_random_password(
            ExcludeCharacters=os.environ.get("EXCLUDE_CHARACTERS", "/@\"'\\")
        )["RandomPassword"]
        self.secrets.put_secret_value(
            SecretId=arn,
            ClientRequestToken=token,
            SecretString=json.dumps({**current, "password": password}),
            VersionStages=[PENDING],
        )

    def set_secret(self, arn, token):
        """Sets the pending password on the user, logged in with the current one."""
        current = self.secret(arn, CURRENT)
        pending = self.secret(arn, PENDING, token)
        connection = self.connect(current)
        try:
            connection.run(
                f"ALTER USER {pg8000.native.identifier(pending['username'])} "
                f"WITH PASSWORD {pg8000.native.literal(pending['password'])}"
            )
        finally:
            connection.close()

    def test_secret(self, arn, token):
        """Logs in with the pending password."""
        connection = self.connect(self.secret(arn, PENDING, token))
        try:
            connection.run("SELECT 1")
        finally:
            connection.close()

    def finish_secret(self, arn, token):
        """Moves AWSCURRENT to the pending version."""
        metadata = self.secrets.describe_secret(SecretId=arn)
        current = next(
            version for version, stages in metadata["VersionIdsToStages"].items() if CURRENT in stages
        )
        if current == token:
            return
        self.secrets.update_secret_version_stage(
            SecretId=arn, VersionStage=CURRENT, MoveToVersionId=token, RemoveFromVersionId=current
        )

    def run(self, event):
        """Runs the step the event names."""
        step = {
            "createSecret": self.create_secret,
            "setSecret": self.set_secret,
            "testSecret": self.test_secret,
            "finishSecret": self.finish_secret,
        }[event["Step"]]
        step(event["SecretId"], event["ClientRequestToken"])


def connect(secret):
    """Opens a TLS connection to the database of a secret dictionary, verified against the RDS CA bundle."""
    return pg8000.native.Connection(
        user=secret["username"],
        password=secret["password"],
        host=secret["host"],
        port=int(secret.get("port", 5432)),
        database=secret.get("dbname", "postgres"),
        ssl_context=ssl.create_default_context(cafile=CA_BUNDLE),
        timeout=10,
    )


def lambda_handler(event, context):
    """Entry point of the rotation function."""
    SingleUserRotation(boto3.client("secretsmanager"), connect).run(event)

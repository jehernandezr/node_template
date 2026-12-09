"""Answers the session of a temporary access key of LocalStack STS to the data planes of the emulator.

AWS checks the SigV4 signature of a request to a VPC Lattice service with the secret of the access key that signed it,
and evaluates the auth policies with the role behind that key. The task containers and the Lambda functions of the
emulator sign with keys LocalStack STS issued by AssumeRole, which keeps their secret and role; the VPC Lattice data
plane, which runs in Moto, reads them here: GET /_emulator/sts/sessions/<access key id> answers the account, the
assumed role ARN, the role ARN and the secret of the session, or 404.
"""

import json


class StsSessions:
    """Serves the session of each access key LocalStack STS issued, by its id."""

    PATH = "/_emulator/sts/sessions/<access_key_id>"

    @staticmethod
    def find(backends, access_key_id):
        """Returns the assumed role session of an access key id among the STS backends, or None."""
        for _, partitions in list(backends.items()):
            for _, backend in list(partitions.items()):
                session = backend.get_assumed_role_from_access_key(access_key_id)
                if session is not None:
                    return session
        return None

    @staticmethod
    def describe(session):
        """Returns what the data planes need of a session."""
        return {
            "accountId": session.account_id,
            "arn": session.arn,
            "roleArn": session.role_arn,
            "sessionName": session.session_name,
            "secretAccessKey": session.secret_access_key,
            "sessionToken": session.session_token,
        }

    @staticmethod
    def install():
        """Adds the route to the gateway of LocalStack."""
        from localstack.http import Response
        from localstack.services.edge import ROUTER
        from moto.sts.models import sts_backends

        def answer(request, access_key_id):
            session = StsSessions.find(sts_backends, access_key_id)
            if session is None:
                return Response(json.dumps({"message": "unknown access key"}), 404, mimetype="application/json")
            return Response(json.dumps(StsSessions.describe(session)), 200, mimetype="application/json")

        ROUTER.add(StsSessions.PATH, answer)

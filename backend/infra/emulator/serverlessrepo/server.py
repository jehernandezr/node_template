"""The Serverless Application Repository of the emulator stack.

Neither LocalStack Community nor Moto serves the Serverless Application Repository, so this server answers the calls
the Terraform AWS provider makes, for the applications in the `applications` folder next to it: GetApplication, and
CreateCloudFormationChangeSet, which packages the code of the application into the S3 of the caller's account and
creates the change set in the CloudFormation of LocalStack, which expands the SAM template, as the repository does in
AWS. The stack is named `serverlessrepo-<stack name>` and tagged with the application and version, as in AWS. Each call
runs in the account of the access key that signed it, which LocalStack takes as the account id.
"""

import io
import json
import os
import re
import sys
import zipfile
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse


class Application:
    """One application of the repository: its metadata, its SAM template and its code."""

    def __init__(self, folder):
        """Reads `application.json`, `template.yaml` and the `code` folder of an application."""
        self.folder = folder
        with open(os.path.join(folder, "application.json"), encoding="utf-8") as file:
            self.metadata = json.load(file)
        with open(os.path.join(folder, "template.yaml"), encoding="utf-8") as file:
            self.template = file.read()

    @property
    def name(self):
        """The name of the application, the last part of its id."""
        return self.metadata["name"]

    def view(self, application_id):
        """Returns the application as GetApplication answers it."""
        return {
            "applicationId": application_id,
            "name": self.name,
            "author": self.metadata["author"],
            "description": self.metadata["description"],
            "creationTime": self.metadata["creationTime"],
            "version": {
                "applicationId": application_id,
                "semanticVersion": self.metadata["semanticVersion"],
                "requiredCapabilities": self.metadata["requiredCapabilities"],
                "resourcesSupported": True,
                "creationTime": self.metadata["creationTime"],
                "parameterDefinitions": self.metadata["parameterDefinitions"],
                "templateUrl": f"https://emulator.invalid/{self.name}/template.yaml",
                "sourceCodeUrl": self.metadata["sourceCodeUrl"],
            },
        }

    def package(self, libraries):
        """Returns the zip of the code folder of the application with every library folder at its root."""
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
            for root in [os.path.join(self.folder, "code"), *libraries]:
                for directory, _, files in os.walk(root):
                    for name in files:
                        if name.endswith(".pyc"):
                            continue
                        path = os.path.join(directory, name)
                        archive.write(path, os.path.relpath(path, root))
        return buffer.getvalue()


class ServerlessRepository:
    """Answers the Serverless Application Repository calls against the applications it holds."""

    APPLICATION_TAG = "serverlessrepo:applicationId"
    VERSION_TAG = "serverlessrepo:semanticVersion"
    STACK_PREFIX = "serverlessrepo-"
    EXPAND = "CAPABILITY_AUTO_EXPAND"
    CREDENTIAL = re.compile(r"Credential=([^/]+)/[0-9]{8}/([a-z0-9-]+)/")
    SECRET = "test"

    def __init__(self, folder, libraries, cloud_endpoint, client_factory):
        """Loads every application folder, by name.

        Args:
            folder: The folder that holds one folder per application.
            libraries: Folders of Python libraries packaged with the code of every application.
            cloud_endpoint: The LocalStack endpoint for CloudFormation and S3.
            client_factory: Creates a boto3 client from a service name and its keyword arguments.
        """
        self.applications = {
            name: Application(os.path.join(folder, name))
            for name in sorted(os.listdir(folder))
            if os.path.isdir(os.path.join(folder, name))
        }
        self.libraries = libraries
        self.cloud_endpoint = cloud_endpoint
        self.client_factory = client_factory

    def application(self, application_id):
        """Returns the application an id names, by its last part, or None."""
        return self.applications.get(application_id.rsplit("/", 1)[-1])

    def client(self, service, authorization):
        """Returns a client of LocalStack in the account and region of the access key that signed the call."""
        match = self.CREDENTIAL.search(authorization or "")
        access_key, region = match.groups() if match else ("test", "us-east-1")
        return self.client_factory(
            service,
            endpoint_url=self.cloud_endpoint,
            region_name=region,
            aws_access_key_id=access_key,
            aws_secret_access_key=self.SECRET,
        )

    def get_application(self, application_id):
        """Answers GetApplication."""
        application = self.application(application_id)
        if application is None:
            return 404, {"errorCode": "NotFoundException", "message": f"Application {application_id} not found"}
        return 200, application.view(application_id)

    def create_change_set(self, application_id, request, authorization):
        """Answers CreateCloudFormationChangeSet: packages the code and creates the change set in LocalStack."""
        application = self.application(application_id)
        if application is None:
            return 404, {"errorCode": "NotFoundException", "message": f"Application {application_id} not found"}
        s3 = self.client("s3", authorization)
        cloudformation = self.client("cloudformation", authorization)
        account = self.client("sts", authorization).get_caller_identity()["Account"]
        bucket = f"nt-emulator-serverlessrepo-{account}"
        key = f"{application.name}/{application.metadata['semanticVersion']}.zip"
        s3.create_bucket(Bucket=bucket)
        s3.put_object(Bucket=bucket, Key=key, Body=application.package(self.libraries))
        stack_name = self.STACK_PREFIX + request["stackName"]
        version = request.get("semanticVersion") or application.metadata["semanticVersion"]
        existing = cloudformation.describe_stacks()["Stacks"]
        change_set_type = (
            "UPDATE"
            if any(stack["StackName"] == stack_name and stack["StackStatus"] != "DELETE_COMPLETE" for stack in existing)
            else "CREATE"
        )
        tags = [{"Key": tag["key"], "Value": tag["value"]} for tag in request.get("tags") or []]
        tags += [
            {"Key": self.APPLICATION_TAG, "Value": application_id},
            {"Key": self.VERSION_TAG, "Value": version},
        ]
        created = cloudformation.create_change_set(
            StackName=stack_name,
            ChangeSetName=request.get("changeSetName") or f"serverlessrepo-{int(datetime.now(timezone.utc).timestamp())}",
            ChangeSetType=change_set_type,
            TemplateBody=application.template.replace("${CodeBucket}", bucket).replace("${CodeKey}", key),
            Parameters=[
                {"ParameterKey": item["name"], "ParameterValue": item["value"]}
                for item in request.get("parameterOverrides") or []
            ],
            Capabilities=sorted(
                set(request.get("capabilities") or application.metadata["requiredCapabilities"]) | {self.EXPAND}
            ),
            Tags=tags,
        )
        return 201, {
            "applicationId": application_id,
            "changeSetId": created["Id"],
            "semanticVersion": version,
            "stackId": created["StackId"],
        }

    def handle(self, method, path, body, authorization):
        """Routes one request by method and path, and returns its status and JSON answer."""
        parsed = urlparse(path)
        parts = [unquote(part) for part in parsed.path.split("/") if part]
        if method == "GET" and len(parts) == 2 and parts[0] == "applications":
            return self.get_application(parts[1])
        if method == "POST" and len(parts) == 3 and parts[0] == "applications" and parts[2] == "changesets":
            return self.create_change_set(parts[1], json.loads(body or b"{}"), authorization)
        return 404, {"errorCode": "NotFoundException", "message": f"No route for {method} {parsed.path}"}


class RepositoryHandler(BaseHTTPRequestHandler):
    """Hands each HTTP request to the repository and writes its JSON answer."""

    repository = None

    def respond(self):
        """Reads the request, asks the repository and writes its answer."""
        length = int(self.headers.get("Content-Length") or 0)
        status, answer = self.repository.handle(
            self.command, self.path, self.rfile.read(length), self.headers.get("Authorization")
        )
        payload = json.dumps(answer).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    do_GET = respond
    do_POST = respond


def main():
    """Serves the repository on the port of SERVERLESSREPO_PORT."""
    import boto3

    here = os.path.dirname(os.path.abspath(__file__))
    RepositoryHandler.repository = ServerlessRepository(
        os.path.join(here, "applications"),
        [path for path in os.environ.get("SERVERLESSREPO_LIBRARIES", "").split(":") if path],
        os.environ["SERVERLESSREPO_CLOUD_ENDPOINT"],
        boto3.client,
    )
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("SERVERLESSREPO_PORT", "5100"))), RepositoryHandler).serve_forever()
    return 0


if __name__ == "__main__":
    sys.exit(main())

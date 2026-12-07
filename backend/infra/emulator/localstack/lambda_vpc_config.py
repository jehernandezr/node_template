"""Keeps the VPC configuration of a LocalStack Lambda function, with the VPC the EC2 of the emulator holds.

LocalStack resolves the VPC of a function's subnets in its own EC2 and drops the VPC configuration when EC2 is not
enabled in it. In the emulator EC2 is served by Moto, so every function lost its VpcConfig and the Terraform AWS
provider planned to set it again. The VPC is resolved through the AWS endpoint of the emulator, in the function's
account, as Lambda reads it from EC2.
"""

import functools
import os


class LambdaVpcConfigs:
    """Builds the VPC configuration of a LocalStack function against the EC2 behind the AWS endpoint of the emulator."""

    CREDENTIAL = "test"

    @staticmethod
    def install(environ=os.environ, client_factory=None):
        """Replaces how the LocalStack Lambda provider builds the VPC configuration of a function."""
        from localstack.services.lambda_ import provider as module
        from localstack.services.lambda_.provider import LambdaProvider

        if client_factory is None:
            import boto3

            client_factory = boto3.client

        original = LambdaProvider._build_vpc_config

        @functools.wraps(original)
        def build_vpc_config(provider, account_id, region_name, vpc_config=None):
            subnet_ids = (vpc_config or {}).get("SubnetIds") or []
            if not subnet_ids:
                return original(provider, account_id, region_name, vpc_config)
            ec2 = client_factory(
                "ec2",
                endpoint_url=environ.get("EMULATOR_AWS_ENDPOINT", "http://aws:4566"),
                region_name=region_name,
                aws_access_key_id=account_id,
                aws_secret_access_key=LambdaVpcConfigs.CREDENTIAL,
            )
            vpc_id = ec2.describe_subnets(SubnetIds=[subnet_ids[0]])["Subnets"][0]["VpcId"]
            return module.VpcConfig(
                vpc_id=vpc_id,
                security_group_ids=vpc_config.get("SecurityGroupIds", []),
                subnet_ids=subnet_ids,
            )

        LambdaProvider._build_vpc_config = build_vpc_config

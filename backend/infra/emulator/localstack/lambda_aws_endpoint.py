"""Points the AWS SDK of each LocalStack Lambda function at the AWS endpoint of the emulator.

LocalStack sets AWS_ENDPOINT_URL in each function container to itself, so a function reaches only the services
LocalStack serves and never those Moto serves, such as SES, ECS or RDS, which AWS answers at the same endpoints as the
rest. The container gets the router of the emulator instead, which sends each request to the emulator of its service,
as the ECS agent does for task containers.
"""

import functools
import os


class LambdaAwsEndpoint:
    """Sets AWS_ENDPOINT_URL of each function container to the router of the emulator."""

    ENDPOINT = "EMULATOR_LAMBDA_AWS_ENDPOINT"

    @staticmethod
    def install():
        """Wraps the environment LocalStack gives each execution environment of a function."""
        from localstack.services.lambda_.invocation.execution_environment import ExecutionEnvironment

        endpoint = os.environ.get(LambdaAwsEndpoint.ENDPOINT)
        if not endpoint:
            return
        original = ExecutionEnvironment.get_environment_variables

        @functools.wraps(original)
        def environment(execution_environment):
            variables = original(execution_environment)
            if "AWS_ENDPOINT_URL" in variables:
                variables["AWS_ENDPOINT_URL"] = endpoint
            return variables

        ExecutionEnvironment.get_environment_variables = environment

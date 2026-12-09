"""Initializes one execution environment of each LocalStack Lambda version before the version becomes Active.

A cold start of a Lambda function in AWS takes a second or two. In LocalStack it starts a container and loads the
function code, which for a large Node bundle on a small host takes longer than the five seconds an internal call
waits, so the first call after a deploy fails although AWS would answer it. Each version that LocalStack makes Active
first starts one on-demand environment, as the first invocation would, and keeps it for the next invocation; the
version stays Pending, and an update InProgress, until it is ready, as a deploy waits for AWS to be ready. A version
whose environment does not start becomes Active all the same, and its first invocation starts one as before.
"""

import functools
import logging

LOG = logging.getLogger(__name__)


class LambdaWarmStart:
    """Starts one execution environment of each on-demand LocalStack Lambda version as it becomes Active."""

    @staticmethod
    def warm(manager):
        """Starts one on-demand environment of a version manager and leaves it ready for the next invocation."""
        service = manager.assignment_service
        environment = service.start_environment(manager.id, manager.function_version)
        service.environments[manager.id][environment.id] = environment
        environment.reserve()
        environment.release()

    @staticmethod
    def install():
        """Wraps the start of the LocalStack Lambda version manager."""
        from localstack.aws.api.lambda_ import State
        from localstack.services.lambda_.invocation.version_manager import LambdaVersionManager

        original = LambdaVersionManager.start

        @functools.wraps(original)
        def start(manager):
            state = original(manager)
            if state.state != State.Active or manager.function_version.config.capacity_provider_config:
                return state
            try:
                LambdaWarmStart.warm(manager)
            except Exception as error:
                LOG.warning("Could not warm %s: %s", manager.function_arn, error)
            return state

        LambdaVersionManager.start = start

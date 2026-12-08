"""Starts a LocalStack Lambda function on the runtime image the engine already holds.

LocalStack pulls the image of a function's runtime from public.ecr.aws every time it starts a function version, even
when the engine holds it. The tags of those images move every day, so each start downloads hundreds of megabytes again,
and on a slow network the function stays Pending past every waiter, while in AWS a function is Active in seconds. An
image the engine holds is used as it is; only a missing image is pulled.
"""

import functools


class LambdaRuntimeImages:
    """Pulls the runtime image of a LocalStack function only when the engine does not hold it."""

    @staticmethod
    def install():
        """Wraps the runtime image check of the LocalStack Docker runtime executor."""
        from localstack.services.lambda_.invocation import docker_runtime_executor as executor

        original = executor._ensure_runtime_image_present

        @functools.wraps(original)
        def ensure_present(image, platform):
            if (image, platform) in executor.PULLED_IMAGES:
                return
            try:
                executor.CONTAINER_CLIENT.inspect_image(image, pull=False)
            except Exception:
                return original(image, platform)
            executor.PULLED_IMAGES.add((image, platform))

        executor._ensure_runtime_image_present = ensure_present

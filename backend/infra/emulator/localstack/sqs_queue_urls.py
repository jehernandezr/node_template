"""Names each LocalStack queue by the URL AWS gives it: `https://sqs.<region>.amazonaws.com/<account>/<name>`.

An SQS client sends each call on a queue to the host of its URL, whatever endpoint it was given, so a URL must name
a host every client of the emulator reaches as it reaches AWS. LocalStack names its queues under its own host. The
AWS form resolves as the other AWS endpoints do: the DNS of the emulator answers it, for the ECS tasks and the Lambda
functions, with the Moto container, whose public AWS endpoints relay it to the AWS router; the host reaches the same
plane through the proxy of the emulator. LocalStack reads a queue URL of that form as its standard endpoint strategy.
"""

import functools


class SqsQueueUrls:
    """Returns the AWS URL of each LocalStack queue."""

    @staticmethod
    def install():
        """Wraps the URL of the LocalStack queue model."""
        from localstack.services.sqs.models import SqsQueue

        original = SqsQueue.url

        @functools.wraps(original)
        def url(queue, context):
            return f"https://sqs.{queue.region}.amazonaws.com/{queue.account_id}/{queue.name}"

        SqsQueue.url = url

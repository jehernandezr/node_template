"""Removes a cleared redrive allow policy from a LocalStack SQS queue.

SQS removes the RedriveAllowPolicy of a queue that SetQueueAttributes sets to an empty string. LocalStack removes an
empty Policy or RedrivePolicy but keeps an empty RedriveAllowPolicy, so the destroy of
`aws_sqs_queue_redrive_allow_policy` waits forever for the attribute to go. The empty attribute is removed, as SQS does.
"""

import functools


class SqsRedriveAllowPolicyClears:
    """Removes the RedriveAllowPolicy that SetQueueAttributes clears on a LocalStack queue."""

    ATTRIBUTE = "RedriveAllowPolicy"

    @staticmethod
    def install():
        """Wraps SetQueueAttributes of the LocalStack SQS provider, keeping its handler markers."""
        from localstack.services.sqs.provider import SqsProvider

        original = SqsProvider.set_queue_attributes

        @functools.wraps(original)
        def set_queue_attributes(provider, context, queue_url, attributes, **kwargs):
            result = original(provider, context, queue_url, attributes, **kwargs)
            if (attributes or {}).get(SqsRedriveAllowPolicyClears.ATTRIBUTE) == "":
                queue = provider._resolve_queue(context, queue_url=queue_url)
                queue.attributes.pop(SqsRedriveAllowPolicyClears.ATTRIBUTE, None)
            return result

        SqsProvider.set_queue_attributes = set_queue_attributes

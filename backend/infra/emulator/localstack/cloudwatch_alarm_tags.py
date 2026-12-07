"""Tags a CloudWatch alarm of LocalStack with the tags it was created with.

The CloudWatch provider of LocalStack stores the Tags of PutMetricAlarm and PutCompositeAlarm on the alarm but never in
its tag store, so ListTagsForResource answers none and the Terraform AWS provider plans to add every tag again. The
alarm is tagged when it is put, as CloudWatch does.
"""

import functools


class CloudWatchAlarmTags:
    """Tags each alarm LocalStack puts with the Tags of the request."""

    OPERATIONS = ("put_metric_alarm", "put_composite_alarm")

    @staticmethod
    def install():
        """Wraps the put operations of the LocalStack CloudWatch provider, keeping their handler markers."""
        from localstack.services.cloudwatch.provider_v2 import CloudwatchProvider

        for name in CloudWatchAlarmTags.OPERATIONS:
            original = getattr(CloudwatchProvider, name)

            @functools.wraps(original)
            def put_and_tag(provider, context, request, original=original):
                result = original(provider, context, request)
                tags = request.get("Tags")
                if tags:
                    store = provider.get_store(context.account_id, context.region)
                    for alarm in store.alarms.values():
                        if alarm.alarm["AlarmName"] == request["AlarmName"]:
                            store.TAGS.tag_resource(alarm.alarm["AlarmArn"], tags)
                return result

            setattr(CloudwatchProvider, name, put_and_tag)

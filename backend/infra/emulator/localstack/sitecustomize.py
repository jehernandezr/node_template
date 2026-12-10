"""Closes the gaps of LocalStack that keep the Terraform stacks from deploying to it unchanged.

Python imports this module at startup because the emulator compose file puts its folder on PYTHONPATH. Each module
of the folder fixes one behavior so LocalStack answers as AWS does; nothing here changes the real path. A Python
process without LocalStack on its path, such as a tool LocalStack starts, skips the patches.
"""

import importlib.util

if importlib.util.find_spec("localstack") is not None:
    from cbor_undeclared_members import CborUndeclaredMembers
    from cloudwatch_alarm_tags import CloudWatchAlarmTags
    from lambda_aws_endpoint import LambdaAwsEndpoint
    from lambda_dns import LambdaDns
    from lambda_kms_keys import LambdaKmsKeys
    from lambda_runtime_images import LambdaRuntimeImages
    from lambda_vpc_config import LambdaVpcConfigs
    from lambda_warm_start import LambdaWarmStart
    from secretsmanager_managed_names import SecretsManagerManagedNames
    from sqs_queue_urls import SqsQueueUrls
    from sqs_redrive_allow_policy import SqsRedriveAllowPolicyClears
    from sts_sessions import StsSessions

    for patch in (
        CborUndeclaredMembers,
        CloudWatchAlarmTags,
        LambdaAwsEndpoint,
        LambdaDns,
        LambdaKmsKeys,
        LambdaRuntimeImages,
        LambdaVpcConfigs,
        LambdaWarmStart,
        SecretsManagerManagedNames,
        SqsQueueUrls,
        SqsRedriveAllowPolicyClears,
        StsSessions,
    ):
        patch.install()

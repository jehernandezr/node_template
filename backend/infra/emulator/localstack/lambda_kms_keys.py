"""Keeps the KMS key of a LocalStack Lambda function and answers it with its configuration.

LocalStack drops the KMSKeyArn a function is created or updated with, so its configuration never names the key that
encrypts its environment and the Terraform AWS provider plans to set it again. The key is kept by function and
answered with the configuration of each of its versions, as Lambda does.
"""

import functools


class LambdaKmsKeys:
    """Keeps the KMSKeyArn of each LocalStack function, by account, region and name, and answers it."""

    KEYS = {}

    @staticmethod
    def name(function_name):
        """Returns the name of a function from its name or ARN."""
        if ":function:" in function_name:
            return function_name.split(":function:")[1].split(":")[0]
        return function_name

    @staticmethod
    def install():
        """Wraps create, update and delete of the LocalStack Lambda provider and the configuration it answers."""
        from localstack.services.lambda_ import api_utils
        from localstack.services.lambda_.provider import LambdaProvider

        keys = LambdaKmsKeys.KEYS
        name = LambdaKmsKeys.name

        def keep(context, request):
            if "KMSKeyArn" in request:
                key = (context.account_id, context.region, name(request["FunctionName"]))
                if request["KMSKeyArn"]:
                    keys[key] = request["KMSKeyArn"]
                else:
                    keys.pop(key, None)

        for operation in ("create_function", "update_function_configuration"):
            original = getattr(LambdaProvider, operation)

            @functools.wraps(original)
            def keep_key(provider, context, request, original=original):
                keep(context, request)
                return original(provider, context, request)

            setattr(LambdaProvider, operation, keep_key)

        original_delete = LambdaProvider.delete_function

        @functools.wraps(original_delete)
        def delete_function(provider, context, function_name, qualifier=None, **kwargs):
            result = original_delete(provider, context, function_name, qualifier, **kwargs)
            if qualifier is None:
                keys.pop((context.account_id, context.region, name(function_name)), None)
            return result

        original_out = api_utils.map_config_out

        @functools.wraps(original_out)
        def map_config_out(version, *args, **kwargs):
            configuration = original_out(version, *args, **kwargs)
            key = keys.get((version.id.account, version.id.region, version.id.function_name))
            if key:
                configuration["KMSKeyArn"] = key
            return configuration

        LambdaProvider.delete_function = delete_function
        api_utils.map_config_out = map_config_out

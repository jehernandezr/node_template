"""Adds the tags of Application Auto Scaling to the Moto server.

Moto 5.2 drops the Tags of RegisterScalableTarget and has no TagResource, UntagResource or ListTagsForResource for
Application Auto Scaling. The Terraform AWS provider lists the tags of a scalable target after every create, so
`aws_appautoscaling_target` could not be created. The tags a target is registered or tagged with are kept by its ARN
and listed, as Application Auto Scaling does.
"""

import json


class ApplicationAutoScalingTags:
    """Keeps and lists the tags of Application Auto Scaling resources on the Moto backend."""

    STORE = "_tags"

    @staticmethod
    def tags(backend):
        """Returns the tags of the backend, by resource ARN, created empty the first time."""
        if not hasattr(backend, ApplicationAutoScalingTags.STORE):
            setattr(backend, ApplicationAutoScalingTags.STORE, {})
        return getattr(backend, ApplicationAutoScalingTags.STORE)

    @staticmethod
    def install():
        """Wraps RegisterScalableTarget and adds the three tag operations to the Moto response."""
        from moto.applicationautoscaling.responses import ApplicationAutoScalingResponse

        ops = ApplicationAutoScalingTags
        original_register = ApplicationAutoScalingResponse.register_scalable_target

        def register_scalable_target(response):
            answer = original_register(response)
            tags = response._get_param("Tags")
            if tags:
                arn = json.loads(answer)["ScalableTargetARN"]
                ops.tags(response.applicationautoscaling_backend).setdefault(arn, {}).update(tags)
            return answer

        def tag_resource(response):
            arn = response._get_param("ResourceARN")
            ops.tags(response.applicationautoscaling_backend).setdefault(arn, {}).update(response._get_param("Tags") or {})
            return json.dumps({})

        def untag_resource(response):
            stored = ops.tags(response.applicationautoscaling_backend).get(response._get_param("ResourceARN"), {})
            for key in response._get_param("TagKeys") or []:
                stored.pop(key, None)
            return json.dumps({})

        def list_tags_for_resource(response):
            arn = response._get_param("ResourceARN")
            return json.dumps({"Tags": ops.tags(response.applicationautoscaling_backend).get(arn, {})})

        ApplicationAutoScalingResponse.register_scalable_target = register_scalable_target
        ApplicationAutoScalingResponse.tag_resource = tag_resource
        ApplicationAutoScalingResponse.untag_resource = untag_resource
        ApplicationAutoScalingResponse.list_tags_for_resource = list_tags_for_resource

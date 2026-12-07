"""Adds the CloudFront cache, origin request and response headers policies to the Moto server.

Moto 5.2 implements CloudFront distributions but none of the policy APIs the distributions of the edge stack use, so
the stack cannot look up the managed policies by name nor create its own. The three kinds of policy are stored and
answered as CloudFront does: created, read with or without their identity, updated, deleted and listed, with the
managed policies of AWS, under their ids, among them.
"""

import uuid
from datetime import datetime, timezone


class CloudFrontPolicies:
    """Serves the three CloudFront policy APIs from stores on the Moto CloudFront backend."""

    MANAGED_CACHE = {
        "658327ea-f89d-4fab-a63d-7e88639e58f6": {
            "Name": "Managed-CachingOptimized",
            "Comment": "Policy with caching enabled. Supports Gzip and Brotli compression.",
            "DefaultTTL": 86400,
            "MaxTTL": 31536000,
            "MinTTL": 1,
            "ParametersInCacheKeyAndForwardedToOrigin": {
                "EnableAcceptEncodingGzip": True,
                "EnableAcceptEncodingBrotli": True,
                "HeadersConfig": {"HeaderBehavior": "none"},
                "CookiesConfig": {"CookieBehavior": "none"},
                "QueryStringsConfig": {"QueryStringBehavior": "none"},
            },
        },
        "4135ea2d-6df8-44a3-9df3-4b5a84be39ad": {
            "Name": "Managed-CachingDisabled",
            "Comment": "Policy with caching disabled",
            "DefaultTTL": 0,
            "MaxTTL": 0,
            "MinTTL": 0,
            "ParametersInCacheKeyAndForwardedToOrigin": {
                "EnableAcceptEncodingGzip": False,
                "EnableAcceptEncodingBrotli": False,
                "HeadersConfig": {"HeaderBehavior": "none"},
                "CookiesConfig": {"CookieBehavior": "none"},
                "QueryStringsConfig": {"QueryStringBehavior": "none"},
            },
        },
    }
    MANAGED_ORIGIN_REQUEST = {
        "b689b0a8-53d0-40ab-baf2-68738e2966ac": {
            "Name": "Managed-AllViewerExceptHostHeader",
            "Comment": "Policy to forward all parameters in viewer requests except for the Host header",
            "HeadersConfig": {
                "HeaderBehavior": "allExcept",
                "Headers": {"Quantity": 1, "Items": ["host"]},
            },
            "CookiesConfig": {"CookieBehavior": "all"},
            "QueryStringsConfig": {"QueryStringBehavior": "all"},
        },
    }
    KINDS = {
        "cache": ("CachePolicy", "CachePolicyConfig", "CachePolicyList", MANAGED_CACHE),
        "origin_request": (
            "OriginRequestPolicy",
            "OriginRequestPolicyConfig",
            "OriginRequestPolicyList",
            MANAGED_ORIGIN_REQUEST,
        ),
        "response_headers": ("ResponseHeadersPolicy", "ResponseHeadersPolicyConfig", "ResponseHeadersPolicyList", {}),
    }
    PATHS = {
        "cache": "cache-policy",
        "origin_request": "origin-request-policy",
        "response_headers": "response-headers-policy",
    }

    @staticmethod
    def store(backend, kind):
        """Returns the policies of a kind on a backend, by id, with the managed ones the first time."""
        name = f"_{kind}_policies"
        if not hasattr(backend, name):
            managed = CloudFrontPolicies.KINDS[kind][3]
            setattr(
                backend,
                name,
                {
                    policy_id: {"config": dict(config), "type": "managed", "etag": "E" + policy_id[:12].upper()}
                    for policy_id, config in managed.items()
                },
            )
        return getattr(backend, name)

    @staticmethod
    def view(kind, policy_id, stored):
        """Returns a stored policy as CloudFront answers it."""
        shape, config_shape, _, _ = CloudFrontPolicies.KINDS[kind]
        return {"Id": policy_id, "LastModifiedTime": datetime.now(timezone.utc), config_shape: stored["config"]}

    @staticmethod
    def install():
        """Adds the operations and their routes to the Moto CloudFront response."""
        from moto.cloudfront import urls
        from moto.cloudfront.responses import CloudFrontResponse
        from moto.core.exceptions import ServiceException
        from moto.core.responses import ActionResult, EmptyResult

        ops = CloudFrontPolicies

        class NoSuchPolicy(ServiceException):
            code = "NoSuchResource"

        def operations(kind):
            shape, config_shape, list_shape, _ = ops.KINDS[kind]

            def found(response):
                policy_id = response._get_param("Id")
                stored = ops.store(response.backend, kind).get(policy_id)
                if stored is None:
                    raise NoSuchPolicy(f"The {shape} {policy_id} does not exist.")
                return policy_id, stored

            def create(response):
                policy_id = str(uuid.uuid4())
                stored = {"config": response._get_param(config_shape, {}), "type": "custom", "etag": uuid.uuid4().hex[:14].upper()}
                ops.store(response.backend, kind)[policy_id] = stored
                return ActionResult(
                    {
                        shape: ops.view(kind, policy_id, stored),
                        "Location": f"https://cloudfront.amazonaws.com/2020-05-31/{ops.PATHS[kind]}/{policy_id}",
                        "ETag": stored["etag"],
                    }
                )

            def get(response):
                policy_id, stored = found(response)
                return ActionResult({shape: ops.view(kind, policy_id, stored), "ETag": stored["etag"]})

            def get_config(response):
                _, stored = found(response)
                return ActionResult({config_shape: stored["config"], "ETag": stored["etag"]})

            def update(response):
                policy_id, stored = found(response)
                stored["config"] = response._get_param(config_shape, {})
                stored["etag"] = uuid.uuid4().hex[:14].upper()
                return ActionResult({shape: ops.view(kind, policy_id, stored), "ETag": stored["etag"]})

            def delete(response):
                policy_id, _ = found(response)
                del ops.store(response.backend, kind)[policy_id]
                return EmptyResult()

            def listed(response):
                wanted = response._get_param("Type")
                items = [
                    {"Type": stored["type"], shape: ops.view(kind, policy_id, stored)}
                    for policy_id, stored in ops.store(response.backend, kind).items()
                    if wanted in (None, "", stored["type"])
                ]
                return ActionResult(
                    {list_shape: {"MaxItems": 100, "Quantity": len(items), "Items": items}}
                )

            return {
                f"create_{kind}_policy": create,
                f"get_{kind}_policy": get,
                f"get_{kind}_policy_config": get_config,
                f"update_{kind}_policy": update,
                f"delete_{kind}_policy": delete,
                f"list_{kind}_policies": listed,
            }

        for kind, path in ops.PATHS.items():
            for name, operation in operations(kind).items():
                setattr(CloudFrontResponse, name, operation)
            urls.url_paths[f"{{0}}/2020-05-31/{path}$"] = CloudFrontResponse.dispatch
            urls.url_paths[f"{{0}}/2020-05-31/{path}/(?P<policy_id>[^/]+)$"] = CloudFrontResponse.dispatch
            urls.url_paths[f"{{0}}/2020-05-31/{path}/(?P<policy_id>[^/]+)/config$"] = CloudFrontResponse.dispatch


class CloudFrontDistributionReadBack:
    """Reads a Moto CloudFront distribution back as CloudFront answers it.

    Moto 5.2 gives every cache behavior forwarded values, also one that names a cache policy, which CloudFront answers
    without them; it reports the CloudFront default certificate when the distribution names an ACM or IAM certificate;
    and it drops the origin access control of an origin. The Terraform AWS provider then plans to remove the forwarded
    values and the default certificate and to replace the origin. A behavior with a cache policy has no forwarded
    values, a distribution with a certificate of its own does not use the default one, and an origin keeps its access
    control.
    """

    @staticmethod
    def install():
        """Wraps the constructors of the Moto cache behavior, viewer certificate and origin."""
        from moto.cloudfront import models

        original_behavior = models.DefaultCacheBehaviour.__init__
        original_certificate = models.ViewerCertificate.__init__
        original_origin = models.Origin.__init__

        def construct_behavior(behavior, config):
            original_behavior(behavior, config)
            if config.get("CachePolicyId"):
                behavior.forwarded_values = None

        def construct_certificate(certificate, config):
            original_certificate(certificate, config)
            if "CloudFrontDefaultCertificate" not in config and (
                config.get("ACMCertificateArn") or config.get("IAMCertificateId")
            ):
                certificate.cloud_front_default_certificate = False
                certificate.certificate_source = "acm" if config.get("ACMCertificateArn") else "iam"

        def construct_origin(origin, config):
            original_origin(origin, config)
            origin.origin_access_control_id = config.get("OriginAccessControlId") or ""

        models.DefaultCacheBehaviour.__init__ = construct_behavior
        models.ViewerCertificate.__init__ = construct_certificate
        models.Origin.__init__ = construct_origin

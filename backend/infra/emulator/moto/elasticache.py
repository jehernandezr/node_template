"""Adds ElastiCache serverless caches and user groups to the Moto server, served by the Valkey of the emulator.

Moto 5.2 implements ElastiCache users but neither serverless caches nor user groups, and refuses tags on their ARNs,
so `aws_elasticache_serverless_cache` and `aws_elasticache_user_group` cannot be created. Both are stored and read
back, modified and deleted as ElastiCache does, and a serverless cache answers at the Valkey of the emulator stack
(EMULATOR_CACHE_HOST and EMULATOR_CACHE_PORT in the environment of the Moto container), the data plane that stands
for the cache, as a serverless cache answers at its endpoint.
"""

import os
import re
from datetime import datetime, timezone


class ElastiCacheServerless:
    """Stores serverless caches and user groups in the Moto ElastiCache backend and answers their operations."""

    CACHES = "_serverless_caches"
    GROUPS = "_user_groups"
    TAGGABLE = re.compile(
        r"^arn:aws:elasticache:.*:[0-9]*:(cluster|snapshot|subnetgroup|replicationgroup|user|serverlesscache|usergroup):.*$"
    )
    CACHE_FIELDS = (
        "Description",
        "CacheUsageLimits",
        "SecurityGroupIds",
        "UserGroupId",
        "SnapshotRetentionLimit",
        "DailySnapshotTime",
    )

    @staticmethod
    def store(backend, name):
        """Returns the dictionary of a kind of resource on a backend, created empty the first time."""
        if not hasattr(backend, name):
            setattr(backend, name, {})
        return getattr(backend, name)

    @staticmethod
    def install(environ=os.environ):
        """Adds the operations to the Moto ElastiCache response and accepts tags on the new ARNs."""
        from moto.elasticache.exceptions import ElastiCacheException
        from moto.elasticache.models import ElastiCacheBackend
        from moto.elasticache.responses import ElastiCacheResponse
        from moto.core.responses import ActionResult

        class ServerlessCacheNotFoundFault(ElastiCacheException):
            code = "ServerlessCacheNotFoundFault"

        class UserGroupNotFound(ElastiCacheException):
            code = "UserGroupNotFound"

        ops = ElastiCacheServerless
        original_backend = ElastiCacheBackend.__init__

        def construct_backend(backend, *args, **kwargs):
            original_backend(backend, *args, **kwargs)
            backend.arn_regex = ops.TAGGABLE

        def arn(response, kind, name):
            return f"arn:aws:elasticache:{response.region}:{response.current_account}:{kind}:{name}"

        def tag(response, resource_arn):
            tags = response._get_param("Tags") or []
            if tags:
                response.elasticache_backend.tagging_service.tag_resource(resource_arn, tags)

        def cache(response, name):
            found = ops.store(response.elasticache_backend, ops.CACHES).get(name)
            if found is None:
                raise ServerlessCacheNotFoundFault(f"Serverless cache {name} not found.")
            return found

        def group(response, group_id):
            found = ops.store(response.elasticache_backend, ops.GROUPS).get(group_id)
            if found is None:
                raise UserGroupNotFound(f"User group {group_id} not found.")
            return found

        def create_serverless_cache(response):
            name = response._get_param("ServerlessCacheName")
            endpoint = {
                "Address": environ.get("EMULATOR_CACHE_HOST", "valkey"),
                "Port": int(environ.get("EMULATOR_CACHE_PORT", "6379")),
            }
            view = {
                "ServerlessCacheName": name,
                "Description": response._get_param("Description") or "",
                "CreateTime": datetime.now(timezone.utc),
                "Status": "available",
                "Engine": response._get_param("Engine"),
                "MajorEngineVersion": response._get_param("MajorEngineVersion"),
                "FullEngineVersion": f"{response._get_param('MajorEngineVersion')}.0",
                "CacheUsageLimits": response._get_param("CacheUsageLimits") or {},
                "KmsKeyId": response._get_param("KmsKeyId"),
                "SecurityGroupIds": response._get_param("SecurityGroupIds") or [],
                "Endpoint": endpoint,
                "ReaderEndpoint": dict(endpoint),
                "ARN": arn(response, "serverlesscache", name),
                "UserGroupId": response._get_param("UserGroupId"),
                "SubnetIds": response._get_param("SubnetIds") or [],
                "SnapshotRetentionLimit": response._get_param("SnapshotRetentionLimit") or 0,
                "DailySnapshotTime": response._get_param("DailySnapshotTime") or "03:00",
            }
            ops.store(response.elasticache_backend, ops.CACHES)[name] = view
            tag(response, view["ARN"])
            return ActionResult({"ServerlessCache": view})

        def describe_serverless_caches(response):
            name = response._get_param("ServerlessCacheName")
            caches = [cache(response, name)] if name else list(ops.store(response.elasticache_backend, ops.CACHES).values())
            return ActionResult({"ServerlessCaches": caches})

        def modify_serverless_cache(response):
            view = cache(response, response._get_param("ServerlessCacheName"))
            for field in ops.CACHE_FIELDS:
                value = response._get_param(field)
                if value is not None:
                    view[field] = value
            if response._get_param("RemoveUserGroup"):
                view["UserGroupId"] = None
            return ActionResult({"ServerlessCache": view})

        def delete_serverless_cache(response):
            name = response._get_param("ServerlessCacheName")
            view = cache(response, name)
            del ops.store(response.elasticache_backend, ops.CACHES)[name]
            return ActionResult({"ServerlessCache": {**view, "Status": "deleting"}})

        def link(response, group_id, user_ids, linked):
            for user_id in user_ids:
                user = response.elasticache_backend.users.get(user_id)
                if user is None:
                    continue
                if linked and group_id not in user.user_group_ids:
                    user.user_group_ids.append(group_id)
                if not linked and group_id in user.user_group_ids:
                    user.user_group_ids.remove(group_id)

        def create_user_group(response):
            group_id = response._get_param("UserGroupId")
            user_ids = response._get_param("UserIds") or []
            view = {
                "UserGroupId": group_id,
                "Status": "active",
                "Engine": response._get_param("Engine"),
                "UserIds": list(user_ids),
                "MinimumEngineVersion": "6.0",
                "ReplicationGroups": [],
                "ServerlessCaches": [],
                "ARN": arn(response, "usergroup", group_id),
            }
            ops.store(response.elasticache_backend, ops.GROUPS)[group_id] = view
            link(response, group_id, user_ids, True)
            tag(response, view["ARN"])
            return ActionResult(view)

        def describe_user_groups(response):
            group_id = response._get_param("UserGroupId")
            groups = [group(response, group_id)] if group_id else list(ops.store(response.elasticache_backend, ops.GROUPS).values())
            return ActionResult({"UserGroups": groups})

        def modify_user_group(response):
            view = group(response, response._get_param("UserGroupId"))
            added = response._get_param("UserIdsToAdd") or []
            removed = response._get_param("UserIdsToRemove") or []
            view["UserIds"] = [user for user in view["UserIds"] if user not in removed] + [
                user for user in added if user not in view["UserIds"]
            ]
            link(response, view["UserGroupId"], added, True)
            link(response, view["UserGroupId"], removed, False)
            return ActionResult(view)

        def delete_user_group(response):
            group_id = response._get_param("UserGroupId")
            view = group(response, group_id)
            del ops.store(response.elasticache_backend, ops.GROUPS)[group_id]
            link(response, group_id, view["UserIds"], False)
            return ActionResult({**view, "Status": "deleting"})

        ElastiCacheBackend.__init__ = construct_backend
        for operation in (
            create_serverless_cache,
            describe_serverless_caches,
            modify_serverless_cache,
            delete_serverless_cache,
            create_user_group,
            describe_user_groups,
            modify_user_group,
            delete_user_group,
        ):
            setattr(ElastiCacheResponse, operation.__name__, operation)

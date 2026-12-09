"""Adds ElastiCache serverless caches and user groups to the Moto server, served by the Valkey of the emulator.

Moto 5.2 implements ElastiCache users but neither serverless caches nor user groups, and refuses tags on their ARNs,
so `aws_elasticache_serverless_cache` and `aws_elasticache_user_group` cannot be created. Both are stored and read
back, modified and deleted as ElastiCache does, and a serverless cache answers at the Valkey of the emulator stack
(EMULATOR_CACHE_HOST and EMULATOR_CACHE_PORT in the environment of the Moto container), the data plane that stands
for the cache, as a serverless cache answers at its endpoint.

The users of the user group of a serverless cache are the ACL users of its nodes, as ElastiCache applies them: each one
is set on every node of the Valkey cluster with its access string when the group, the cache or the user changes, and
removed when it leaves them. The `default` user stays as the emulator stack needs it, and an IAM-authenticated user
takes any token as its password: Valkey cannot check a SigV4 token.
"""

import os
import re
import socket
import ssl
from datetime import datetime, timezone


class ValkeyAcl:
    """Sets and removes ACL users on every node of a Valkey cluster, over TLS with the CA of the emulator."""

    def __init__(self, host, port, ca_file, timeout=5):
        """Takes the address of one node of the cluster, the CA file of its certificate and the timeout in seconds."""
        self.host = host
        self.port = port
        self.ca_file = ca_file
        self.timeout = timeout

    @staticmethod
    def encode(*parts):
        """Returns a command in the RESP protocol."""
        lines = [f"*{len(parts)}".encode()]
        for part in parts:
            data = str(part).encode("utf-8")
            lines += [f"${len(data)}".encode(), data]
        return b"\r\n".join(lines) + b"\r\n"

    @staticmethod
    def read(stream):
        """Reads one RESP reply, raising its error."""
        line = stream.readline().rstrip(b"\r\n")
        kind, rest = line[:1], line[1:].decode("utf-8")
        if kind == b"-":
            raise RuntimeError(rest)
        if kind == b"$":
            size = int(rest)
            return None if size < 0 else stream.read(size + 2)[:-2].decode("utf-8")
        if kind == b"*":
            return [ValkeyAcl.read(stream) for _ in range(max(int(rest), 0))]
        return rest

    def command(self, host, *parts):
        """Sends one command to a node and returns its reply."""
        context = ssl.create_default_context(cafile=self.ca_file)
        with socket.create_connection((host, self.port), timeout=self.timeout) as raw:
            with context.wrap_socket(raw, server_hostname=host) as connection:
                connection.sendall(self.encode(*parts))
                return self.read(connection.makefile("rb"))

    def nodes(self):
        """Returns the host names of the nodes of the cluster, as CLUSTER NODES announces them."""
        hosts = []
        for line in (self.command(self.host, "CLUSTER", "NODES") or "").splitlines():
            address = line.split(" ")[1] if " " in line else ""
            hostname = address.partition(",")[2]
            hosts.append(hostname or address.partition(":")[0])
        return hosts or [self.host]

    def apply(self, users, removed):
        """Sets each user, by name, to its access string and password rules on every node, and deletes the removed."""
        for host in self.nodes():
            for name, rules in users.items():
                self.command(host, "ACL", "SETUSER", name, "reset", *rules)
            if removed:
                self.command(host, "ACL", "DELUSER", *removed)


class ElastiCacheServerless:
    """Stores serverless caches and user groups in the Moto ElastiCache backend and answers their operations."""

    CACHES = "_serverless_caches"
    GROUPS = "_user_groups"
    APPLIED = "_acl_users"
    KEPT = "default"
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
    def rules(user):
        """Returns the ACL rules of an ElastiCache user: its passwords, or any password, then its access string."""
        passwords = getattr(user, "passwords", None) or []
        secrets = [f">{password}" for password in passwords] if passwords else ["nopass"]
        return secrets + (user.access_string or "").split()

    @staticmethod
    def sync(backend, acl):
        """Applies the users of the user groups of the serverless caches of a backend to the cluster, logging a
        failure as ElastiCache reports a user group it could not apply without failing the call that changed it."""
        groups = ElastiCacheServerless.store(backend, ElastiCacheServerless.GROUPS)
        users = {}
        for cache in ElastiCacheServerless.store(backend, ElastiCacheServerless.CACHES).values():
            for user_id in (groups.get(cache.get("UserGroupId")) or {}).get("UserIds", []):
                user = backend.users.get(user_id)
                if user is not None and user.name != ElastiCacheServerless.KEPT:
                    users[user.name] = ElastiCacheServerless.rules(user)
        applied = ElastiCacheServerless.store(backend, ElastiCacheServerless.APPLIED)
        removed = sorted(set(applied) - set(users))
        try:
            acl.apply(users, removed)
        except (OSError, RuntimeError) as error:
            print(f"elasticache: the users of the cache were not applied: {error}", flush=True)
            return
        applied.clear()
        applied.update(users)

    @staticmethod
    def install(environ=os.environ, acl=None):
        """Adds the operations to the Moto ElastiCache response, accepts tags on the new ARNs and applies the users of
        each cache to the Valkey cluster through an ACL applier (a ValkeyAcl of the emulator cache by default)."""
        from moto.elasticache.exceptions import ElastiCacheException
        from moto.elasticache.models import ElastiCacheBackend
        from moto.elasticache.responses import ElastiCacheResponse
        from moto.core.responses import ActionResult

        class ServerlessCacheNotFoundFault(ElastiCacheException):
            code = "ServerlessCacheNotFoundFault"

        class UserGroupNotFound(ElastiCacheException):
            code = "UserGroupNotFound"

        ops = ElastiCacheServerless
        acl = acl or ValkeyAcl(
            environ.get("EMULATOR_CACHE_HOST", "valkey"),
            int(environ.get("EMULATOR_CACHE_PORT", "6379")),
            environ.get("EMULATOR_CACHE_CA_FILE", "/emulator/tls/ca.pem"),
        )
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

        def synced(operation):
            def run(response):
                result = operation(response)
                ops.sync(response.elasticache_backend, acl)
                return result

            run.__name__ = operation.__name__
            return run

        ElastiCacheBackend.__init__ = construct_backend
        for name in ("create_user", "delete_user", "modify_user"):
            if hasattr(ElastiCacheResponse, name):
                setattr(ElastiCacheResponse, name, synced(getattr(ElastiCacheResponse, name)))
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
            changes = not operation.__name__.startswith("describe_")
            setattr(ElastiCacheResponse, operation.__name__, synced(operation) if changes else operation)

"""Gives each DB instance of the Moto server its own resource id (ADR 0049).

Moto 5.2 gives every DB instance the same DbiResourceId. The Terraform AWS provider reads an instance back by that id,
so once a second instance exists in the shared Moto account (the `dev` and `staging` primaries of the staging
rehearsal) it finds two and fails the create. Python imports this module at startup because the emulator compose file
puts its folder on PYTHONPATH. Each instance then gets an id derived from its identifier, stable across reads and
distinct per instance, as RDS gives one per instance. It changes nothing else in Moto and nothing on the real path.
"""

import hashlib


class UniqueDbiResourceIds:
    """Replaces the fixed resource id of the Moto DB instances with one derived from each identifier."""

    PREFIX = "db-"
    LENGTH = 26

    @staticmethod
    def resource_id(identifier):
        """Returns the resource id of the instance with this identifier, in the `db-` form RDS uses."""
        digest = hashlib.sha1(identifier.encode("utf-8")).hexdigest()
        return UniqueDbiResourceIds.PREFIX + digest[: UniqueDbiResourceIds.LENGTH].upper()

    @staticmethod
    def install():
        """Wraps the constructor of the Moto DB instance so each instance gets the id of its identifier."""
        from moto.rds.models import DBInstance

        original = DBInstance.__init__

        def construct(instance, *args, **kwargs):
            original(instance, *args, **kwargs)
            instance.dbi_resource_id = UniqueDbiResourceIds.resource_id(instance.db_instance_identifier)

        DBInstance.__init__ = construct


UniqueDbiResourceIds.install()

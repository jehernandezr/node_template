"""Drops the members a shape does not declare from the CBOR responses of LocalStack.

LocalStack keeps the tags of a CloudWatch alarm on the alarm itself, and its Smithy RPC v2 CBOR serializer, which the
Terraform AWS provider uses for CloudWatch, fails on a member its shape does not declare, so DescribeAlarms answers 500
for every alarm with tags and the provider waits forever. Its query and JSON serializers already leave such members
out; the CBOR one now does too, as AWS answers only the members of the shape.
"""


class CborUndeclaredMembers:
    """Serializes only the members a structure shape declares in the CBOR responses of LocalStack."""

    @staticmethod
    def declared(value, members):
        """Returns the entries of a structure whose key the shape declares."""
        return {key: item for key, item in value.items() if key in members}

    @staticmethod
    def install():
        """Wraps the structure serializer of the LocalStack CBOR responses."""
        from localstack.aws.protocol.serializer import BaseCBORResponseSerializer

        original = BaseCBORResponseSerializer._serialize_type_structure

        def serialize_structure(serializer, serialized, value, shape, name=None, shape_members=None):
            members = shape_members or shape.members
            return original(
                serializer, serialized, CborUndeclaredMembers.declared(value, members), shape, name, shape_members
            )

        BaseCBORResponseSerializer._serialize_type_structure = serialize_structure

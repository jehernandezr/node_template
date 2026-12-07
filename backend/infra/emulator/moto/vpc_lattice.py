"""Completes the VPC Lattice of the Moto server with the operations the Terraform stacks call.

Moto 5.2 creates VPC Lattice resources but reads back no service network VPC association and no rule, deletes none of
them, and has no targets for a target group. The Terraform AWS provider then waits forever for an association,
cannot read a listener rule or a target group attachment, and cannot destroy a stack. These operations are added as
VPC Lattice answers them: a delete answers DELETE_IN_PROGRESS where the API does and the resource is gone on the next
read, and a registered target reads back HEALTHY.
"""

import json
from datetime import datetime, timezone
from urllib.parse import unquote


class VpcLatticeOperations:
    """Adds the missing reads, deletes and target operations to the Moto VPC Lattice backend and response."""

    DELETING = "DELETE_IN_PROGRESS"
    HEALTHY = "HEALTHY"
    TARGETS = "_targets"

    @staticmethod
    def segments(response):
        """Returns the path segments of a request, decoded, without the empty ones."""
        return [segment for segment in unquote(response.path.split("?")[0]).split("/") if segment]

    @staticmethod
    def found(resources, identifier, kind):
        """Returns the resource with this id or ARN, or raises the ResourceNotFoundException of VPC Lattice."""
        from moto.vpclattice.exceptions import ResourceNotFoundException

        for resource in resources.values():
            if identifier in (resource.id, resource.arn):
                return resource
        raise ResourceNotFoundException(f"{kind} {identifier} not found")

    @staticmethod
    def removed(resources, identifier, kind):
        """Removes the resource with this id or ARN and returns it."""
        resource = VpcLatticeOperations.found(resources, identifier, kind)
        del resources[resource.id]
        return resource

    @staticmethod
    def deleting(resource):
        """Returns the answer of a delete that VPC Lattice finishes in the background."""
        return json.dumps({"arn": resource.arn, "id": resource.id, "status": VpcLatticeOperations.DELETING})

    @staticmethod
    def install():
        """Adds each operation to the VPC Lattice response of Moto."""
        from moto.vpclattice.responses import VPCLatticeResponse

        ops = VpcLatticeOperations

        def get_service_network_vpc_association(response):
            association = ops.found(
                response.backend.service_network_vpc_associations, ops.segments(response)[-1], "Association"
            )
            return json.dumps(association.to_dict())

        def delete_service_network_vpc_association(response):
            return ops.deleting(
                ops.removed(response.backend.service_network_vpc_associations, ops.segments(response)[-1], "Association")
            )

        def delete_service_network_service_association(response):
            return ops.deleting(
                ops.removed(
                    response.backend.service_network_service_associations, ops.segments(response)[-1], "Association"
                )
            )

        def delete_service(response):
            service = ops.removed(response.backend.services, ops.segments(response)[-1], "Service")
            return json.dumps({"arn": service.arn, "id": service.id, "name": service.name, "status": ops.DELETING})

        def delete_service_network(response):
            ops.removed(response.backend.service_networks, ops.segments(response)[-1], "Service network")
            return json.dumps({})

        def delete_listener(response):
            ops.removed(response.backend.listeners, ops.segments(response)[-1], "Listener")
            return json.dumps({})

        def rule_view(rule):
            view = rule.to_dict()
            view.update(
                {
                    "isDefault": False,
                    "createdAt": getattr(rule, "created_at", None) or datetime.now(timezone.utc).isoformat(),
                    "lastUpdatedAt": datetime.now(timezone.utc).isoformat(),
                }
            )
            return view

        def get_rule(response):
            rule = ops.found(response.backend.rules, ops.segments(response)[-1], "Rule")
            return json.dumps(rule_view(rule))

        def update_rule(response):
            rule = ops.found(response.backend.rules, ops.segments(response)[-1], "Rule")
            for field in ("action", "match", "priority"):
                value = response._get_param(field)
                if value is not None:
                    setattr(rule, field, value)
            return json.dumps(rule_view(rule))

        def delete_rule(response):
            ops.removed(response.backend.rules, ops.segments(response)[-1], "Rule")
            return json.dumps({})

        def delete_target_group(response):
            return ops.deleting(ops.removed(response.backend.target_groups, ops.segments(response)[-1], "Target group"))

        def target_group(response):
            return ops.found(response.backend.target_groups, ops.segments(response)[-2], "Target group")

        def register_targets(response):
            group = target_group(response)
            targets = getattr(group, ops.TARGETS, {})
            for target in response._get_param("targets") or []:
                targets[(target["id"], target.get("port"))] = target
            setattr(group, ops.TARGETS, targets)
            return json.dumps({"successful": response._get_param("targets") or [], "unsuccessful": []})

        def deregister_targets(response):
            group = target_group(response)
            targets = getattr(group, ops.TARGETS, {})
            for target in response._get_param("targets") or []:
                targets.pop((target["id"], target.get("port")), None)
            return json.dumps({"successful": response._get_param("targets") or [], "unsuccessful": []})

        def list_targets(response):
            group = target_group(response)
            items = [
                {**target, "status": ops.HEALTHY} for target in getattr(group, ops.TARGETS, {}).values()
            ]
            return json.dumps({"items": items})

        for operation in (
            get_service_network_vpc_association,
            delete_service_network_vpc_association,
            delete_service_network_service_association,
            delete_service,
            delete_service_network,
            delete_listener,
            get_rule,
            update_rule,
            delete_rule,
            delete_target_group,
            register_targets,
            deregister_targets,
            list_targets,
        ):
            setattr(VPCLatticeResponse, operation.__name__, operation)

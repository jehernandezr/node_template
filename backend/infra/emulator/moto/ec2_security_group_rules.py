"""Reads back the description of every security group rule of the Moto server.

Moto 5.2 reports the description of a rule only when the rule names a CIDR range. A rule that names another security
group keeps its description in that group pair, and one that names a prefix list drops it, so the Terraform AWS
provider sees the description of `aws_vpc_security_group_ingress_rule` and `_egress_rule` vanish and plans to set it
again. The description is read from the range, the group pair or the prefix list that the rule was given, as EC2 does.
"""


class SecurityGroupRuleDescriptions:
    """Keeps the description a Moto security group rule was given, whatever it names, and reports it."""

    PREFIX_LIST = "_prefix_list_description"

    @staticmethod
    def install():
        """Wraps the constructor of the Moto rule to keep the prefix list description and reads any of the three."""
        from moto.ec2.models.security_groups import SecurityGroupRule

        original = SecurityGroupRule.__init__

        def construct(rule, *args, **kwargs):
            original(rule, *args, **kwargs)
            prefix_list = kwargs.get("prefix_list_id")
            if prefix_list is None and len(args) > 7:
                prefix_list = args[7]
            description = prefix_list.get("Description") if isinstance(prefix_list, dict) else None
            setattr(rule, SecurityGroupRuleDescriptions.PREFIX_LIST, description)

        def description(rule):
            return (
                rule.ip_range.get("Description")
                or rule.source_group.get("Description")
                or getattr(rule, SecurityGroupRuleDescriptions.PREFIX_LIST, None)
            )

        SecurityGroupRule.__init__ = construct
        SecurityGroupRule.description = property(description)

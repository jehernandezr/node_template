"""Closes the gaps of the Moto server that keep the Terraform stacks from deploying to it unchanged.

Python imports this module at startup because the emulator compose file puts its folder on PYTHONPATH. Each module
of the folder fixes one service so Moto answers as AWS does; nothing here changes the real path.
"""

from applicationautoscaling import ApplicationAutoScalingTags
from budgets import BudgetSubscribers, BudgetTags
from cloudfront import CloudFrontDistributionReadBack, CloudFrontPolicies
from data_planes import DataPlanes
from ecr import EcrOnEmulatorRegistry
from ec2_network_interfaces import NetworkInterfacePrivateDnsNames
from ec2_security_group_rules import SecurityGroupRuleDescriptions
from elasticache import ElastiCacheServerless
from ecs_agent import EcsAgent
from ecs_services import EcsServiceDeployments, EcsServiceSettings
from ecs_task_resources import EcsTaskResources
from efs_backup_policies import EfsBackupPolicies
from rds import RdsOnEmulatorPostgres, RdsReadBack
from rds_resource_ids import UniqueDbiResourceIds
from ses import SesReceiptRuleDeletes
from ses_receiving import SesReceiving
from sesv2 import (
    SesV2ConfigurationSets,
    SesV2Dkim,
    SesV2EventDestinations,
    SesV2IdentityTags,
    SesV2MailFrom,
    SesV2Routes,
)
from vpc_lattice import VpcLatticeOperations, VpcLatticeServiceNames

for patch in (
    UniqueDbiResourceIds,
    ApplicationAutoScalingTags,
    BudgetSubscribers,
    BudgetTags,
    RdsOnEmulatorPostgres,
    RdsReadBack,
    EfsBackupPolicies,
    SecurityGroupRuleDescriptions,
    NetworkInterfacePrivateDnsNames,
    EcrOnEmulatorRegistry,
    CloudFrontPolicies,
    CloudFrontDistributionReadBack,
    EcsServiceSettings,
    EcsServiceDeployments,
    EcsTaskResources,
    ElastiCacheServerless,
    SesReceiptRuleDeletes,
    SesReceiving,
    SesV2ConfigurationSets,
    SesV2IdentityTags,
    SesV2Dkim,
    SesV2EventDestinations,
    SesV2MailFrom,
    SesV2Routes,
    VpcLatticeOperations,
    VpcLatticeServiceNames,
    DataPlanes,
    EcsAgent,
):
    patch.install()

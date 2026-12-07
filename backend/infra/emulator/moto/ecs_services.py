"""Keeps the settings of an ECS service that the Moto server drops.

Moto 5.2 records an ECS service with only some of the parameters of CreateService and UpdateService. It drops the
capacity provider strategy, recording the EC2 launch type instead, and settings such as ECS Exec, the health check
grace period and the deployment configuration, so the Terraform AWS provider reads them back empty and plans to set
them again, or refuses the plan when the strategy differs. A service keeps each of them as it was given, and one given a
strategy reports no launch type, as ECS does.
"""


class EcsServiceSettings:
    """Stores on a Moto ECS service the parameters of CreateService and UpdateService that Moto does not keep."""

    STRATEGY = "capacityProviderStrategy"
    KEPT = {
        "capacityProviderStrategy": "capacity_provider_strategy",
        "enableExecuteCommand": "enable_execute_command",
        "healthCheckGracePeriodSeconds": "health_check_grace_period_seconds",
        "deploymentConfiguration": "deployment_configuration",
        "enableECSManagedTags": "enable_ecs_managed_tags",
        "placementConstraints": "placement_constraints",
        "placementStrategy": "placement_strategy",
        "availabilityZoneRebalancing": "availability_zone_rebalancing",
    }

    @staticmethod
    def install():
        """Wraps CreateService and UpdateService of the Moto ECS response."""
        from moto.ecs.responses import EC2ContainerServiceResponse

        for name in ("create_service", "update_service"):
            original = getattr(EC2ContainerServiceResponse, name)

            def keep_settings(response, original=original):
                result = original(response)
                service = result.result["service"]
                for parameter, attribute in EcsServiceSettings.KEPT.items():
                    value = response._get_param(parameter)
                    if value is not None:
                        setattr(service, attribute, value)
                if response._get_param(EcsServiceSettings.STRATEGY):
                    service.launch_type = None
                return result

            setattr(EC2ContainerServiceResponse, name, keep_settings)

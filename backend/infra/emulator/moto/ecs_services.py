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
        "vpcLatticeConfigurations": "vpc_lattice_configurations",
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


class EcsServiceDeployments:
    """Brings each Moto ECS service to its desired count and answers its deployments, as the ECS control plane does.

    Moto 5.2 records a service with no running task unless MOTO_ECS_SERVICE_RUNNING says how many, so its deployment
    stays IN_PROGRESS, and it has no ListServiceDeployments or DescribeServiceDeployments; the Terraform AWS provider
    then waits forever for the steady state of a service with `wait_for_steady_state`. A service reports as running the
    containers the ECS agent of the emulator runs for it (ecs_agent.py), or its desired count where no agent runs, and
    its deployment COMPLETED once they reach it; its deployments are listed and described as SUCCESSFUL.
    """

    SUCCESSFUL = "SUCCESSFUL"
    RUNNING = "_emulator_running"

    @staticmethod
    def settle(service):
        """Brings a service and its primary deployment to the desired count."""
        running = min(getattr(service, EcsServiceDeployments.RUNNING, service.desired_count), service.desired_count)
        completed = running >= service.desired_count
        service.running_count = running
        service.pending_count = service.desired_count - running
        for deployment in service.deployments:
            deployment.update(
                {
                    "runningCount": running,
                    "pendingCount": service.desired_count - running,
                    "desiredCount": service.desired_count,
                    "rolloutState": "COMPLETED" if completed else "IN_PROGRESS",
                    "rolloutStateReason": f"ECS deployment {deployment['id']} {'completed' if completed else 'in progress'}.",
                }
            )

    @staticmethod
    def deployment(service):
        """Returns the one service deployment of a service, SUCCESSFUL, as ECS describes it."""
        primary = service.deployments[0] if service.deployments else {"id": "ecs-svc/0", "createdAt": None}
        deployment_id = primary["id"].split("/")[-1]
        return {
            "serviceDeploymentArn": f"{service.arn.replace(':service/', ':service-deployment/')}/{deployment_id}",
            "serviceArn": service.arn,
            "clusterArn": service.cluster_arn,
            "createdAt": primary.get("createdAt"),
            "startedAt": primary.get("createdAt"),
            "finishedAt": primary.get("updatedAt"),
            "status": EcsServiceDeployments.SUCCESSFUL,
            "targetServiceRevision": {
                "arn": f"{service.arn.replace(':service/', ':service-revision/')}/{deployment_id}",
                "requestedTaskCount": service.desired_count,
                "runningTaskCount": service.desired_count,
                "pendingTaskCount": 0,
            },
        }

    @staticmethod
    def install():
        """Wraps the service operations of the Moto ECS response and adds the deployment ones."""
        from moto.core.responses import ActionResult
        from moto.ecs.responses import EC2ContainerServiceResponse

        ops = EcsServiceDeployments

        def services(response):
            return [
                service
                for services_by_name in response.ecs_backend.services.values()
                for service in ([services_by_name] if hasattr(services_by_name, "arn") else services_by_name.values())
            ]

        for name in ("create_service", "update_service", "describe_services"):
            original = getattr(EC2ContainerServiceResponse, name)

            def settled(response, original=original):
                result = original(response)
                for service in services(response):
                    ops.settle(service)
                return result

            setattr(EC2ContainerServiceResponse, name, settled)

        def matching(response):
            wanted = response._get_param("service")
            cluster = response._get_param("cluster") or "default"
            return [
                service
                for service in services(response)
                if wanted in (service.arn, service.name) and cluster in (service.cluster_arn, service.cluster_name)
            ]

        def list_service_deployments(response):
            found = [ops.deployment(service) for service in matching(response)]
            return ActionResult(
                {
                    "serviceDeployments": [
                        {key: item[key] for key in ("serviceDeploymentArn", "serviceArn", "clusterArn", "createdAt", "startedAt", "finishedAt", "status")}
                        | {"targetServiceRevisionArn": item["targetServiceRevision"]["arn"]}
                        for item in found
                    ]
                }
            )

        def describe_service_deployments(response):
            wanted = set(response._get_param("serviceDeploymentArns") or [])
            found = [ops.deployment(service) for service in services(response)]
            return ActionResult(
                {
                    "serviceDeployments": [item for item in found if item["serviceDeploymentArn"] in wanted],
                    "failures": [],
                }
            )

        EC2ContainerServiceResponse.list_service_deployments = list_service_deployments
        EC2ContainerServiceResponse.describe_service_deployments = describe_service_deployments

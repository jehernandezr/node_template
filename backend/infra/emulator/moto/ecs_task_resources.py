"""Lets the Moto server run a task whose containers leave their CPU or memory to the task.

Moto 5.2 adds up the CPU and memory of each container of a task definition to place a task and fails RunTask and
StartTask with a server error when a container gives none, though ECS lets a Fargate task give them for the whole task
only, as the task definitions of the service-fargate module do. A container that gives none counts as zero.
"""


class EcsTaskResources:
    """Counts the CPU and memory a container definition leaves to its task as zero when Moto places a task."""

    @staticmethod
    def requirements(task_definition):
        """Returns the CPU, memory and host ports the containers of a task definition ask for."""
        requirements = {"CPU": 0, "MEMORY": 0, "PORTS": [], "PORTS_UDP": []}
        for container in task_definition.container_definitions:
            requirements["CPU"] += container.get("cpu") or container.get("Cpu") or 0
            requirements["MEMORY"] += (
                container.get("memory")
                or container.get("memoryReservation")
                or container.get("Memory")
                or container.get("MemoryReservation")
                or 0
            )
            for mapping in container.get("portMappings") or container.get("PortMappings") or []:
                port = mapping.get("hostPort", mapping.get("HostPort"))
                if port is not None:
                    requirements["PORTS"].append(port)
        return requirements

    @staticmethod
    def install():
        """Replaces the resource count of the Moto ECS backend."""
        from moto.ecs.models import EC2ContainerServiceBackend

        EC2ContainerServiceBackend._calculate_task_resource_requirements = staticmethod(EcsTaskResources.requirements)

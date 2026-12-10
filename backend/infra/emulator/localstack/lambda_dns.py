"""Gives each LocalStack Lambda function container the DNS of the emulator, as a function in a VPC gets the resolver
of its VPC.

In AWS a function attached to a VPC resolves the names the VPC resolver answers: the records of the Route 53 hosted
zones, the DNS names of the load balancers and of the VPC Lattice services. LocalStack points its function containers
at its own DNS, which answers only LocalStack names and sends the rest to the internet, so a function cannot fetch the
signing keys of identity from the API domain nor export telemetry to the load balancer of OpenObserve. The DNS of the
emulator, in the Moto container, answers those names as the ECS tasks see them and forwards the rest to the resolver
of the network. Its address is resolved as each container starts, so a restarted Moto is found again; when it cannot
be resolved, the container keeps the DNS LocalStack chose.
"""

import os
import socket


class LambdaDns:
    """Sets the DNS of each function container to the address of the DNS host of the emulator."""

    HOST = "EMULATOR_LAMBDA_DNS_HOST"

    class StartHook:
        """The start hook of the Docker executors, which sets the DNS of the container before the hooks run."""

        def __init__(self, spec, host):
            """Takes the hook LocalStack runs as each container starts and the name of the DNS host."""
            self.spec = spec
            self.host = host

        def run(self, container_config, *arguments, **options):
            """Sets the DNS of the container when its host resolves, then runs the LocalStack hook."""
            try:
                container_config.dns = socket.gethostbyname(self.host)
            except OSError:
                pass
            return self.spec.run(container_config, *arguments, **options)

        def __getattr__(self, name):
            """Answers every other attribute of the hook as the LocalStack hook does."""
            return getattr(self.spec, name)

    @staticmethod
    def install():
        """Wraps the start hook of the LocalStack Docker executors when the emulator names its DNS host."""
        host = os.environ.get(LambdaDns.HOST)
        if not host:
            return
        from localstack.services.lambda_ import hooks

        hooks.start_docker_executor = LambdaDns.StartHook(hooks.start_docker_executor, host)

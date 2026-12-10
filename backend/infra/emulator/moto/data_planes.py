"""Starts the data planes the Moto container serves in the full profile: the DNS of the emulator, the load
balancers, the HTTP APIs, the VPC Lattice services, the CloudFront distributions and the public endpoints of the AWS
APIs.

The full profile mounts the key of the emulator CA in the Moto container, which then issues the certificates of the
names it serves. The DNS answers each name a data plane serves with the address of the container and every other
name through the Route 53 hosted zones of LocalStack, and the frontend listens on the ports of the data planes, hands
each request to the one that serves its host, and is the HTTP proxy through which the host of the emulator reaches
them.
"""

import os
import socket
import threading

from dataplane.aws_endpoints import AwsEndpoints
from dataplane.certificates import EmulatorCertificates
from dataplane.distributions import Distributions, S3Origins
from dataplane.dns import EmulatorDns
from dataplane.frontend import Frontend
from dataplane.hosted_zones import HostedZones
from dataplane.http_apis import HttpApis, LambdaInvoker
from dataplane.lattice import LatticeServices, StsSessions
from dataplane.load_balancers import LoadBalancerDirectory, LoadBalancers
from dataplane.target_health import TargetHealth


class DataPlanes:
    """Starts the DNS and the frontend of the data planes of the emulator in threads of the Moto server."""

    CA = "EMULATOR_CA_PATH"
    CA_KEY = "EMULATOR_CA_KEY_PATH"
    PROXY_PORT = 3128

    @staticmethod
    def in_server():
        """Tells whether this process is the Moto server, the first process of its container, and not another Python
        process started in the container, which imports this module too."""
        return os.getpid() == 1

    @staticmethod
    def serving(environ=os.environ):
        """Tells whether the Moto container serves the data planes: the key of the emulator CA is mounted."""
        return os.path.exists(environ.get(DataPlanes.CA_KEY, "/emulator/tls/ca.key"))

    @staticmethod
    def address():
        """Returns the address of the Moto container on the emulator network."""
        return socket.gethostbyname(socket.gethostname())

    @staticmethod
    def install(environ=os.environ):
        """Starts the DNS and the frontend of the data planes when the Moto server serves them."""
        if not DataPlanes.in_server() or not DataPlanes.serving(environ):
            return
        import boto3
        from cloudfront import CloudFrontPolicies
        from moto.apigatewayv2.models import apigatewayv2_backends
        from moto.cloudfront.models import cloudfront_backends
        from moto.elbv2.models import elbv2_backends
        from moto.vpclattice.models import vpclattice_backends

        certificates = EmulatorCertificates(
            environ.get(DataPlanes.CA, "/emulator/tls/ca.pem"), environ.get(DataPlanes.CA_KEY, "/emulator/tls/ca.key")
        )
        address = DataPlanes.address()
        endpoint = environ.get("EMULATOR_AWS_ENDPOINT", "http://localstack:4566")
        load_balancers = LoadBalancers(LoadBalancerDirectory(elbv2_backends))
        health = TargetHealth(elbv2_backends)
        health.install()
        invoker = LambdaInvoker(endpoint, boto3.client)
        apis = HttpApis(apigatewayv2_backends, load_balancers, invoker, address)
        lattice = LatticeServices(vpclattice_backends, StsSessions(endpoint), invoker)
        frontend = Frontend([load_balancers, apis, lattice], certificates, proxy_port=DataPlanes.PROXY_PORT)
        frontend.planes.append(
            Distributions(cloudfront_backends, S3Origins(endpoint, boto3.client), frontend.open, CloudFrontPolicies.store)
        )
        frontend.planes.append(AwsEndpoints(environ.get("EMULATOR_TASK_AWS_ENDPOINT", "http://aws:4566")))
        zones = HostedZones(endpoint, boto3.client, [environ.get("MOTO_ACCOUNT_ID", "000000000000")])
        frontend.own_address = address
        frontend.names = lambda name: zones.address(name, lambda found: address if frontend.resolve(found) else None)
        frontend.aliases = lambda name: zones.address(name, lambda found: found if frontend.resolve(found) else None)
        dns = EmulatorDns(frontend.names, EmulatorDns.upstream_of())
        threading.Thread(target=frontend.loop, name="frontend", daemon=True).start()
        threading.Thread(target=dns.serve, name="dns", daemon=True).start()
        threading.Thread(target=health.loop, name="target-health", daemon=True).start()

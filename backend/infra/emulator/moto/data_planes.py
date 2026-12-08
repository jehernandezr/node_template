"""Starts the data planes the Moto container serves in the full profile: the DNS of the emulator, the load balancers
and the HTTP APIs.

The full profile mounts the key of the emulator CA in the Moto container, which then issues the certificates of the
names it serves. The DNS answers each name a data plane serves with the address of the container, and the frontend
listens on the ports of the data planes and hands each request to the one that serves its host.
"""

import os
import socket
import threading

from dataplane.certificates import EmulatorCertificates
from dataplane.dns import EmulatorDns
from dataplane.frontend import Frontend
from dataplane.http_apis import HttpApis, LambdaInvoker
from dataplane.load_balancers import LoadBalancerDirectory, LoadBalancers


class DataPlanes:
    """Starts the DNS and the frontend of the data planes of the emulator in threads of the Moto server."""

    CA = "EMULATOR_CA_PATH"
    CA_KEY = "EMULATOR_CA_KEY_PATH"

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
        from moto.apigatewayv2.models import apigatewayv2_backends
        from moto.elbv2.models import elbv2_backends

        certificates = EmulatorCertificates(
            environ.get(DataPlanes.CA, "/emulator/tls/ca.pem"), environ.get(DataPlanes.CA_KEY, "/emulator/tls/ca.key")
        )
        address = DataPlanes.address()
        load_balancers = LoadBalancers(LoadBalancerDirectory(elbv2_backends))
        invoker = LambdaInvoker(environ.get("EMULATOR_AWS_ENDPOINT", "http://localstack:4566"), boto3.client)
        frontend = Frontend([load_balancers, HttpApis(apigatewayv2_backends, load_balancers, invoker, address)], certificates)
        dns = EmulatorDns(lambda name: address if frontend.resolve(name) else None, EmulatorDns.upstream_of())
        threading.Thread(target=frontend.loop, name="frontend", daemon=True).start()
        threading.Thread(target=dns.serve, name="dns", daemon=True).start()

"""Starts the data planes the Moto container serves in the full profile: the DNS of the emulator and the load balancers.

The full profile mounts the key of the emulator CA in the Moto container, which then issues the certificates of the
names it serves. The DNS answers the DNS name of each load balancer with the address of the container, and the
load balancers listen on the ports of their listeners.
"""

import os
import socket
import threading

from dataplane.certificates import EmulatorCertificates
from dataplane.dns import EmulatorDns
from dataplane.load_balancers import LoadBalancerDirectory, LoadBalancerGateway


class DataPlanes:
    """Starts the DNS and the load balancers of the emulator in threads of the Moto server."""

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
        """Starts the DNS and the load balancers when the Moto server serves the data planes."""
        if not DataPlanes.in_server() or not DataPlanes.serving(environ):
            return
        from moto.elbv2.models import elbv2_backends

        certificates = EmulatorCertificates(
            environ.get(DataPlanes.CA, "/emulator/tls/ca.pem"), environ.get(DataPlanes.CA_KEY, "/emulator/tls/ca.key")
        )
        gateway = LoadBalancerGateway(LoadBalancerDirectory(elbv2_backends), certificates)
        address = DataPlanes.address()
        dns = EmulatorDns(lambda name: address if gateway.resolve(name) else None, EmulatorDns.upstream_of())
        threading.Thread(target=gateway.loop, name="load-balancers", daemon=True).start()
        threading.Thread(target=dns.serve, name="dns", daemon=True).start()

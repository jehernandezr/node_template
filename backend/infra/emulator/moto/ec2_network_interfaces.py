"""Gives every network interface of the Moto server its private DNS name, as EC2 does.

Moto 5.2 names the private DNS of a network interface only in a VPC with DNS hostnames enabled, though EC2 gives every
interface one, the attribute controlling only public names; RunTask of an awsvpc task in another VPC then fails with a
server error when it reads the name for the attachment of the task. An interface without one gets the name EC2 gives it
from its private address.
"""


class NetworkInterfacePrivateDnsNames:
    """Names the private DNS of each Moto network interface from its private address."""

    @staticmethod
    def install():
        """Wraps the constructor of the Moto network interface."""
        from moto.ec2.models.elastic_network_interfaces import NetworkInterface
        from moto.ec2.utils import generate_dns_from_ip

        original = NetworkInterface.__init__

        def named(interface, *arguments, **settings):
            original(interface, *arguments, **settings)
            if not getattr(interface, "private_dns_name", None) and interface.private_ip_address:
                interface.private_dns_name = generate_dns_from_ip(interface.private_ip_address)

        NetworkInterface.__init__ = named

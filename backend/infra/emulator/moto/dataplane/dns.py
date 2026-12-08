"""Answers the DNS of the host names AWS gives the endpoints of the data planes of the emulator.

AWS resolves the DNS name of a load balancer, among others, to the nodes that serve it. The containers the ECS agent
of the emulator runs use this server as their DNS: it answers each name a data plane of the emulator serves with the
address of the Moto container, where that data plane listens, and forwards every other query to the resolver of the
container, so the names of the emulator network and of the internet resolve as before.
"""

import socket
import struct
import threading


class DnsQuery:
    """The parts of a DNS query this server reads: its id, flags, question name and type."""

    A = 1
    CLASS_IN = 1

    def __init__(self, packet):
        """Parses the header and first question of a DNS packet."""
        self.packet = packet
        self.id, self.flags, self.questions = struct.unpack("!HHH", packet[:6])
        labels, offset = [], 12
        while packet[offset]:
            length = packet[offset]
            labels.append(packet[offset + 1 : offset + 1 + length].decode("ascii", "replace"))
            offset += 1 + length
        self.name = ".".join(labels).lower()
        self.type, self.klass = struct.unpack("!HH", packet[offset + 1 : offset + 5])
        self.question = packet[12 : offset + 5]

    def answer(self, address):
        """Returns the response to the query, with one A record of an address when the query asks for one."""
        records = []
        if address is not None and self.type == self.A:
            records.append(
                b"\xc0\x0c" + struct.pack("!HHIH", self.A, self.CLASS_IN, 5, 4) + socket.inet_aton(address)
            )
        flags = 0x8000 | (self.flags & 0x0100) | 0x0080 | 0x0400
        header = struct.pack("!HHHHHH", self.id, flags, 1, len(records), 0, 0)
        return header + self.question + b"".join(records)


class EmulatorDns:
    """A UDP DNS server that answers the names of the data planes and forwards the rest to an upstream resolver."""

    PORT = 53
    TIMEOUT_SECONDS = 3

    def __init__(self, resolve, upstream, address="0.0.0.0", port=PORT):
        """Takes a function that returns the address of a name a data plane serves, or None, and the upstream server."""
        self.resolve = resolve
        self.upstream = upstream
        self.address = address
        self.port = port
        self.socket = None

    @staticmethod
    def upstream_of(path="/etc/resolv.conf"):
        """Returns the first name server of a resolv.conf file."""
        with open(path) as file:
            for line in file:
                parts = line.split()
                if len(parts) >= 2 and parts[0] == "nameserver":
                    return parts[1]
        return "127.0.0.11"

    def handle(self, packet):
        """Returns the response to one DNS packet."""
        try:
            query = DnsQuery(packet)
        except (IndexError, struct.error, UnicodeDecodeError):
            return None
        address = self.resolve(query.name)
        if address is not None:
            return query.answer(address)
        return self.forward(packet)

    def forward(self, packet):
        """Sends a packet to the upstream resolver and returns its response, or None when it does not answer."""
        upstream = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        upstream.settimeout(self.TIMEOUT_SECONDS)
        try:
            upstream.sendto(packet, (self.upstream, 53))
            return upstream.recv(4096)
        except OSError:
            return None
        finally:
            upstream.close()

    def reply(self, packet, client):
        """Answers one packet to its client."""
        response = self.handle(packet)
        if response is not None:
            self.socket.sendto(response, client)

    def serve(self):
        """Serves queries forever, each in its own thread."""
        self.socket = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.socket.bind((self.address, self.port))
        while True:
            packet, client = self.socket.recvfrom(4096)
            threading.Thread(target=self.reply, args=(packet, client), daemon=True).start()

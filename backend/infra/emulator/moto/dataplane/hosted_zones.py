"""Resolves the records of the Route 53 hosted zones the emulator holds, as the Route 53 resolver does.

The stacks name their endpoints in Route 53: the alternate domain names of a CloudFront distribution and the name of
an internal load balancer are alias records to the names AWS gives them. LocalStack holds the hosted zones; the DNS of
the emulator asks it for the record of a name in the zone that holds it, the longest one, and follows an alias or a
CNAME to the name it points at, or answers the address of an A record.
"""

import threading
import time


class HostedZones:
    """Reads the records of the hosted zones of LocalStack and resolves a name through them."""

    CREDENTIAL = "test"
    CACHE_SECONDS = 5
    DEPTH = 8

    def __init__(self, endpoint, client_factory, accounts):
        """Takes the AWS endpoint of LocalStack, a function that creates a boto3 client and the accounts to read."""
        self.endpoint = endpoint
        self.client_factory = client_factory
        self.accounts = accounts
        self.cache = {}
        self.lock = threading.Lock()

    def client(self, account):
        """Returns a Route 53 client of an account."""
        return self.client_factory(
            "route53",
            endpoint_url=self.endpoint,
            region_name="us-east-1",
            aws_access_key_id=account,
            aws_secret_access_key=self.CREDENTIAL,
        )

    def cached(self, key, read):
        """Returns a value read at most once every few seconds."""
        now = time.monotonic()
        with self.lock:
            found = self.cache.get(key)
        if found is not None and found[0] > now:
            return found[1]
        value = read()
        with self.lock:
            self.cache[key] = (now + self.CACHE_SECONDS, value)
        return value

    def zones(self):
        """Returns every hosted zone of the accounts, as account, id and name without the final dot."""

        def read():
            found = []
            for account in self.accounts:
                for page in self.client(account).get_paginator("list_hosted_zones").paginate():
                    for zone in page["HostedZones"]:
                        found.append((account, zone["Id"].split("/")[-1], zone["Name"].rstrip(".").lower()))
            return found

        return self.cached("zones", read)

    def records(self, account, zone):
        """Returns the A, AAAA and CNAME records of a hosted zone by name, without the final dot."""

        def read():
            found = {}
            paginator = self.client(account).get_paginator("list_resource_record_sets")
            for page in paginator.paginate(HostedZoneId=zone):
                for record in page["ResourceRecordSets"]:
                    if record["Type"] in ("A", "AAAA", "CNAME"):
                        name = record["Name"].rstrip(".").lower().replace("\\052", "*")
                        found.setdefault(name, []).append(record)
            return found

        return self.cached(("records", account, zone), read)

    def lookup(self, name):
        """Returns the records of a name in the longest hosted zone that holds it, wildcards included, or []."""
        holders = [zone for zone in self.zones() if name == zone[2] or name.endswith("." + zone[2])]
        for account, zone, zone_name in sorted(holders, key=lambda item: -len(item[2])):
            records = self.records(account, zone)
            if name in records:
                return records[name]
            labels = name.split(".")
            for index in range(1, len(labels)):
                wildcard = "*." + ".".join(labels[index:])
                if len(wildcard) - 2 < len(zone_name):
                    break
                if wildcard in records:
                    return records[wildcard]
            return []
        return []

    def address(self, name, served, depth=0):
        """Returns the IPv4 address a name resolves to through the hosted zones, asking `served` for the address of a
        name a data plane of the emulator serves, or None."""
        name = (name or "").lower().rstrip(".")
        if name.startswith("dualstack."):
            name = name[len("dualstack.") :]
        own = served(name)
        if own is not None or depth > self.DEPTH:
            return own
        try:
            records = self.lookup(name)
        except Exception as error:
            print(f"hosted zones: {name}: {error}", flush=True)
            return None
        for record in records:
            if record["Type"] == "A" and record.get("AliasTarget"):
                return self.address(record["AliasTarget"]["DNSName"], served, depth + 1)
            if record["Type"] == "A" and record.get("ResourceRecords"):
                return record["ResourceRecords"][0]["Value"]
            if record["Type"] == "CNAME" and record.get("ResourceRecords"):
                return self.address(record["ResourceRecords"][0]["Value"], served, depth + 1)
        return None

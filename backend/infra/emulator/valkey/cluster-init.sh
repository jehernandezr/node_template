#!/bin/sh
# Forms the three-node Valkey cluster of the full emulator profile once its nodes answer: every hash slot on one of
# three primaries, without replicas, as a serverless cache hides its topology behind the cluster protocol. The nodes
# only accept TLS, verified with the emulator CA. A cluster that already formed is left as it is.
set -eu

cli="valkey-cli --tls --cacert /emulator/tls/ca.pem"
nodes="valkey-cluster-1 valkey-cluster-2 valkey-cluster-3"
for node in $nodes; do
  until $cli -h "$node" ping >/dev/null 2>&1; do
    sleep 1
  done
done

if $cli -h valkey-cluster-1 cluster info | grep -q '^cluster_state:ok'; then
  exit 0
fi

addresses=""
for node in $nodes; do
  addresses="$addresses $(getent hosts "$node" | cut -d' ' -f1):6379"
done
$cli --cluster create $addresses --cluster-replicas 0 --cluster-yes

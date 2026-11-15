#!/bin/sh
# The box's entry point (the prototype's, ../sdk-page-builder/docker/box/start.sh). Runs as root only long enough to set
# up the firewall, then becomes `box` with no capabilities at all and runs the bridge.
#
# The box has the internet, but not the private ranges: not the host, the live site or the local network, not the other
# boxes. The exceptions are on the box's own network: the gateway's model route (port 8080) and the studio's Postgres
# (5432, where only this box's login opens its database), and DNS. Fails closed: if a rule can't be set, the box doesn't
# start.
set -eu

#===== Firewall =====
# The box's own network (e.g. 172.22.0.0/16), from the kernel's routing table: the gateway is somewhere on it.
SUBNET=$(node -e '
  const rows = require("fs").readFileSync("/proc/net/route", "utf8").trim().split("\n").slice(1);
  const route = rows.map((row) => row.trim().split(/\s+/)).find((cols) => cols[1] !== "00000000");
  const ip = (hex) => Buffer.from(hex, "hex").reverse().join(".");
  const bits = [...Buffer.from(route[7], "hex")].reduce((sum, byte) => sum + byte.toString(2).replaceAll("0", "").length, 0);
  console.log(`${ip(route[1])}/${bits}`);
')

iptables -w -A OUTPUT -o lo -j ACCEPT
# Answers to connections made to the box (the gateway reaching Vite and the bridge).
iptables -w -A OUTPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -w -A OUTPUT -d "$SUBNET" -p tcp --dport 8080 -j ACCEPT
iptables -w -A OUTPUT -d "$SUBNET" -p tcp --dport 5432 -j ACCEPT
# DNS: Docker's resolver (127.0.0.11) asks the host's from inside the box (Docker Desktop's is 192.168.65.7).
iptables -w -A OUTPUT -p udp --dport 53 -j ACCEPT
iptables -w -A OUTPUT -p tcp --dport 53 -j ACCEPT
for range in 0.0.0.0/8 10.0.0.0/8 100.64.0.0/10 127.0.0.0/8 169.254.0.0/16 172.16.0.0/12 192.0.0.0/24 \
  192.168.0.0/16 198.18.0.0/15 224.0.0.0/4 240.0.0.0/4; do
  iptables -w -A OUTPUT -d "$range" -j REJECT
done
# No IPv6 at all: Docker's networks don't have it unless asked, and it would need its own list of private ranges.
if ip6tables -w -L OUTPUT >/dev/null 2>&1; then
  ip6tables -w -A OUTPUT -o lo -j ACCEPT
  ip6tables -w -A OUTPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
  ip6tables -w -P OUTPUT DROP
fi

#===== Run =====
# Every capability gone (the bounding set too), so nothing in the box can change the rules back.
exec env HOME=/home/box setpriv --reuid=box --regid=box --init-groups --inh-caps=-all --bounding-set=-all \
  node /opt/box/bridge.mjs

#!/usr/bin/env bash
# One-time server setup (Ubuntu 24.04). Safe to re-run. From your machine:
#   ssh ubuntu@<server-ip> 'sudo bash -s -- "<deploy_key.pub contents>"' < deploy/setup.sh
set -euo pipefail

DEPLOY_PUBKEY="${1:?usage: setup.sh '<github actions deploy public key>'}"

apt-get update
DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
DEBIAN_FRONTEND=noninteractive apt-get install -y git ufw unattended-upgrades
command -v docker >/dev/null || curl -fsSL https://get.docker.com | sh

# deploy: the user GitHub Actions logs in as. Docker group membership is
# root-equivalent, so guard the deploy key accordingly.
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
echo "$DEPLOY_PUBKEY" > /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys

ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443
ufw --force enable

# sshd uses the first value it reads, and Ubuntu's sshd_config.d/50-cloud-init.conf
# enables passwords, so this must sort before it.
echo "PasswordAuthentication no" > /etc/ssh/sshd_config.d/00-no-password.conf
systemctl restart ssh

[ -d /opt/pct-tracker ] || git clone https://github.com/NoahMLoomis/pct-tracker.git /opt/pct-tracker
chown -R deploy:deploy /opt/pct-tracker

# Daily sync: copied (not linked) so the deploy user can't edit root's units.
install -m 644 /opt/pct-tracker/deploy/pct-sync.service /opt/pct-tracker/deploy/pct-sync.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now pct-sync.timer

echo "Done. Next: create /opt/pct-tracker/.env (see README → Deployment)."

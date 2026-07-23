# Deploying the Lab Publicly (Instructor Guide)

This assumes you're standing the lab up on a cloud VM (DigitalOcean, AWS EC2,
Azure, Linode, etc.) or a VM on your school's network, so students can reach it
from their own laptops instead of running it locally.

## 0. Before you deploy — do this first

Standing up a hacking target that's reachable from the internet is a normal
part of running a CTF-style class, but a few things keep it clean:

- **Get written sign-off** from your school/department if there's any policy
  on standing up internet-facing services, even training ones.
- **Only enroll your own students.** Don't publish the IP/URL anywhere public
  (no public GitHub README with the live link, no social media). Share it
  through your LMS or class channel only.
- **Put a visible authorization notice on the site** (already added to
  `server.js`) so anyone who stumbles onto it — including your hosting
  provider's abuse team if someone reports "suspicious scanning traffic" —
  can see it's a sanctioned lab, and so students have on-screen proof they're
  looking at an authorized target.
- **Give students a written Rules of Engagement** (template below) — scope
  (this VM/IP only, nothing else on the network), allowed techniques, and a
  time window. This is standard practice before any pentest/CTF exercise,
  even an internal one, and protects both you and them.
- **Isolate the VM.** Don't run this on a box that hosts anything real (your
  own accounts, other class systems, production data). A $5-6/month VM
  dedicated to this class is the safe default.

## 1. Provision a VM

Any small Linux VM works (1 vCPU / 1GB RAM is plenty):
- DigitalOcean Droplet, AWS Lightsail/EC2 t3.micro, Azure B1s, Linode Nanode, etc.
- Choose Ubuntu 22.04 or 24.04.

## 2. Install Docker

```bash
sudo apt update && sudo apt install -y docker.io docker-compose-plugin
sudo systemctl enable --now docker
```

## 3. Copy the lab files to the VM

From your machine:
```bash
scp -r hack-lab/ youruser@YOUR_VM_IP:~/hack-lab
```

## 4. Build and run

```bash
ssh youruser@YOUR_VM_IP
cd hack-lab
sudo docker compose up -d --build
```

Check it's running: `curl localhost:3000` on the VM.

## 5. Lock down the firewall

Only open the port the lab actually needs (and SSH for you). Example with
`ufw`:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 3000/tcp        # the lab
sudo ufw enable
sudo ufw status
```

If your cloud provider has its own firewall/security-group layer (AWS
Security Groups, DigitalOcean Cloud Firewalls), lock it down there too —
allow port 3000 (and 22 for you) from anywhere, and nothing else.

### Optional but recommended: restrict access to your students only

Instead of leaving port 3000 open to the whole internet, you can restrict
inbound traffic to:
- your school's IP range / VPN egress IP, or
- a small allowlist of your students' home/campus IPs, or
- put it behind a WireGuard/VPN you set up for the class and only open the VPN port publicly.

This keeps the exercise contained to your class without changing anything
about the lab itself.

## 6. (Optional) Put it behind Nginx for a normal-looking URL/port 80

```bash
sudo apt install -y nginx
```

`/etc/nginx/sites-available/lab`:
```
server {
    listen 80;
    server_name YOUR_DOMAIN_OR_IP;

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/lab /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo ufw allow 80/tcp
```

Now students hit `http://YOUR_DOMAIN_OR_IP/` directly.

## 7. Reset between class sessions

Since the app has no database (the credentials are hardcoded), a simple
restart resets everything to its original state:

```bash
sudo docker compose restart
```

## 8. Tear down after the exercise

```bash
sudo docker compose down
```
Then destroy/snapshot-and-delete the VM if you don't plan to reuse it — no
reason to leave an intentionally-vulnerable box running longer than the
assignment window.

---

## Rules of Engagement — Template to Send Students

```
LAB: Riverside Staff Portal — Authorized Security Testing Exercise

Scope:      http://<VM_IP_OR_DOMAIN>:<PORT>  — this system ONLY.
Not in scope: the underlying VM/host, the hosting provider's infrastructure,
              any other IP, domain, or system.
Window:     <start date/time> to <end date/time>
Goal:       Recover the staff-portal credentials and submit the flag +
            a remediation report identifying the vulnerabilities you found.
Allowed:    Reconnaissance, source/JS inspection, requesting endpoints on
            the target, offline password cracking of any hash you recover.
Not allowed: Denial-of-service testing, testing any system other than the
             one above, sharing the flag/solution with other students,
             attacking the VM outside the assigned window.
Contact:    <you> — reach out immediately if you find something unexpected
            (e.g. a real vulnerability unrelated to the intended lab, or
            evidence someone else's traffic is hitting the box).
```

# Hyper-Twin TURN Server Setup

WebRTC requires a TURN server for video/audio to work across different networks (when users are behind strict NAT or firewalls). This directory contains a minimal setup for hosting your own TURN server using `coturn`.

## ⚠️ Important Hosting Requirements

You **cannot** host a TURN server on standard PaaS platforms like Railway, Vercel, or Heroku. Those platforms only expose HTTP/TCP ports (like port 80/443). 

A TURN server **requires a large range of UDP ports** to relay audio/video streams. Therefore, you **must host this on a Virtual Private Server (VPS)**. Good options include:
- **DigitalOcean** (Droplet - $4-$6/mo)
- **AWS** (EC2 instance)
- **Hetzner** (Cloud Server - €4/mo)
- **Linode / Akamai**

## Deployment Steps

1. Provision a VPS running Ubuntu.
2. Ensure you open the following ports in your VPS provider's Firewall (e.g., AWS Security Group, DigitalOcean Firewall):
   - **TCP & UDP:** `3478` (For STUN/TURN signaling)
   - **UDP:** `49152 - 65535` (For media relay)
3. SSH into your VPS and install Docker & Docker Compose:
   ```bash
   sudo apt update
   sudo apt install docker.io docker-compose -y
   ```
4. Copy the `docker-compose.yml` and `turnserver.conf` files from this directory to your VPS.
5. **CRITICAL:** Edit `turnserver.conf` on the VPS:
   - Uncomment `external-ip` and set it to your VPS's public IP address.
   - (Optional) Change the username and password on the `user=` line.
6. Start the TURN server:
   ```bash
   sudo docker-compose up -d
   ```

## Connecting Hyper-Twin

Once your TURN server is running on the VPS, go to your Hyper-Twin project's `.env` file and set the variables:

```env
VITE_TURN_URL=turn:YOUR_VPS_PUBLIC_IP:3478
VITE_TURN_USERNAME=hypertwin
VITE_TURN_CREDENTIAL=supersecretpassword123
```

*(Note: Replace username and credential if you changed them in `turnserver.conf`)*

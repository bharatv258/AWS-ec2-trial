#!/usr/bin/env python3
"""Build and host the wedding invitation with nginx inside Docker.

Run this from the project folder (the one that has index.html and Dockerfile):

    python3 deploy.py                  # build image + (re)start container on port 80
    python3 deploy.py --port 8080      # use another host port
    python3 deploy.py status           # is it running?
    python3 deploy.py logs             # follow nginx logs (Ctrl+C to stop)
    python3 deploy.py stop             # stop and remove the container
    python3 deploy.py deploy --dry-run # only print the docker commands

Only the Python standard library is used. Docker must be installed.
"""
import argparse
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REQUIRED = ["index.html", "css/style.css", "js/script.js", "js/space-bg.js",
            "assets/images", "Dockerfile", "nginx.conf"]


def run(cmd, dry=False, check=True):
    """Print a command, run it from the project folder, return its exit code."""
    print("$ " + " ".join(cmd))
    if dry:
        return 0
    result = subprocess.run(cmd, cwd=ROOT)
    if check and result.returncode != 0:
        sys.exit(result.returncode)
    return result.returncode


def capture(cmd):
    return subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True).stdout.strip()


def preflight(dry):
    missing = [p for p in REQUIRED if not (ROOT / p).exists()]
    if missing:
        sys.exit("Missing files: " + ", ".join(missing)
                 + "\nRun deploy.py from the wedding-invitation folder.")
    if not dry and shutil.which("docker") is None:
        sys.exit("Docker was not found. On Amazon Linux: sudo dnf install -y docker "
                 "&& sudo systemctl enable --now docker")


def container_exists(name):
    return name in capture(["docker", "ps", "-a", "--filter", f"name=^{name}$",
                            "--format", "{{.Names}}"]).split()


def wait_until_up(port, seconds=15):
    url = f"http://localhost:{port}/"
    for _ in range(seconds):
        try:
            with urllib.request.urlopen(url, timeout=2) as resp:
                if resp.status == 200:
                    return True
        except (urllib.error.URLError, OSError):
            pass
        time.sleep(1)
    return False


def cmd_build(args):
    preflight(args.dry_run)
    run(["docker", "build", "-t", args.image, "."], args.dry_run)


def cmd_stop(args):
    if args.dry_run or container_exists(args.name):
        run(["docker", "rm", "-f", args.name], args.dry_run, check=False)
    else:
        print(f"No container named '{args.name}'.")


def cmd_deploy(args):
    cmd_build(args)
    cmd_stop(args)
    run(["docker", "run", "-d", "--name", args.name,
         "-p", f"{args.port}:80", "--restart", "unless-stopped", args.image],
        args.dry_run)
    if args.dry_run:
        return
    if wait_until_up(args.port):
        print(f"\nUp and running: http://localhost:{args.port}")
        print("On EC2, open it with http://<PUBLIC_IP>"
              + ("" if args.port == 80 else f":{args.port}")
              + " (the security group must allow this port).")
    else:
        print("\nContainer started but did not answer yet. Check: python3 deploy.py logs")


def cmd_status(args):
    preflight(args.dry_run)
    out = capture(["docker", "ps", "-a", "--filter", f"name=^{args.name}$",
                   "--format", "{{.Names}}\t{{.Status}}\t{{.Ports}}"])
    print(out or f"No container named '{args.name}'.")


def cmd_logs(args):
    preflight(args.dry_run)
    run(["docker", "logs", "-f", "--tail", "100", args.name], args.dry_run, check=False)


def main():
    parser = argparse.ArgumentParser(
        description="Host the wedding invitation with nginx in Docker.")
    parser.add_argument("command", nargs="?", default="deploy",
                        choices=["deploy", "build", "stop", "status", "logs"])
    parser.add_argument("--name", default="wedding-site", help="container name")
    parser.add_argument("--image", default="wedding-site", help="image name")
    parser.add_argument("--port", type=int, default=80, help="host port (default 80)")
    parser.add_argument("--dry-run", action="store_true",
                        help="print docker commands without running them")
    args = parser.parse_args()
    {"deploy": cmd_deploy, "build": cmd_build, "stop": cmd_stop,
     "status": cmd_status, "logs": cmd_logs}[args.command](args)


if __name__ == "__main__":
    main()

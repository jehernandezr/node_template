# AWS emulator

The `nt-emulator` stack runs LocalStack Community, Moto server, PostgreSQL and Valkey under one compose project, for tests, demos and the simulated deploy ([ADR 0049](../adr/0049-aws-emulator-stack-and-simulated-deploy.md)). It works the same with Docker and with Podman, and it never calls an AWS account.

## Before

- Docker with Compose v2, or Podman with `podman compose` (Podman 5 runs `podman-compose`). `CONTAINER_ENGINE=docker` or `podman` forces one; otherwise Docker is used when its CLI answers.
- Node 24 and `pnpm install` at the root. The simulated deploy also needs Terraform (the version in `backend/infra/terraform/.terraform-version`) and `python3` on the machine that runs it.
- Free ports on `127.0.0.1`: 4566 (LocalStack), 5050 (Moto), 15432 (PostgreSQL), 16379 (Valkey) and 18580 (the gateway of the simulated deploy). `backend/infra/emulator/emulator.env` changes the first four, `--gateway-port` the last.
- The state folder is `~/.cache/nt-emulator` (`EMULATOR_STATE_DIR` moves it). Keep it on disk: on a host where `/tmp` is a memory-backed tmpfs, never point it there.

The stack touches only its own project: the compose project, network and volumes are named `nt-emulator`, it mounts no engine socket, and its commands stop and remove only what it started. Other projects on the host keep running.

## Tests and demos

1. Start it: `pnpm nx run emulator:up`. It returns once every emulator answers.
2. Point a process on the host at it: `pnpm nx run emulator:env` prints the AWS SDK variables (one `AWS_ENDPOINT_URL_<SERVICE>` per service and test credentials; no `AWS_ENDPOINT_URL`, because the AWS adapter would send every client to that one endpoint), `DB_*` for PostgreSQL and `VALKEY_URL`. For a shell: `set -a; eval "$(node backend/infra/scripts/emulator-cli.mjs env)"; set +a`.
3. A container joins the `nt-emulator` network and uses `http://localstack:4566`, `http://moto:5000`, `postgres:5432` and `valkey:6379`.
4. `pnpm nx run emulator:status` reports each emulator; `emulator:down` stops the stack and keeps its data; `emulator:reset` removes its volumes and state and starts it empty.

Which AWS service answers where is in `backend/infra/emulator/endpoints.json`. The Testcontainers suites and `pnpm nx run deploy-smoke:local` do not use this stack: they start their own containers.

## Simulated deploy

`pnpm nx run emulator:simulated-deploy` builds the five bundles, then runs `backend/infra/scripts/simulated-deploy-cli.mjs`, which:

1. starts the emulator stack and copies `backend/infra/terraform` into `~/.cache/nt-emulator/deploy/terraform` with the emulator overrides;
2. builds the image of each service, the gateway image and a newer image of each service (a label on top);
3. creates the service databases in the emulator PostgreSQL and applies, with `deploy-aws.sh` and the `dev` values, `global`, `network`, `platform`, `data`, `messaging` and `edge`, then for each service its `service-base`, its signing-keys and migrate tasks, and its `service` stack pinned to the image digest;
4. starts each API and worker and the gateway, writes the smoke account and runs the seed;
5. plans every stack again and fails when a plan changes anything;
6. runs `deploy-smoke` through the gateway;
7. rehearses a rollback: applies the newer image, then the previous digest, restarts the services and runs the suite;
8. runs a restore drill: dumps every service database, stops the services, drops and restores each database, restarts and runs the suite;
9. destroys every stack in reverse order, and removes its containers, the images it built and the emulator project with its volumes.

It ends with `The simulated deploy passed` and exit code 0. `--keep` leaves the emulator project and its volumes for inspection (then `pnpm nx run emulator:reset` or `emulator:down`); `--no-build` uses the `nt-emulator/<service>:release` images already loaded.

### On the Raspberry Pi (rootless Podman)

1. Use the Podman socket of the user for Testcontainers and tools that speak the Docker API: `export DOCKER_HOST=unix:///run/user/$(id -u)/podman/podman.sock`.
2. Rootless Podman usually lacks the memory cgroup controller (`podman info --format '{{.Host.CgroupControllers}}'` shows no `memory`); the CLI then runs the containers without memory limits, because Podman refuses to start them with one.
3. Run `pnpm nx run emulator:simulated-deploy`. Other compose projects on the Pi keep running; never run `podman system prune` there, and remove images only by the tags the deploy built.

### On a small EC2 (Docker)

The EC2 only runs containers. The images are built on the Pi, the driver and Terraform run on the Pi, and the engine of the EC2 is reached over SSH.

1. On the Pi, get the Docker CLI and the Compose plugin into a folder of your own, without replacing a `docker` command already on the `PATH`: the static `docker` binary of `download.docker.com/linux/static/stable/aarch64/` and `docker-compose-linux-aarch64` from the Compose releases, installed as `~/.docker/cli-plugins/docker-compose`.
2. Build and copy the images, one at a time:

   ```bash
   pnpm nx run-many -t build --projects=identity,tasks,notifications,reports,billing
   for service in billing identity notifications reports tasks; do
     podman build -f backend/infra/scripts/service.Dockerfile --build-arg SERVICE=$service -t nt-emulator/$service:release .
     podman save nt-emulator/$service:release | ssh -i ~/.ssh/<key> ec2-user@<host> docker load
     podman rmi nt-emulator/$service:release
   done
   ```

3. Open the tunnel to the emulator ports and the gateway, and keep it open: `ssh -i ~/.ssh/<key> -N -L 4566:127.0.0.1:4566 -L 5050:127.0.0.1:5050 -L 15432:127.0.0.1:15432 -L 16379:127.0.0.1:16379 -L 18580:127.0.0.1:18580 ec2-user@<host>`.
4. Run the deploy against the engine of the EC2: `CONTAINER_ENGINE=docker DOCKER_HOST=ssh://ec2-user@<host> PATH=<docker cli folder>:$PATH node backend/infra/scripts/simulated-deploy-cli.mjs --no-build`. The SSH key of the host goes in `~/.ssh/config`.
5. The EC2 is dedicated to this project, so `docker system prune -af --volumes` there cleans whatever a failed run left.

## When it fails

- `<service> /health/ready was not ready`: the error carries the last log lines of that container. Rerun with `--keep` and read `docker logs nt-emulator-<service>` or `podman logs nt-emulator-<service>`.
- A Terraform error names an API that an emulator lacks: add an override under `backend/infra/emulator/terraform` at the path of the stack or module that declares the resource, mark the type `skipped` in `backend/infra/emulator/coverage.json` with the reason and the override, and rerun. `node --test backend/infra/scripts/__tests__/emulator.test.mjs` fails until every type of the stacks has a category.
- `the second plan of <stack> changes N addresses`: an emulator answers a read differently from what was written, or the stack is not idempotent. Read the plan in the deploy output; if the emulator is the cause, cover it with an override as above.
- A stale lock or a half-applied state after an interrupted run: `pnpm nx run emulator:reset` starts from nothing.

## Done when

- The run ends with `The simulated deploy passed` and exit code 0.
- `docker ps -a --filter label=nt-emulator.deploy` (or `podman ps -a ...`) lists nothing, and without `--keep` neither does `--filter label=com.docker.compose.project=nt-emulator`.

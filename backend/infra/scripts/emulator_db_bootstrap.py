"""Runs the database bootstrap of the data stack against the emulator PostgreSQL (ADR 0049).

The bootstrap Lambda cannot run there: it reads the RDS master secret and verifies the RDS CA. This runner calls the
same bootstrap() of backend/infra/terraform/modules/rds-postgres/lambda/db_bootstrap/handler.py with the input the
invocation would send, the emulator master user over TLS verified with the emulator CA (chain and server name), and
the passwords of the service secrets that the simulated deploy read from the emulator. It reads one JSON request
from the file its first argument names and prints the summary of the bootstrap.
"""

import json
import os
import ssl
import sys

HANDLER_DIR = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "..",
    "terraform",
    "modules",
    "rds-postgres",
    "lambda",
    "db_bootstrap",
)
sys.path.insert(0, HANDLER_DIR)

import handler  # noqa: E402

pg = handler.pg


def main():
    with open(sys.argv[1], encoding="utf-8") as file:
        request = json.load(file)
    master = request["master"]
    context = ssl.create_default_context(cafile=request["ca_file"])

    def connect(dbname):
        return pg.Connection(
            user=master["username"],
            password=master["password"],
            host=request["host"],
            port=int(request["port"]),
            database=dbname,
            ssl_context=context,
            timeout=30,
        )

    passwords = request["passwords"]
    summary = handler.bootstrap(
        request["event"],
        master["username"],
        connect,
        lambda user: passwords[user["name"]],
    )
    print(json.dumps(summary))


if __name__ == "__main__":
    main()

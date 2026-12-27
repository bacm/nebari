#!/usr/bin/env bash
# Updates this installation to a commit of main whose image is already published.
# Usage: scripts/deploy.sh [commit]    (default: the latest commit of main)
#
# GitHub Actions runs it over SSH. Its key is limited to this script in
# authorized_keys, so what it asks for arrives in SSH_ORIGINAL_COMMAND.
# The first line of its input is the key of the OpenAI API, or nothing.
set -euo pipefail

IMAGE=ghcr.io/bacm/nebari

# Migrations run when the new version starts. Runs in a container of the current version,
# which works even when the application is down. Keeps the last five copies, and never replaces one: on a retry the database may be migrated.
BACKUP='
  const fs = require("node:fs"), path = require("node:path"), Database = require("better-sqlite3");
  if (!fs.existsSync("/data/nebari.db")) process.exit();
  const target = process.argv[1], dir = path.dirname(target);
  fs.mkdirSync(dir, { recursive: true });
  fs.rmSync(target + ".tmp", { force: true });
  if (!fs.existsSync(target)) {
    new Database("/data/nebari.db", { fileMustExist: true }).prepare("VACUUM INTO ?").run(target + ".tmp");
    fs.renameSync(target + ".tmp", target);
  }
  const age = (file) => fs.statSync(path.join(dir, file)).mtimeMs;
  const copies = fs.readdirSync(dir).filter((file) => /^before-.*[.]db$/.test(file)).sort((a, b) => age(b) - age(a));
  for (const file of copies.slice(5)) fs.rmSync(path.join(dir, file));
'

fail() {
  echo "Erreur : $*" >&2
  exit 1
}

# Keeps the key in .env, where compose.yaml reads it. Never prints it: the logs are public.
save_openai_key() {
  local key=$1
  # Without a program such as grep, whose command line others could see.
  [[ $'\n'$(<.env)$'\n' == *$'\n'"OPENAI_API_KEY=$key"$'\n'* ]] && return
  (
    umask 077
    { awk '!/^OPENAI_API_KEY=/' .env && printf 'OPENAI_API_KEY=%s\n' "$key"; } >.env.new
  )
  mv .env.new .env
  echo "Clé OpenAI enregistrée"
}

# Bash reads a script as it runs it. The function makes it read everything
# before git replaces this very file.
main() {
  cd "$(dirname "$(readlink -f "$0")")/.."

  local openai_key=
  if [[ -n ${SSH_ORIGINAL_COMMAND:-} ]]; then
    read -r -t 10 openai_key || true
    [[ $openai_key =~ ^[A-Za-z0-9_-]*$ ]] || fail "le secret OPENAI_API_KEY contient un caractère inattendu."
  fi

  exec 9>.git/nebari-deploy.lock
  flock -w 600 9 || fail "une autre mise à jour est en cours."

  local commit=${SSH_ORIGINAL_COMMAND:-${1:-}}
  git fetch --quiet origin main
  commit=${commit:-$(git rev-parse origin/main)}
  [[ $commit =~ ^[0-9a-f]{40}$ ]] || fail "il faut un identifiant de commit complet."
  # GitHub also serves the commits of pull requests that were never accepted.
  git merge-base --is-ancestor "$commit" origin/main 2>/dev/null || fail "ce commit n'est pas dans main."
  # An older version may not understand a database that a newer one has migrated.
  if ! git merge-base --is-ancestor HEAD "$commit"; then
    git merge-base --is-ancestor "$commit" HEAD || fail "le dossier contient des commits qui ne sont pas dans main."
    echo "Rien à faire : une version plus récente est déjà installée."
    return
  fi

  docker pull --quiet "$IMAGE:$commit"

  local previous
  previous=$(docker image inspect --format '{{.Id}}' "$IMAGE:latest" 2>/dev/null || true)
  if [[ -n $previous ]]; then
    echo "Copie de la base avant la mise à jour"
    docker compose run --rm --no-deps -T nebari node -e "$BACKUP" "/data/backups/before-${commit:0:7}.db" </dev/null
  else
    echo "Première installation : pas de base à copier"
  fi

  git -c advice.detachedHead=false checkout --quiet "$commit"
  # Compose always uses `latest`: a later `docker compose up` keeps this version.
  docker tag "$IMAGE:$commit" "$IMAGE:latest"
  if [[ -n $openai_key ]]; then
    save_openai_key "$openai_key"
  fi
  docker compose up --detach --no-build --wait --wait-timeout 120 ||
    fail "Nebari n'a pas démarré. Voir « docker compose logs nebari » sur le serveur."
  if docker compose config --services | grep -qx caddy; then
    docker compose restart caddy # picks up a new Caddyfile
  fi

  docker rmi "$IMAGE:$commit" >/dev/null
  if [[ -n $previous && $previous != $(docker image inspect --format '{{.Id}}' "$IMAGE:latest") ]]; then
    docker rmi "$previous" >/dev/null 2>&1 || true
  fi
  echo "Nebari est à jour : ${commit:0:7}"
}

main "$@"
exit

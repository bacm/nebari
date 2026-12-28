# Héberger Nebari sur un VPS

À la fin de ce guide, Nebari s'ouvre depuis l'iPhone à une adresse comme `https://nebari.mondomaine.fr` et se met à jour à chaque fusion sur `main`.

Le guide part d'un VPS où **Caddy et d'autres applications tournent déjà**. Nebari se place derrière ce Caddy et ne touche pas aux autres applications. Pour un serveur vide, commence par [Partir d'un VPS vide](#partir-dun-vps-vide).

## 1. Vérifier le serveur

Ces commandes ne modifient rien :

```sh
uname -m
sudo docker compose version
sudo docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Networks}}\t{{.Ports}}'
```

- La première doit afficher `x86_64`. L'image publiée ne fonctionne pas sur un serveur ARM.
- La deuxième doit afficher une version 2.24.4 ou plus récente.
- Dans le tableau, cherche la ligne de Caddy :

| Ce que tu vois | Installation à suivre |
| :- | :- |
| Caddy, avec un nom dans `NETWORKS` | **Caddy dans Docker.** Note le nom du conteneur et celui du réseau. S'il y a plusieurs réseaux, choisis celui que tes autres applications partagent avec Caddy |
| Caddy, avec `host` dans `NETWORKS` | **Caddy sur le serveur** pour les étapes 4 et 5, mais avec les commandes « Dans Docker » de l'étape 5 |
| Pas de Caddy, mais `systemctl status caddy` le trouve | **Caddy sur le serveur** |
| Caddy, avec `bridge` dans `NETWORKS` | Ce réseau ne permet pas de joindre une application par son nom. Crée un réseau avec `sudo docker network create web`, puis `sudo docker network connect web <conteneur de Caddy>`, et suis **Caddy dans Docker** avec `web`. Ajoute aussi `web` à la définition du conteneur, sinon le lien disparaît quand il est recréé |

## 2. Créer l'adresse

Chez le gestionnaire du domaine, crée un enregistrement **A** qui associe `nebari` à l'adresse IPv4 du VPS. Ne crée pas d'enregistrement AAAA, sauf si l'IPv6 du VPS est configurée.

## 3. Rendre l'image publique

À chaque fusion sur `main`, GitHub construit l'image de Nebari, la teste et la publie. Elle est privée au départ, et le serveur ne peut pas la télécharger.

Une seule fois, ouvre l'image `nebari` dans [tes packages GitHub](https://github.com/bacm?tab=packages), puis **Package settings**, **Change visibility**, **Public**. Ce choix est définitif. L'image contient le code, déjà public, mais ni données ni secrets.

## 4. Installer Nebari

Nebari a son propre utilisateur sur le serveur :

```sh
sudo adduser --disabled-password --gecos "" nebari
sudo usermod -aG docker nebari
sudo -iu nebari
```

La dernière commande te fait passer sur cet utilisateur. Reste-y jusqu'à la fin de cette étape. Remplace l'adresse par la tienne, sans barre oblique à la fin :

```sh
git clone -b main https://github.com/bacm/nebari.git
cd nebari
(umask 077 && cat > .env <<EOF
NEBARI_URL=https://nebari.mondomaine.fr
NEBARI_SECRET=$(openssl rand -hex 32)
EOF
)
```

Ajoute ensuite les lignes de ton cas.

**Caddy dans Docker**, en remplaçant `web` par le réseau noté à l'étape 1 :

```sh
cat >> .env <<EOF
COMPOSE_FILE=compose.yaml:compose.network.yaml
NEBARI_NETWORK=web
EOF
```

**Caddy sur le serveur**, en changeant le numéro si `sudo ss -ltn` montre que ce port est déjà pris :

```sh
echo "NEBARI_PORT=3100" >> .env
```

Démarre Nebari, puis crée ton compte. Le mot de passe est demandé et ne s'affiche pas :

```sh
scripts/deploy.sh
docker compose exec nebari npm run account -- moi@exemple.fr
exit
```

## 5. Ajouter Nebari à Caddy

Si Caddy tourne dans Docker, cette commande montre où se trouve son fichier de configuration sur le serveur. Remplace `caddy` par le nom de ton conteneur :

```sh
sudo docker inspect caddy --format '{{range .Mounts}}{{.Source}} -> {{.Destination}}{{println}}{{end}}'
```

La bonne ligne se termine par `/etc/caddy` ou `/etc/caddy/Caddyfile`. Le chemin à gauche est celui à modifier. Si Caddy tourne sur le serveur, c'est en général `/etc/caddy/Caddyfile`.

Garde une copie du fichier, puis ajoute ce bloc à la fin sans toucher au reste :

```
nebari.mondomaine.fr {
	header Strict-Transport-Security "max-age=31536000"
	reverse_proxy nebari:3000
}
```

Si Caddy tourne sur le serveur, remplace `nebari:3000` par `127.0.0.1:3100`.

Vérifie la configuration avant de l'appliquer. Dans Docker, `/chemin/du/Caddyfile` est le fichier que tu viens de modifier et `caddy` le nom de ton conteneur :

| | Vérifier | Appliquer |
| :- | :- | :- |
| **Dans Docker** | `sudo cat /chemin/du/Caddyfile \| sudo docker exec -i -w /etc/caddy caddy caddy validate --adapter caddyfile --config -` | `sudo docker exec -w /etc/caddy caddy caddy reload` |
| **Sur le serveur** | `caddy validate --config /etc/caddy/Caddyfile` | `sudo systemctl reload caddy` |

Si la vérification signale une erreur, n'applique rien : Caddy continue avec l'ancienne configuration et tes autres applications aussi.

Ouvre l'adresse dans Safari. Caddy obtient le certificat HTTPS tout seul. Pour ajouter Nebari à l'écran d'accueil : **Partager**, puis **Sur l'écran d'accueil**.

## 6. Activer le déploiement automatique

GitHub se connecte au serveur avec une clé réservée à cet usage. Le serveur n'accepte de cette clé qu'une seule action : installer un commit de `main`.

Sur le serveur, crée la clé et autorise-la :

```sh
sudo -iu nebari
mkdir -p -m 700 ~/.ssh
ssh-keygen -t ed25519 -N "" -C github-actions -f ~/deploy-key
echo "restrict,command=\"$HOME/nebari/scripts/deploy.sh\" $(cat ~/deploy-key.pub)" >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

Dans GitHub, ouvre [Settings, Environments](https://github.com/bacm/nebari/settings/environments) et crée l'environnement `production` :

1. Dans **Deployment branches and tags**, choisis **Selected branches and tags** et ajoute `main`. Sans cette règle, une autre branche du dépôt pourrait utiliser les secrets.
2. Dans **Environment secrets**, ajoute :

| Secret | Valeur |
| :- | :- |
| `DEPLOY_HOST` | L'adresse IPv4 du VPS |
| `DEPLOY_SSH_KEY` | Tout ce qu'affiche `cat ~/deploy-key`, première et dernière lignes comprises |
| `DEPLOY_HOST_KEY` | Ce qu'affiche `cut -d' ' -f1,2 /etc/ssh/ssh_host_ed25519_key.pub` |
| `DEPLOY_PORT` | Le port SSH, seulement si ce n'est pas 22 |

Ne colle ces valeurs nulle part ailleurs. Efface ensuite la clé du serveur, qui n'en a plus besoin :

```sh
rm ~/deploy-key ~/deploy-key.pub
exit
```

Pour finir, crée la variable de dépôt `DEPLOY_ENABLED` avec la valeur `true` dans [Settings, Actions, Variables](https://github.com/bacm/nebari/settings/variables/actions). Tant qu'elle n'existe pas, rien n'est déployé.

Pour essayer : [Actions, CI](https://github.com/bacm/nebari/actions/workflows/ci.yml), **Run workflow** sur `main`. La tâche `deploy` doit finir par « Nebari est à jour ».

## 7. Proposer l'espèce avec OpenAI

Facultatif. Sans cette étape, un arbre s'ajoute avec des photos ou un nom, mais Nebari ne propose pas d'espèce.

1. Crée une clé sur [platform.openai.com](https://platform.openai.com/api-keys). L'API est payante, à l'usage. Fixe aussi une limite de dépense sur ce site.
2. Dans GitHub, ouvre l'environnement `production` de l'étape 6 et ajoute la clé dans **Environment secrets**, sous le nom `OPENAI_API_KEY`.
3. Relance le déploiement : [Actions, CI](https://github.com/bacm/nebari/actions/workflows/ci.yml), **Run workflow** sur `main`. La tâche `deploy` affiche « Clé OpenAI enregistrée », sans montrer la clé.

GitHub transmet la clé au serveur, qui la garde dans `/home/nebari/nebari/.env`. Pour la changer, modifie le secret et relance le déploiement. Pour la retirer, supprime le secret, puis la ligne `OPENAI_API_KEY` de ce fichier, et lance `docker compose up -d`.

Sans déploiement automatique, ajoute la ligne `OPENAI_API_KEY=` suivie de la clé dans ce fichier, puis lance `docker compose up -d`.

Si Nebari affiche « OpenAI n'a pas répondu », `docker compose logs nebari` donne le code d'erreur : 401 pour une clé refusée, 429 pour un crédit épuisé ou une limite atteinte.

## Ce que fait une mise à jour

1. Les tests unitaires passent et l'image démarre dans GitHub. Sinon, rien n'est déployé. Les tests de bout en bout ont déjà eu lieu dans la PR.
2. Le serveur télécharge l'image du commit.
3. Il copie la base dans `/data/backups` et garde les cinq dernières copies.
4. Il remplace l'ancienne version, avec quelques secondes de coupure, et vérifie que la nouvelle répond.

Si la nouvelle version ne démarre pas, la tâche `deploy` échoue et Nebari reste arrêté jusqu'à une correction. Le retour en arrière n'est pas automatique, car une ancienne version peut ne pas comprendre une base déjà mise à jour.

Pour mettre à jour à la main, une fois l'image publiée par GitHub : `sudo -iu nebari nebari/scripts/deploy.sh`.

## Si quelque chose bloque

Passe sur l'utilisateur avec `sudo -iu nebari`, puis `cd nebari` :

- `docker compose ps` : `nebari` doit être `healthy`.
- `docker compose logs nebari` : les erreurs de l'application. GitHub ne les affiche pas, car les journaux d'un dépôt public sont visibles par tous.
- **Erreur 502 :** Caddy ne joint pas Nebari. Vérifie le réseau ou le port de l'étape 4.
- **Erreur de certificat :** le domaine ne pointe pas encore vers le VPS, ou les ports 80 et 443 sont fermés.
- **Nouveau bloc ignoré par Caddy :** si seul le fichier `Caddyfile` est partagé avec le conteneur, et non son dossier, certains éditeurs cassent le lien. Vérifie d'abord la configuration comme à l'étape 5, puis `sudo docker restart caddy` rétablit le lien, avec une courte coupure de toutes les applications.
- **`denied` ou `unauthorized` au téléchargement :** l'image n'est pas publique, voir l'étape 3.
- **La tâche `deploy` ne se connecte pas :** le pare-feu doit accepter SSH depuis n'importe quelle adresse, car celles de GitHub changent. Si `/etc/ssh/sshd_config` contient `AllowUsers`, ajoutes-y `nebari`.

## Sauvegarder et restaurer

**Sauvegarder :** dans Nebari, ouvre **Mes données**, puis **Télécharger l'archive**. Fais-le régulièrement et garde le fichier ailleurs que sur le serveur. Rien n'est envoyé automatiquement. L'archive n'est pas chiffrée, et les photos originales peuvent contenir leur position GPS.

**Restaurer :** il faut une installation vide, avec un compte et aucun arbre (étapes 1 à 5).

1. Depuis ton ordinateur, copie l'archive sur le serveur : `scp nebari-2026-12-27.zip moi@serveur:/tmp/archive.zip`
2. Sur le serveur, rends-la lisible : `chmod 644 /tmp/archive.zip`
3. Avec l'utilisateur `nebari`, dans le dossier `nebari` :

```sh
docker compose run --rm -v /tmp/archive.zip:/tmp/archive.zip:ro nebari npm run restore -- /tmp/archive.zip
```

4. Quand « Restauration terminée » s'affiche, supprime `/tmp/archive.zip`.

Garde le fichier ZIP tel quel. Sur Mac, Safari peut le décompresser au téléchargement : dans ce cas, télécharge-le avec un autre navigateur ou depuis l'iPhone.

La commande vérifie chaque photo avant d'enregistrer quoi que ce soit. Si elle échoue, rien n'est restauré et tu peux recommencer. L'archive ne contient ni le compte ni le mot de passe.

## Bon à savoir

- **Copies de la base :** celles faites avant chaque mise à jour restent sur le même serveur et ne contiennent pas les photos. Elles protègent d'une mise à jour ratée, pas d'une panne.
- **Mémoire :** prévois 1 Go libre. Une photo d'iPhone de 48 mégapixels peut en demander autant pendant quelques secondes.
- **Données :** elles sont dans le volume Docker `nebari_nebari-data`. Ne lance jamais `docker compose down -v`, qui les effacerait.
- **Mot de passe oublié :** relance la commande de création du compte avec la même adresse.
- **Droits :** l'utilisateur `nebari` peut piloter Docker, ce qui équivaut à administrer le serveur. C'est pour cela que la clé de GitHub est limitée à un seul script. Ce script vient de `main` : ne fusionne que ce que tu acceptes de voir tourner sur ton serveur.

## Partir d'un VPS vide

Il faut un VPS sous Debian 13 avec une adresse IPv4. Installe Docker ([procédure officielle](https://docs.docker.com/engine/install/debian/)) :

```sh
sudo apt update
sudo apt install -y ca-certificates curl git openssl unattended-upgrades
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
sudo tee /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/debian
Suites: $(. /etc/os-release && echo "$VERSION_CODENAME")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

Suis ensuite les étapes 2 à 4. À l'étape 4, ajoute cette ligne à la place de celles des deux cas :

```sh
echo "COMPOSE_FILE=compose.yaml:compose.caddy.yaml" >> .env
```

Nebari démarre alors son propre Caddy, déjà configuré. Passe l'étape 5 et continue à l'étape 6.

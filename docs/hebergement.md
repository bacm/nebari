# Héberger Nebari sur un VPS

À la fin de ce guide, Nebari s'ouvre depuis l'iPhone à une adresse comme `https://nebari.mondomaine.fr`.

## 1. Louer

- **Un VPS sous Debian 13**, avec 4 Go de mémoire pour construire l'application à l'aise et une adresse IPv4.
- **Un nom de domaine.** Si tu en as déjà un, un sous-domaine suffit.

Chez le gestionnaire du domaine, crée un enregistrement **A** qui associe `nebari` à l'adresse IPv4 du VPS. Ne crée pas d'enregistrement AAAA, sauf si l'IPv6 du VPS est configurée.

## 2. Préparer le serveur

Connecte-toi avec `ssh`, l'utilisateur et l'adresse donnés par l'hébergeur, puis installe Docker ([procédure officielle](https://docs.docker.com/engine/install/debian/)) :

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

## 3. Installer Nebari

Ce bloc ne se lance qu'une fois. Remplace l'adresse de la troisième ligne par la tienne, sans barre oblique à la fin :

```sh
git clone -b main https://github.com/bacm/nebari.git &&
cd nebari &&
echo "NEBARI_URL=https://nebari.mondomaine.fr" > .env &&
echo "NEBARI_SECRET=$(openssl rand -hex 32)" >> .env &&
chmod 600 .env &&
sudo docker compose up -d --build
```

Crée ensuite ton compte. Le mot de passe est demandé et ne s'affiche pas :

```sh
sudo docker compose exec nebari npm run account -- moi@exemple.fr
```

Ouvre l'adresse dans Safari. Le certificat HTTPS est obtenu automatiquement au premier démarrage.

## 4. Ajouter à l'écran d'accueil

Dans Safari : **Partager**, puis **Sur l'écran d'accueil**.

## Mettre à jour

```sh
cd nebari
git pull
sudo docker compose pull caddy
sudo docker compose build --pull
sudo docker compose up -d
sudo docker compose restart caddy
sudo docker image prune -f
```

La dernière ligne supprime les anciennes versions de l'application, pas les données.

## Si l'adresse ne s'ouvre pas

Depuis le dossier `nebari` :

- `sudo docker compose ps` : `nebari` doit être `healthy`.
- `sudo docker compose logs caddy` : une erreur de certificat vient presque toujours du domaine, qui ne pointe pas encore vers le VPS, ou des ports 80 et 443 fermés dans le pare-feu de l'hébergeur.

## Bon à savoir

- **Sauvegardes :** l'export et la restauration arrivent à l'étape 5 de la v0.1. D'ici là, active la sauvegarde de l'hébergeur et ne garde pas dans Nebari la seule copie d'une photo.
- **Données :** elles sont dans le volume Docker `nebari_nebari-data`. Ne lance jamais `docker compose down -v`, qui les effacerait.
- **Mot de passe oublié :** depuis le dossier `nebari`, relance la commande de création du compte avec la même adresse.
- **Accès SSH :** préfère une clé à un mot de passe.

# Jellyfin Cinema

Jellyfin 12.4 with the cinema web interface from this repository. The server is the official `jellyfin/jellyfin:12.4` image. The web files are the production build of this tree.

```bash
docker pull ghcr.io/edungdivinefavour/jellyfin-cinema:12.4
```

`latest` points at the same image.

Mount `/config`, `/cache`, and your media the same way you would with the official image. Pass `/dev/dri` through when the machine has Intel graphics. Bind the published port to a private address if the machine is on a home network.

```yaml
services:
  jellyfin:
    image: ghcr.io/edungdivinefavour/jellyfin-cinema:12.4
    ports:
      - "8096:8096"
    devices:
      - /dev/dri:/dev/dri
    volumes:
      - ./config:/config
      - ./cache:/cache
      - ./media:/media:ro
```

Replacing an existing Jellyfin 12.4 container with this image keeps the server config in `/config`. Only `/jellyfin/jellyfin-web` changes.

This tree is a fork of [jellyfin-web](https://github.com/jellyfin/jellyfin-web), licensed under GPL-2.0-or-later. See `LICENSE`.

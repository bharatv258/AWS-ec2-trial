# Wedding Invitation Website

## Folder structure

wedding-invitation/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── script.js
└── assets/
    ├── images/
    │   ├── hero1.jpg
    │   ├── hero2.jpg
    │   ├── hero3.jpg
    │   ├── hero4.jpg
    │   ├── photo1.jpg ... photo8.jpg
    └── video/

## Add your photos

Put your real photos in `assets/images/` using the filenames referenced by
`index.html`:

hero1.jpg
hero2.jpg
hero3.jpg
hero4.jpg
photo1.jpg through photo8.jpg

The four hero images cross-fade every 6 seconds with a subtle cinematic zoom.

## Customize

Edit `index.html` to change:
- Names
- Wedding date
- Event names/times
- Venue/address
- Invitation text

Edit `js/script.js` to change the countdown date:
`const weddingDate = new Date("2026-12-20T18:00:00+05:30").getTime();`

## Intro video

The current draft reserves the `assets/video/` folder. A video intro can be added
to the hero later without changing the overall design.

## RSVP

The "Coming?" button currently displays the confirmation locally in the browser.
It does not save the RSVP to a database yet. A backend can be added later if you
want to collect guest responses.

## Host with nginx in Docker

From this folder on the server (Docker installed):

    python3 deploy.py            # build + run on port 80
    python3 deploy.py --port 8080
    python3 deploy.py status | logs | stop

`Dockerfile` copies the site into `nginx:alpine`, `nginx.conf` adds gzip and
caching, and `deploy.py` rebuilds the image and replaces the running container.

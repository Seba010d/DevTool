# JavaScript Boilerplate

En enkel skabelon til statiske webprojekter med HTML, SCSS og JavaScript-moduler.

## Kom i gang

Brug Node.js med npm til at installere afhængighederne og bygge CSS fra projektmappen.

```sh
npm ci
npm run build
```

Start en lokal HTTP-server fra samme mappe, f.eks. med Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Åbn [http://127.0.0.1:8000](http://127.0.0.1:8000) i browseren. Kør `npm run watch` i en anden terminal for at kompilere SCSS automatisk, når du ændrer en fil.

Ret stilen i `scss/style.scss`. Sass skriver den genererede CSS og dens sourcemap til `assets/css/`. Skriv din JavaScript-kode i `assets/js/index.js`.

## Gem data lokalt

`assets/js/index.js` importerer to funktioner, der kan gemme og hente JSON-data i browseren.

```js
saveData({ theme: "dark" }, "mit-projekt:indstillinger");
const settings = loadData("mit-projekt:indstillinger");
```

Brug en projektspecifik nøgle for at undgå at overskrive andre data på samme origin. Uden en angivet nøgle bruger begge funktioner `Data`. `loadData()` returnerer `null`, hvis nøglen mangler eller værdien indeholder ugyldig JSON.

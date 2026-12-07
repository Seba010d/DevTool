# JavaScript Boilerplate

En enkel skabelon til statiske webprojekter med HTML, SCSS og JavaScript-moduler.

## Kom i gang

Brug Node.js med npm til at installere afhængighederne og bygge CSS fra projektmappen.

```sh
npm ci
npm run build
```

Start den lokale udviklingsserver fra samme mappe.

```sh
npm start
```

Åbn [http://localhost:3000](http://localhost:3000) i browseren. Start `npm run watch` én gang i en anden terminal, og lad den køre, mens du arbejder. Sass bygger CSS automatisk, hver gang du gemmer en SCSS-fil. Genindlæs siden i browseren for at se ændringen.

Ret stilen i `scss/style.scss`. Sass skriver den genererede CSS og dens sourcemap til `assets/css/`. Skriv din JavaScript-kode i `assets/js/index.js`.

## Gem data lokalt

`assets/js/index.js` importerer to funktioner, der kan gemme og hente JSON-data i browseren.

```js
saveData({ theme: "dark" }, "mit-projekt:indstillinger");
const settings = loadData("mit-projekt:indstillinger");
```

Brug en projektspecifik nøgle for at undgå at overskrive andre data på samme origin. Uden en angivet nøgle bruger begge funktioner `Data`. `loadData()` returnerer `null`, hvis nøglen mangler eller værdien indeholder ugyldig JSON.

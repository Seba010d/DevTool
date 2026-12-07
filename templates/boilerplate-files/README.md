# JavaScript Boilerplate

En startskabelon til en simpel hjemmeside. Brug HTML til sidens indhold, SCSS til dens udseende og JavaScript til det, der skal ske på siden.

## Se hjemmesiden på din computer

Du skal have Node.js og npm installeret. Åbn en terminal i projektmappen, hvor filen `package.json` ligger.

1. Installér de værktøjer, projektet bruger.

   ```sh
   npm ci
   ```

2. Lav CSS fra projektets SCSS-filer, så browseren kan vise sidens design.

   ```sh
   npm run build
   ```

3. Start hjemmesiden lokalt.

   ```sh
   npm start
   ```

4. Åbn [http://localhost:3000](http://localhost:3000) i browseren. Lad terminalen køre, mens du arbejder. Du kan stoppe serveren med `Ctrl+C`.

## Ret hjemmesiden

| Det vil du ændre | Filen du skal åbne |
| --- | --- |
| Tekst, overskrifter og sidens struktur | [index.html](index.html) |
| Farver, skrifttyper og layout | [scss/style.scss](scss/style.scss) |
| Hvad der sker, når du fx klikker på en knap | [assets/js/index.js](assets/js/index.js) |

Åbn en anden terminal i projektmappen, hvis du vil have CSS opdateret automatisk, mens du arbejder med SCSS.

```sh
npm run watch
```

Lad begge terminaler køre. Når du gemmer en SCSS-fil, opdaterer Sass automatisk `assets/css/style.css` og den tilhørende `.map`-fil. Genindlæs siden i browseren for at se ændringen.

## Gem indstillinger i browseren

Du kan fx gemme brugerens valg af tema, så det kan hentes igen efter en genindlæsning. Funktionerne er allerede importeret i `assets/js/index.js`, hvor du kan indsætte eksemplet.

```js
saveData({ theme: "dark" }, "mit-projekt:indstillinger");
const settings = loadData("mit-projekt:indstillinger");
```

`saveData` gemmer indstillingerne som JSON i browseren. Teksten `mit-projekt:indstillinger` er nøglen, altså navnet på det, du gemmer. Brug samme nøgle til at hente data, og giv den gerne et navn, der passer til dit projekt, så den ikke kolliderer med andre nøgler på samme webadresse.

Hvis du udelader nøglen, bruger begge funktioner navnet `Data`. `loadData` giver `null` tilbage, hvis nøglen mangler, eller indholdet ikke kan læses som JSON.

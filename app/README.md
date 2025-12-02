# Itema Todo – Google OIDC todo-app

Responsivt React/Vite-prosjekt som lar Lone (og resten av Itema) holde orden på felles todo-lister før juleferien. Appen håndhever Google/OIDC-pålogging, lagrer data i Firestore per bruker og blokkerer duplikater gjennom transaksjoner.

## Funksjoner

- Google-innlogging via Firebase Authentication (OIDC mot Itemas domene).
- Firestore-lagring per bruker (`users/{uid}/todos`) – flere brukere kan jobbe parallelt.
- Duplikater forhindres ved å lagre todo-id som hash av tekst (transaksjon som avbryter ved konflikt).
- Mobiloptimalisert UI med varm juleprofil og fremdriftsindikator.

## Kom i gang

1. **Opprett Firebase-prosjekt**
   - Aktiver *Authentication → Sign-in method → Google*.
   - (Valgfritt) Sett `itema.no` som *Hosted Domain* for ekstra sikkerhet.
   - Aktiver *Firestore* i Native-modus.

2. **Fyll miljøvariabler**
   - Kopier `.env.example` til `.env.local`.
   - Lim inn Firebase verdier fra konsollen.
   - Sett `VITE_ALLOWED_GOOGLE_DOMAIN=itema.no` (eller tom for å tillate alle).

3. **Installer avhengigheter**
   ```bash
   npm install
   ```

4. **Start utviklingsserveren**
   ```bash
   npm run dev
   ```
   Appen kjører på `http://localhost:5173`.

5. **Bygg for produksjon**
   ```bash
   npm run build && npm run preview
   ```

## Firebase notater

- Firestore-sikkerhetsregler bør begrense les/skriv til `request.auth.uid == resource.data.owner` dersom du videreutvikler appen.
- Ønsker du å dele en felles liste fremfor én per bruker kan du flytte samlingen til `teams/{teamId}/todos` og legge på feltet `ownerEmail`.

## Scripts

| Kommando            | Beskrivelse                    |
| ------------------- | ------------------------------ |
| `npm run dev`       | Lokal utviklingsserver         |
| `npm run build`     | Prod-bygg                      |
| `npm run preview`   | Serve `dist` lokalt            |
| `npm run lint`      | ESLint (dersom du aktiverer)   |

Happy shipping ✨
